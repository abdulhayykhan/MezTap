import { useState } from 'react'
import { useStore } from '../store/state'
import type { PaymentMethod, Role } from '../types'
import { Chip, Field, GhostButton, ManagerPinSheet, PrimaryButton, ROLE_LABELS, Sheet, inputClass, roleLabel } from '../components/ui'
import { percentToBps } from '../lib/money'
import { TAX_PRESETS } from '../lib/tax'
import { hashPin, newSalt, verifyPin } from '../lib/pin'
import { newId, nowIso } from '../lib/ids'
import { LanguageToggle, useLang } from '../lib/i18n'
import { demoState, emptyState } from '../store/seed'
import { exportJson, exportOrdersCsv, exportPaymentsCsv } from '../services/export'
import { bluetoothSupported } from '../services/printing'
import type { Nav } from './Orders'

type T = (english: string, romanUrdu: string) => string

function paymentMethodLabel(method: PaymentMethod, t: T): string {
  if (method === 'jazzcash') return t('JazzCash', 'JazzCash')
  if (method === 'easypaisa') return t('Easypaisa', 'Easypaisa')
  if (method === 'raast') return t('Raast QR', 'Raast QR')
  if (method === 'cash') return t('Cash', 'Cash')
  return t('Card', 'Card')
}

export default function Settings({ nav }: Readonly<{ nav: Nav }>) {
  const { t } = useLang()
  const { state, staff, update, replaceState, setStaff } = useStore()
  const [outlet, setOutlet] = useState(state.outlet)
  const [staffSheet, setStaffSheet] = useState(false)
  const [pinSheetFor, setPinSheetFor] = useState<string | null>(null)
  const [tableCount, setTableCount] = useState(String(state.tables.length))
  const [tableNames, setTableNames] = useState<string[]>(state.tables.map((tb) => tb.name))
  const [message, setMessage] = useState('')
  const [dangerAction, setDangerAction] = useState<'demo' | 'reset' | null>(null)
  const [percents, setPercents] = useState({
    taxCash: String(state.outlet.taxCashBps / 100),
    taxDigital: String(state.outlet.taxDigitalBps / 100),
    service: String(state.outlet.serviceChargeBps / 100),
    discountLimit: String(state.outlet.discountLimitBps / 100),
  })
  const isOwner = staff?.role === 'owner'
  const isManager = staff?.role === 'manager'

  function parsePercent(text: string): number | null {
    if (text.trim() === '') return null
    const value = Number(text)
    if (!Number.isFinite(value)) return null
    return percentToBps(Math.min(100, Math.max(0, value)))
  }

  function saveOutlet() {
    if (!outlet.name.trim()) {
      setMessage(t('Outlet name is required. Write the outlet name, then save.', 'Outlet ka naam lazmi hai. Outlet ka naam likho, phir save karo.'))
      return
    }
    if (outlet.paymentMethods.length === 0) {
      setMessage(t('Choose at least one payment method.', 'Kam az kam aik payment ka tareeqa chuno.'))
      return
    }
    const taxCashBps = parsePercent(percents.taxCash)
    const taxDigitalBps = parsePercent(percents.taxDigital)
    const serviceChargeBps = parsePercent(percents.service)
    const discountLimitBps = parsePercent(percents.discountLimit)
    if (taxCashBps === null || taxDigitalBps === null || serviceChargeBps === null || discountLimitBps === null) {
      setMessage(t('Percent values must be between 0 and 100. For example, 8.5 stays 8.5.', 'Feesad ki qeematein 0 se 100 ke darmiyan honi chahiyein. Misal, 8.5 hi 8.5 rahega.'))
      return
    }
    const saved = isOwner
      ? { ...outlet, name: outlet.name.trim(), taxCashBps, taxDigitalBps, serviceChargeBps, discountLimitBps }
      : {
          ...outlet,
          name: state.outlet.name,
          city: state.outlet.city,
          phone: state.outlet.phone,
          taxEnabled: state.outlet.taxEnabled,
          taxCashBps: state.outlet.taxCashBps,
          taxDigitalBps: state.outlet.taxDigitalBps,
          serviceChargeBps,
          discountLimitBps,
        }
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'settings',
      detail: 'Outlet settings updated',
      reason: '',
    }
    update(
      (draft) => {
        draft.outlet = saved
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'outlets', entityId: saved.id, op: 'upsert', payload: saved },
    )
    setOutlet(saved)
    setMessage(t('Settings saved.', 'Settings save ho gayi hain.'))
  }

  function applyPreset(city: string) {
    const preset = TAX_PRESETS.find((p) => p.city === city)
    if (!preset) return
    setOutlet({ ...outlet, city, taxCashBps: preset.taxCashBps, taxDigitalBps: preset.taxDigitalBps })
    setPercents((current) => ({ ...current, taxCash: String(preset.taxCashBps / 100), taxDigital: String(preset.taxDigitalBps / 100) }))
  }

  function toggleMethod(method: PaymentMethod) {
    setOutlet((current) => ({
      ...current,
      paymentMethods: current.paymentMethods.includes(method)
        ? current.paymentMethods.filter((m) => m !== method)
        : [...current.paymentMethods, method],
    }))
  }

  function toggleStaffActive(personId: string) {
    const person = state.staff.find((x) => x.id === personId)
    if (!person) return
    if (person.active && person.id === staff?.id) {
      setMessage(t('You cannot deactivate yourself.', 'Aap khud ko band nahi kar sakte.'))
      return
    }
    if (person.active && person.role === 'owner' && state.staff.filter((x) => x.active && x.role === 'owner').length <= 1) {
      setMessage(t('The last active owner cannot be deactivated.', 'Aakhri chalu Malik ko band nahi kiya ja sakta.'))
      return
    }
    if (person.active && !isOwner && person.role === 'owner') {
      setMessage(t('Only the owner can deactivate an owner.', 'Sirf Malik hi Malik ko band kar sakta hai.'))
      return
    }
    if (person.active && person.role === 'manager' && state.staff.filter((x) => x.active && x.role === 'manager').length <= 1) {
      setMessage(t('The last active manager cannot be deactivated. Add another manager first.', 'Aakhri chalu manager ko band nahi kiya ja sakta. Pehle doosra manager add karo.'))
      return
    }
    update((draft) => {
      const target = draft.staff.find((x) => x.id === personId)
      if (target) target.active = !target.active
    })
  }

  function applyTableCount() {
    const count = Number(tableCount)
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      setMessage(t('Tables must be between 1 and 100.', 'Table 1 se 100 ke darmiyan hone chahiyein.'))
      return
    }
    if (!isOwner && count < state.tables.length) {
      setMessage(t('Only the owner can reduce tables. Manager can add tables.', 'Sirf Malik Table kam kar sakta hai. Manager Table barha sakta hai.'))
      return
    }
    const removed = state.tables.slice(count)
    const blocked = removed.find(
      (tb) =>
        tb.reserved ||
        tb.billRequested ||
        state.orders.some((o) => o.tableId === tb.id && (o.status === 'open' || o.status === 'held' || o.status === 'billed')),
    )
    if (blocked) {
      setMessage(
        t(
          `Cannot remove ${blocked.name}: it is reserved, bill was requested, or an order is still open there. Finish that first.`,
          `${blocked.name} nahi hataya ja sakta: woh reserve hai, Bill manga gaya hai, ya wahan Order abhi khula hai. Pehle woh mukammal karo.`,
        ),
      )
      return
    }
    const nextTables = Array.from(
      { length: count },
      (_, i) => state.tables[i] ?? { id: newId(), name: `T${i + 1}`, billRequested: false, reserved: false },
    )
    update((draft) => {
      draft.tables = nextTables
    })
    setTableNames(nextTables.map((tb) => tb.name))
    setMessage(t(`Tables set to ${count}.`, `Tables ki tadaad ${count} kar di gayi hai.`))
  }

  function saveTableNames() {
    const names = tableNames.map((name) => name.trim())
    if (names.some((name) => !name)) {
      setMessage(t('Every table needs a name.', 'Har Table ka naam lazmi hai.'))
      return
    }
    const seen = new Set<string>()
    for (const name of names) {
      const key = name.toLowerCase()
      if (seen.has(key)) {
        setMessage(t(`Duplicate table name: ${name}. Every table name must be different.`, `Table ka naam dohra hai: ${name}. Har Table ka naam alag hona chahiye.`))
        return
      }
      seen.add(key)
    }
    update((draft) => {
      draft.tables = draft.tables.map((tb, i) => ({ ...tb, name: names[i] ?? tb.name }))
    })
    setMessage(t('Table names saved.', 'Table ke naam save ho gaye.'))
  }

  if (staff && !isOwner && !isManager) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h2 className="font-display text-2xl font-extrabold text-deep">{t('Settings is for owner and manager', 'Settings Malik aur manager ke liye hai')}</h2>
          <GhostButton className="mt-4" onClick={() => nav.go('orders')}>{t('Go to Orders', 'Orders par jao')}</GhostButton>
        </section>
      </div>
    )
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 pb-28 pt-4 lg:grid-cols-2 lg:pb-8">
      <section className="rounded-3xl bg-white p-5 shadow-sm lg:col-span-2">
        <h2 className="font-display text-2xl font-extrabold text-deep">{t('Language', 'Zubaan')}</h2>
        <p className="mt-1 text-sm text-muted-brand">
          {t(
            'Roman Urdu is the default language. You can switch to English any time, the choice stays on this device.',
            'Roman Urdu default zubaan hai. Aap kabhi bhi English par ja sakte hain, ye choice isi device par rehti hai.',
          )}
        </p>
        <LanguageToggle className="mt-3" />
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="font-display text-2xl font-extrabold text-deep">{t('Outlet settings', 'Outlet ki Settings')}</h2>
        {!isOwner ? (
          <p className="mt-2 text-sm font-semibold text-muted-brand">
            {t('Manager cannot change outlet name, city, phone, or tax. Those are owner only.', 'Manager outlet ka naam, sheher, Phone ya Tax nahi badal sakta. Yeh sirf Malik ke liye hai.')}
          </p>
        ) : null}
        <div className="mt-4 grid gap-3">
          <Field label={t('Outlet name', 'Outlet ka naam')}>
            <input className={inputClass} disabled={!isOwner} value={outlet.name} onChange={(e) => setOutlet({ ...outlet, name: e.target.value })} />
          </Field>
          <Field
            label={t('City', 'Sheher')}
            hint={t(
              'City sets the tax preset. Rates stay editable and must be re-verified with SRB or PRA at launch.',
              'Sheher se Tax preset lagta hai. Rates aap badal sakte hain, launch par SRB ya PRA se dobara confirm karna zaroori hai.',
            )}
          >
            <select className={inputClass} disabled={!isOwner} value={outlet.city} onChange={(e) => applyPreset(e.target.value)}>
              {TAX_PRESETS.map((preset) => (
                <option key={preset.city} value={preset.city}>{preset.city}, {preset.province}</option>
              ))}
            </select>
          </Field>
          <Field label={t('Phone', 'Phone number')}>
            <input className={inputClass} disabled={!isOwner} inputMode="tel" value={outlet.phone} onChange={(e) => setOutlet({ ...outlet, phone: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Chip active={outlet.taxEnabled} disabled={!isOwner} onClick={() => setOutlet({ ...outlet, taxEnabled: !outlet.taxEnabled })}>
              {t('Tax', 'Tax')} {outlet.taxEnabled ? t('on', 'on hai') : t('off, zero tax', 'off hai, Tax nahi')}
            </Chip>
            <Chip active={outlet.serviceChargeEnabled} onClick={() => setOutlet({ ...outlet, serviceChargeEnabled: !outlet.serviceChargeEnabled })}>
              {t('Service charge', 'Service charge')} {outlet.serviceChargeEnabled ? t('on', 'on hai') : t('off', 'off hai')}
            </Chip>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Tax on cash, percent', 'Cash par Tax, feesad')}>
              <input className={inputClass} disabled={!isOwner} inputMode="decimal" value={percents.taxCash} onChange={(e) => setPercents({ ...percents, taxCash: e.target.value })} />
            </Field>
            <Field label={t('Tax on digital, percent', 'Digital par Tax, feesad')}>
              <input className={inputClass} disabled={!isOwner} inputMode="decimal" value={percents.taxDigital} onChange={(e) => setPercents({ ...percents, taxDigital: e.target.value })} />
            </Field>
            <Field label={t('Service charge, percent', 'Service charge, feesad')}>
              <input className={inputClass} inputMode="decimal" value={percents.service} onChange={(e) => setPercents({ ...percents, service: e.target.value })} />
            </Field>
            <Field
              label={t('Counter discount limit, percent', 'Counter Discount ki had, feesad')}
              hint={t('Above this, a manager PIN is asked.', 'Is se zyada par manager ka PIN manga jata hai.')}
            >
              <input className={inputClass} inputMode="decimal" value={percents.discountLimit} onChange={(e) => setPercents({ ...percents, discountLimit: e.target.value })} />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">{t('Payment methods accepted', 'Payment ke tareeqay jo aap lete hain')}</p>
            <div className="flex flex-wrap gap-2">
              {(['cash', 'card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((method) => (
                <Chip key={method} active={outlet.paymentMethods.includes(method)} onClick={() => toggleMethod(method)}>
                  {paymentMethodLabel(method, t)}, {outlet.paymentMethods.includes(method) ? t('on', 'on hai') : t('off', 'off hai')}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">{t('Printer', 'Printer')}</p>
            <div className="flex flex-wrap gap-2">
              <Chip active={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerMode: 'none' })}>{t('No printer', 'Printer nahi hai')}</Chip>
              <Chip active={outlet.printerMode === 'browser'} onClick={() => setOutlet({ ...outlet, printerMode: 'browser' })}>{t('Browser print', 'Browser se print')}</Chip>
              <Chip active={outlet.printerMode === 'bluetooth'} onClick={() => setOutlet({ ...outlet, printerMode: 'bluetooth' })}>
                {t('Bluetooth thermal', 'Bluetooth thermal')}{bluetoothSupported() ? '' : t(' (not in this browser)', ' (is browser mein nahi hai)')}
              </Chip>
              <Chip active={outlet.printerWidthMm === 58} disabled={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerWidthMm: 58 })}>{t('58mm', '58mm')}</Chip>
              <Chip active={outlet.printerWidthMm === 80} disabled={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerWidthMm: 80 })}>{t('80mm', '80mm')}</Chip>
            </div>
            <p className="mt-2 text-xs text-muted-brand">
              {t('Printing is optional. Print failure never blocks billing.', 'Print karna zaroori nahi hai. Print fail ho jaye to Bill kabhi nahi rukta.')}
            </p>
          </div>
        </div>
        <PrimaryButton className="mt-4 w-full" onClick={saveOutlet}>{t('Save settings', 'Settings save karein')}</PrimaryButton>
        {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
      </section>

      <div className="space-y-4">
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-extrabold text-deep">{t('Staff and PINs', 'Staff aur PIN')}</h3>
            <GhostButton onClick={() => setStaffSheet(true)}>{t('Add staff', 'Staff shamil karein')}</GhostButton>
          </div>
          <ul className="mt-3 space-y-2">
            {state.staff.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{person.name}</p>
                  <p className="text-xs text-muted-brand">{roleLabel(person.role, t)}{person.active ? '' : t(', inactive', ', band hai')}</p>
                </div>
                {isOwner || person.role !== 'owner' ? (
                  <GhostButton onClick={() => setPinSheetFor(person.id)}>{t('Change PIN', 'PIN badlein')}</GhostButton>
                ) : null}
                <GhostButton onClick={() => toggleStaffActive(person.id)}>
                  {person.active ? t('Deactivate', 'Band karein') : t('Activate', 'Chalu karein')}
                </GhostButton>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-brand">
            {t(
              'PINs are stored only as salted hashes. Staff never need an email or password.',
              'PIN sirf salted hash ki surat mein save hote hain. Staff ko email ya password ki zaroorat nahi hoti.',
            )}
          </p>
        </section>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-xl font-extrabold text-deep">{t('Tables', 'Table')}</h3>
          <div className="mt-3 flex gap-2">
            <input
              className={inputClass}
              inputMode="numeric"
              value={tableCount}
              onChange={(e) => setTableCount(e.target.value)}
              aria-label={t('Number of tables', 'Table ki tadaad')}
            />
            <PrimaryButton onClick={applyTableCount}>{t('Set tables', 'Table set karein')}</PrimaryButton>
          </div>
          {!isOwner ? (
            <p className="mt-2 text-xs font-semibold text-muted-brand">{t('Manager can add tables. Only the owner can reduce tables.', 'Manager Table barha sakta hai. Sirf Malik Table kam kar sakta hai.')}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            {state.tables.map((table, index) => (
              <input
                key={table.id}
                className="min-h-12 w-20 rounded-xl border border-deep/20 bg-cream px-2 text-center font-bold"
                value={tableNames[index] ?? table.name}
                aria-label={t(`Table name ${table.name}`, `Table ka naam ${table.name}`)}
                onChange={(e) => setTableNames((names) => names.map((name, i) => (i === index ? e.target.value : name)))}
              />
            ))}
          </div>
          <GhostButton className="mt-3" onClick={saveTableNames}>{t('Save table names', 'Table ke naam save karein')}</GhostButton>
        </section>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-xl font-extrabold text-deep">{t('Your data', 'Aap ka data')}</h3>
          <p className="mt-1 text-sm text-muted-brand">
            {t('The outlet data belongs to the outlet. Export any time.', 'Outlet ka data outlet ka hi hai. Aap kabhi bhi export kar sakte hain.')}
          </p>
          {isOwner ? (
            <>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <GhostButton onClick={() => exportJson(state)}>{t('Export JSON', 'JSON export karein')}</GhostButton>
                <GhostButton onClick={() => exportOrdersCsv(state)}>{t('Orders CSV', 'Orders CSV')}</GhostButton>
                <GhostButton onClick={() => exportPaymentsCsv(state)}>{t('Payments CSV', 'Payments CSV')}</GhostButton>
              </div>
              <div className="mt-4 grid gap-2">
                <GhostButton onClick={() => setDangerAction('demo')}>
                  {t('Open demo outlet for testing', 'Testing ke liye demo outlet kholein')}
                </GhostButton>
                <GhostButton className="text-chili" onClick={() => setDangerAction('reset')}>
                  {t('Reset this device and run setup again', 'Ye device reset karke setup dobara chalayein')}
                </GhostButton>
              </div>
            </>
          ) : (
            <p className="mt-3 text-sm font-semibold text-muted-brand">
              {t('Export, demo, and reset are owner only.', 'Export, demo aur reset sirf Malik ke liye hai.')}
            </p>
          )}
        </section>
      </div>

      {staffSheet ? <AddStaffSheet canCreateOwner={isOwner} onClose={() => setStaffSheet(false)} /> : null}
      {pinSheetFor ? <ChangePinSheet staffId={pinSheetFor} onClose={() => setPinSheetFor(null)} /> : null}
      {dangerAction ? (
        <Sheet
          title={dangerAction === 'demo' ? t('Replace this outlet with the demo?', 'Is outlet ko demo se badal dein?') : t('Reset this device?', 'Ye device reset kar dein?')}
          onClose={() => setDangerAction(null)}
        >
          <p className="mb-3 text-sm font-semibold text-chili">
            {t(
              'Warning: this wipes local data on this device. Export first if you need it. Owner PIN is required and this cannot be undone.',
              'Khabardar: is se is device ka local data mit jayega. Zaroorat ho to pehle export kar lein. Malik ka PIN lazmi hai aur yeh wapas nahi hoga.',
            )}
          </p>
          <ManagerPinSheet
            ownerOnly
            title={t('Confirm with owner PIN', 'Malik ke PIN se confirm karein')}
            onClose={() => setDangerAction(null)}
            onOk={async () => {
              const action = dangerAction
              setDangerAction(null)
              if (action === 'demo') {
                replaceState(await demoState())
                nav.go('orders')
              } else {
                replaceState(emptyState())
                setStaff(null)
                nav.go('setup')
              }
            }}
          />
        </Sheet>
      ) : null}
    </div>
  )
}

function AddStaffSheet({ onClose, canCreateOwner }: Readonly<{ onClose: () => void; canCreateOwner: boolean }>) {
  const { t } = useLang()
  const { state, update } = useStore()
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('waiter')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  return (
    <Sheet title={t('Add staff', 'Staff shamil karein')} onClose={onClose}>
      <div className="grid gap-3">
        <Field label={t('Name', 'Naam')}>
          <input className={inputClass} value={name} onChange={(e) => { setName(e.target.value); setError('') }} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ROLE_LABELS) as Role[])
            .filter((r) => canCreateOwner || r !== 'owner')
            .map((r) => (
              <Chip key={r} active={role === r} onClick={() => setRole(r)}>{roleLabel(r, t)}</Chip>
            ))}
        </div>
        <Field label={t('4 digit PIN', '4 digit ka PIN')}>
          <input className={inputClass} inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError('') }} />
        </Field>
      </div>
      {error ? <p className="mt-2 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton
        className="mt-4 w-full"
        disabled={!name.trim() || pin.length !== 4}
        onClick={async () => {
          if (state.staff.some((person) => person.name.trim().toLowerCase() === name.trim().toLowerCase())) {
            setError(t('A staff member with this name already exists.', 'Is naam ka staff pehle se hai.'))
            return
          }
          for (const person of state.staff) {
            if (await verifyPin(pin, person.pinSalt, person.pinHash)) {
              setError(t('This PIN is already used by another staff member. Choose a different PIN.', 'Yeh PIN koi aur staff pehle se use kar raha hai. Alag PIN chuno.'))
              return
            }
          }
          const salt = newSalt()
          const person = { id: newId(), name: name.trim(), role, pinSalt: salt, pinHash: await hashPin(pin, salt), active: true }
          update(
            (draft) => {
              draft.staff.push(person)
            },
            { entity: 'staff', entityId: person.id, op: 'upsert', payload: { id: person.id, name: person.name, role: person.role } },
          )
          onClose()
        }}
      >
        {t('Save staff', 'Staff save karein')}
      </PrimaryButton>
    </Sheet>
  )
}

