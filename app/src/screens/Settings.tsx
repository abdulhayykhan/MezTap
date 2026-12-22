import { useState } from 'react'
import { useStore } from '../store/state'
import type { PaymentMethod, Role } from '../types'
import { Chip, Field, GhostButton, PrimaryButton, ROLE_LABELS, Sheet, inputClass } from '../components/ui'
import { bpsToPercent, percentToBps } from '../lib/money'
import { TAX_PRESETS } from '../lib/tax'
import { hashPin, newSalt } from '../lib/pin'
import { newId } from '../lib/ids'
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

function roleLabel(role: Role, t: T): string {
  if (role === 'owner') return t('Owner', 'Maalik')
  if (role === 'manager') return t('Manager', 'Manager')
  if (role === 'counter') return t('Counter', 'Counter')
  if (role === 'waiter') return t('Waiter', 'Waiter')
  return t('Kitchen', 'Kitchen')
}

export default function Settings({ nav }: Readonly<{ nav: Nav }>) {
  const { t } = useLang()
  const { state, staff, update, audit, replaceState, setStaff } = useStore()
  const [outlet, setOutlet] = useState(state.outlet)
  const [staffSheet, setStaffSheet] = useState(false)
  const [pinSheetFor, setPinSheetFor] = useState<string | null>(null)
  const [tableCount, setTableCount] = useState(String(state.tables.length))
  const [message, setMessage] = useState('')
  const isOwner = staff?.role === 'owner'

  function saveOutlet() {
    update(
      (draft) => {
        draft.outlet = outlet
      },
      { entity: 'outlets', entityId: outlet.id, op: 'upsert', payload: outlet },
    )
    audit('settings', 'Outlet settings updated')
    setMessage(t('Settings saved.', 'Settings save ho gayi hain.'))
  }

  function applyPreset(city: string) {
    const preset = TAX_PRESETS.find((p) => p.city === city)
    if (!preset) return
    setOutlet({ ...outlet, city, taxCashBps: preset.taxCashBps, taxDigitalBps: preset.taxDigitalBps })
  }

  function toggleMethod(method: PaymentMethod) {
    setOutlet((current) => ({
      ...current,
      paymentMethods: current.paymentMethods.includes(method)
        ? current.paymentMethods.filter((m) => m !== method)
        : [...current.paymentMethods, method],
    }))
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
        <h2 className="font-display text-2xl font-extrabold text-deep">{t('Outlet settings', 'Outlet ki settings')}</h2>
        <div className="mt-4 grid gap-3">
          <Field label={t('Outlet name', 'Outlet ka naam')}>
            <input className={inputClass} value={outlet.name} onChange={(e) => setOutlet({ ...outlet, name: e.target.value })} />
          </Field>
          <Field
            label={t('City', 'Sheher')}
            hint={t(
              'City sets the tax preset. Rates stay editable and must be re-verified with SRB or PRA at launch.',
              'Sheher se tax preset lagta hai. Rates aap badal sakte hain, launch par SRB ya PRA se dobara confirm karna zaroori hai.',
            )}
          >
            <select className={inputClass} value={outlet.city} onChange={(e) => applyPreset(e.target.value)}>
              {TAX_PRESETS.map((preset) => (
                <option key={preset.city} value={preset.city}>{preset.city}, {preset.province}</option>
              ))}
            </select>
          </Field>
          <Field label={t('Phone', 'Phone')}>
            <input className={inputClass} inputMode="tel" value={outlet.phone} onChange={(e) => setOutlet({ ...outlet, phone: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Chip active={outlet.taxEnabled} onClick={() => setOutlet({ ...outlet, taxEnabled: !outlet.taxEnabled })}>
              {t('Tax', 'Tax')} {outlet.taxEnabled ? t('on', 'on') : t('off, zero tax', 'off, tax nahi')}
            </Chip>
            <Chip active={outlet.serviceChargeEnabled} onClick={() => setOutlet({ ...outlet, serviceChargeEnabled: !outlet.serviceChargeEnabled })}>
              {t('Service charge', 'Service charge')} {outlet.serviceChargeEnabled ? t('on', 'on') : t('off', 'off')}
            </Chip>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Tax on cash, percent', 'Cash par tax, percent')}>
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.taxCashBps)} onChange={(e) => setOutlet({ ...outlet, taxCashBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
            <Field label={t('Tax on digital, percent', 'Digital par tax, percent')}>
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.taxDigitalBps)} onChange={(e) => setOutlet({ ...outlet, taxDigitalBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
            <Field label={t('Service charge, percent', 'Service charge, percent')}>
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.serviceChargeBps)} onChange={(e) => setOutlet({ ...outlet, serviceChargeBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
            <Field
              label={t('Counter discount limit, percent', 'Counter Discount limit, percent')}
              hint={t('Above this, a manager PIN is asked.', 'Is se zyada par manager ka PIN manga jata hai.')}
            >
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.discountLimitBps)} onChange={(e) => setOutlet({ ...outlet, discountLimitBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">{t('Payment methods accepted', 'Payment ke tareeqay jo aap lete hain')}</p>
            <div className="flex flex-wrap gap-2">
              {(['cash', 'card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((method) => (
                <Chip key={method} active={outlet.paymentMethods.includes(method)} onClick={() => toggleMethod(method)}>
                  {paymentMethodLabel(method, t)}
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
              <Chip active={outlet.printerWidthMm === 58} onClick={() => setOutlet({ ...outlet, printerWidthMm: 58 })}>{t('58mm', '58mm')}</Chip>
              <Chip active={outlet.printerWidthMm === 80} onClick={() => setOutlet({ ...outlet, printerWidthMm: 80 })}>{t('80mm', '80mm')}</Chip>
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
            {isOwner ? <GhostButton onClick={() => setStaffSheet(true)}>{t('Add staff', 'Staff shamil karein')}</GhostButton> : null}
          </div>
          <ul className="mt-3 space-y-2">
            {state.staff.map((person) => (
              <li key={person.id} className="flex items-center gap-2 rounded-2xl bg-cream p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{person.name}</p>
                  <p className="text-xs text-muted-brand">{roleLabel(person.role, t)}{person.active ? '' : t(', inactive', ', band hai')}</p>
                </div>
                {isOwner ? (
                  <>
                    <GhostButton onClick={() => setPinSheetFor(person.id)}>{t('Change PIN', 'PIN badlein')}</GhostButton>
                    <GhostButton
                      onClick={() =>
                        update((draft) => {
                          const target = draft.staff.find((s) => s.id === person.id)
                          if (target) target.active = !target.active
                        })
                      }
                    >
                      {person.active ? t('Deactivate', 'Band karein') : t('Activate', 'Chalu karein')}
                    </GhostButton>
                  </>
                ) : null}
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
          <h3 className="font-display text-xl font-extrabold text-deep">{t('Tables', 'Tables')}</h3>
          <div className="mt-3 flex gap-2">
            <input
              className={inputClass}
              inputMode="numeric"
              value={tableCount}
              onChange={(e) => setTableCount(e.target.value)}
              aria-label={t('Number of tables', 'Tables ki tadaad')}
            />
            <PrimaryButton
              onClick={() => {
                const count = Math.max(0, Math.min(100, Number(tableCount) || 0))
                update((draft) => {
                  const existing = draft.tables
                  draft.tables = Array.from({ length: count }, (_, i) => existing[i] ?? { id: newId(), name: `T${i + 1}`, billRequested: false, reserved: false })
                })
                setMessage(t(`Tables set to ${count}.`, `Tables ki tadaad ${count} kar di gayi hai.`))
              }}
            >
              {t('Set tables', 'Tables set karein')}
            </PrimaryButton>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {state.tables.map((table) => (
              <input
                key={table.id}
                className="min-h-12 w-20 rounded-xl border border-deep/20 bg-cream px-2 text-center font-bold"
                value={table.name}
                aria-label={t(`Table name ${table.name}`, `Table ka naam ${table.name}`)}
                onChange={(e) =>
                  update((draft) => {
                    const target = draft.tables.find((t) => t.id === table.id)
                    if (target) target.name = e.target.value
                  })
                }
              />
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-xl font-extrabold text-deep">{t('Your data', 'Aap ka data')}</h3>
          <p className="mt-1 text-sm text-muted-brand">
            {t('The outlet data belongs to the outlet. Export any time.', 'Outlet ka data outlet ka hi hai. Aap kabhi bhi export kar sakte hain.')}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <GhostButton onClick={() => exportJson(state)}>{t('Export JSON', 'JSON export karein')}</GhostButton>
            <GhostButton onClick={() => exportOrdersCsv(state)}>{t('Orders CSV', 'Orders CSV')}</GhostButton>
            <GhostButton onClick={() => exportPaymentsCsv(state)}>{t('Payments CSV', 'Payments CSV')}</GhostButton>
          </div>
          <div className="mt-4 grid gap-2">
            <GhostButton
              onClick={async () => {
                replaceState(await demoState())
                nav.go('orders')
              }}
            >
              {t('Open demo outlet for testing', 'Testing ke liye demo outlet kholein')}
            </GhostButton>
            {isOwner ? (
              <GhostButton
                className="text-chili"
                onClick={() => {
                  if (
                    window.confirm(
                      t(
                        'Start again from setup? Local data on this device will be cleared. Export first if you need it.',
                        'Setup dobara shuru karein? Is device ka local data saaf ho jayega. Zaroorat ho to pehle export kar lein.',
                      ),
                    )
                  ) {
                    replaceState(emptyState())
                    setStaff(null)
                    nav.go('setup')
                  }
                }}
              >
                {t('Reset this device and run setup again', 'Ye device reset karke setup dobara chalayein')}
              </GhostButton>
            ) : null}
          </div>
        </section>
      </div>

      {staffSheet ? <AddStaffSheet onClose={() => setStaffSheet(false)} /> : null}
      {pinSheetFor ? <ChangePinSheet staffId={pinSheetFor} onClose={() => setPinSheetFor(null)} /> : null}
    </div>
  )
}

function AddStaffSheet({ onClose }: Readonly<{ onClose: () => void }>) {
  const { t } = useLang()
  const { update } = useStore()
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('waiter')
  const [pin, setPin] = useState('')
  return (
    <Sheet title={t('Add staff', 'Staff shamil karein')} onClose={onClose}>
      <div className="grid gap-3">
        <Field label={t('Name', 'Naam')}>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
            <Chip key={r} active={role === r} onClick={() => setRole(r)}>{roleLabel(r, t)}</Chip>
          ))}
        </div>
        <Field label={t('4 digit PIN', '4 digit ka PIN')}>
          <input className={inputClass} inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
        </Field>
      </div>
      <PrimaryButton
        className="mt-4 w-full"
        disabled={!name.trim() || pin.length !== 4}
        onClick={async () => {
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
  const { state, update, audit } = useStore()
  const [pin, setPin] = useState('')
  const person = state.staff.find((s) => s.id === staffId)
  return (
    <Sheet title={t(`Change PIN, ${person?.name ?? ''}`, `PIN badlein, ${person?.name ?? ''}`)} onClose={onClose}>
      <Field label={t('New 4 digit PIN', 'Naya 4 digit ka PIN')}>
        <input className={inputClass} inputMode="numeric" maxLength={4} type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      </Field>
      <PrimaryButton
        className="mt-4 w-full"
        disabled={pin.length !== 4}
        onClick={async () => {
          const salt = newSalt()
          const pinHash = await hashPin(pin, salt)
          update((draft) => {
            const target = draft.staff.find((s) => s.id === staffId)
            if (target) {
              target.pinSalt = salt
              target.pinHash = pinHash
            }
          })
          audit('pin-change', `PIN changed for ${person?.name ?? 'staff'}`)
          onClose()
        }}
      >
        {t('Save new PIN', 'Naya PIN save karein')}
      </PrimaryButton>
    </Sheet>
  )
}