function ChangePinSheet({ staffId, onClose }: Readonly<{ staffId: string; onClose: () => void }>) {
  const { t } = useLang()
  const { state, staff, update } = useStore()
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const person = state.staff.find((s) => s.id === staffId)
  return (
    <Sheet title={t(`Change PIN, ${person?.name ?? ''}`, `PIN badlein, ${person?.name ?? ''}`)} onClose={onClose}>
      <Field label={t('New 4 digit PIN', 'Naya 4 digit ka PIN')}>
        <input className={inputClass} inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setError('') }} />
      </Field>
      {error ? <p className="mt-2 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton
        className="mt-4 w-full"
        disabled={pin.length !== 4}
        onClick={async () => {
          for (const other of state.staff) {
            if (other.id !== staffId && (await verifyPin(pin, other.pinSalt, other.pinHash))) {
              setError(t('This PIN is already used by another staff member. Choose a different PIN.', 'Yeh PIN koi aur staff pehle se use kar raha hai. Alag PIN chuno.'))
              return
            }
          }
          const salt = newSalt()
          const pinHash = await hashPin(pin, salt)
          const entry = {
            id: newId(),
            at: nowIso(),
            byStaffId: staff?.id ?? 'system',
            action: 'pin-change',
            detail: `PIN changed for ${person?.name ?? 'staff'}`,
            reason: '',
          }
          update(
            (draft) => {
              const target = draft.staff.find((x) => x.id === staffId)
              if (target) {
                target.pinSalt = salt
                target.pinHash = pinHash
              }
              draft.audit = [entry, ...draft.audit].slice(0, 1000)
            },
            { entity: 'audit_entries', entityId: entry.id, op: 'append', payload: entry },
          )
          onClose()
        }}
      >
        {t('Save new PIN', 'Naya PIN save karein')}
      </PrimaryButton>
    </Sheet>
  )
}
