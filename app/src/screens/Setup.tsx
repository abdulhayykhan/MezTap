import { useMemo, useState } from 'react'
import { useStore } from '../store/state'
import type { AppState, Category, MenuItem, PaymentMethod, Role, Staff, Station } from '../types'
import { Chip, Field, GhostButton, Logo, ManagerPinSheet, PrimaryButton, ROLE_LABELS, Sheet, inputClass, roleLabel } from '../components/ui'
import { LanguageToggle, useLang } from '../lib/i18n'
import { TAX_PRESETS } from '../lib/tax'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { newId } from '../lib/ids'
import { hashPin, newSalt } from '../lib/pin'
import { MENU_TEMPLATES, demoState } from '../store/seed'
import { createExtractionProvider, parseBulkMenu, type ExtractedRow } from '../services/extraction'
import type { Nav } from './Orders'

const STEPS: { label: string; labelUr: string }[] = [
  { label: 'Outlet', labelUr: 'Outlet' },
  { label: 'Menu', labelUr: 'Menu' },
  { label: 'Tables and staff', labelUr: 'Table aur staff' },
  { label: 'Payments', labelUr: 'Payment' },
  { label: 'Test order', labelUr: 'Test Order' },
]

interface StaffDraft {
  id: string
  name: string
  role: Role
  pin: string
}

function paymentMethodLabel(method: PaymentMethod, t: (english: string, romanUrdu: string) => string): string {
  if (method === 'cash') return t('Cash', 'Cash')
  if (method === 'card') return t('Card', 'Card')
  if (method === 'jazzcash') return t('JazzCash', 'JazzCash')
  if (method === 'easypaisa') return t('Easypaisa', 'Easypaisa')
  if (method === 'raast') return t('Raast QR', 'Raast QR')
  return method[0].toUpperCase() + method.slice(1)
}

function toggledPaymentMethods(methods: PaymentMethod[], method: PaymentMethod): PaymentMethod[] {
  return methods.includes(method) ? methods.filter((m) => m !== method) : [...methods, method]
}

export default function Setup({ nav }: Readonly<{ nav: Nav }>) {
  const { t } = useLang()
  const { state, staff, update, replaceState } = useStore()
  const [step, setStep] = useState(state.setupStep || 0)
  const [outlet, setOutlet] = useState(state.outlet)
  const [rows, setRows] = useState<ExtractedRow[]>([])
  const [bulkText, setBulkText] = useState('')
  const [bulkCategory, setBulkCategory] = useState('Menu')
  const [photoUrl, setPhotoUrl] = useState('')
  const [menuMessage, setMenuMessage] = useState('')
  const [tableCount, setTableCount] = useState('10')
  const [setupError, setSetupError] = useState('')
  const [demoConfirmOpen, setDemoConfirmOpen] = useState(false)
  const [categoryStations, setCategoryStations] = useState<Record<string, Station>>({})
  const [staffDraft, setStaffDraft] = useState<StaffDraft[]>([
    { id: 'staff-owner', name: '', role: 'owner', pin: '' },
    { id: 'staff-counter', name: '', role: 'counter', pin: '' },
    { id: 'staff-waiter', name: '', role: 'waiter', pin: '' },
    { id: 'staff-kitchen', name: '', role: 'kitchen', pin: '' },
  ])
  const provider = useMemo(() => createExtractionProvider(), [])
  const allConfirmed = rows.length > 0 && rows.every((row) => row.confirmed && row.name.trim() && row.priceRupees > 0)

  function goStep(next: number, mutate?: (draft: AppState) => void) {
    setStep(next)
    setSetupError('')
    update((draft) => {
      draft.setupStep = next
      draft.outlet = outlet
      if (mutate) mutate(draft)
    })
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    setPhotoUrl(URL.createObjectURL(file))
    if (!provider.configured) {
      setMenuMessage(t('Menu photo reading is not connected yet, so nothing was read from this photo. Add items by typing or paste your menu list below. Every row still needs your confirmation.', 'Menu ki photo parhna abhi connect nahi hai, is liye is photo se kuch nahi parha gaya. Cheezein type karke add karein ya neeche apni Menu list paste karein. Har row ko aap ko confirm karna hoga.'))
      return
    }
    try {
      const extracted = await provider.extract(file)
      setRows(extracted)
      setMenuMessage(t('Check every row. Rows marked Check are low confidence. Nothing goes live until you confirm each row.', 'Har row check karein. Jin rows par check ka nishan hai, un par yakeen kam hai. Jab tak aap har row confirm nahi karte, kuch bhi live nahi hoga.'))
    } catch (error) {
      setMenuMessage(error instanceof Error ? error.message : t('Menu photo could not be read.', 'Menu ki photo parhi nahi ja saki.'))
    }
  }

  function loadTemplate(index: number) {
    const template = MENU_TEMPLATES[index]
    const extracted: ExtractedRow[] = template.categories.flatMap((category) =>
      category.items.map((item, i) => ({
        id: `template-${category.name}-${i}`,
        category: category.name,
        name: item.name,
        priceRupees: item.rupees,
        confidence: 1,
        confirmed: false,
      })),
    )
    setRows(extracted)
    setMenuMessage(`${template.name} ${t('template loaded. Tick what you sell, fix prices, confirm every row you keep. Delete rows you do not sell.', 'template load ho gaya. Jo bechte hain us par tick karein, qeematein theek karein, jo row rakhni hai use confirm karein. Jo nahi bechte, woh row hata dein.')}`)
  }

  function saveMenuAndContinue() {
    const categories: Category[] = []
    const items: MenuItem[] = []
    for (const row of rows) {
      let category = categories.find((c) => c.name.toLowerCase() === row.category.trim().toLowerCase())
      if (!category) {
        category = {
          id: newId(),
          name: row.category.trim() || 'Menu',
          station: categoryStations[row.category.trim().toLowerCase()] ?? (/chai|coffee|drink/i.test(row.category) ? 'chai' : 'kitchen'),
          sort: categories.length + 1,
        }
        categories.push(category)
      }
      items.push({
        id: newId(),
        categoryId: category.id,
        name: row.name.trim(),
        pricePaisa: rupeesToPaisa(row.priceRupees),
        station: category.station,
        available: true,
        version: 1,
        variants: [],
        modifiers: [],
        isDeal: /deal/i.test(row.name),
        dealNote: '',
      })
    }
    goStep(2, (draft) => {
      draft.categories = categories
      draft.items = items
      draft.menuVersion += 1
    })
  }

  async function saveTablesStaffAndContinue() {
    const count = Number(tableCount)
    if (!Number.isInteger(count) || count < 1 || count > 100) {
      setSetupError(t('At least 1 table is required, and at most 100.', 'Kam az kam 1 Table lazmi hai, aur zyada se zyada 100.'))
      return
    }
    const filled = staffDraft.filter((draft) => draft.name.trim() || draft.pin)
    const partial = filled.find((draft) => !draft.name.trim() || draft.pin.length !== 4)
    if (partial) {
      setSetupError(t('A staff row is incomplete. Write the name and a 4 digit PIN, or clear the whole row.', 'Aik staff row adhoori hai. Naam aur 4 number ka PIN likho, ya poori row khaali kar do.'))
      return
    }
    if (!filled.some((draft) => draft.role === 'owner')) {
      setSetupError(t('Owner row is required. Write the owner name and PIN.', 'Malik wali row lazmi hai. Malik ka naam aur PIN likho.'))
      return
    }
    const names = new Set<string>()
    const pins = new Set<string>()
    for (const draft of filled) {
      const nameKey = draft.name.trim().toLowerCase()
      if (names.has(nameKey)) {
        setSetupError(t(`Duplicate staff name: ${draft.name.trim()}. Every name must be different.`, `Staff ka naam dohra hai: ${draft.name.trim()}. Har naam alag hona chahiye.`))
        return
      }
      if (pins.has(draft.pin)) {
        setSetupError(t('Duplicate staff PIN. Every person needs a different PIN.', 'Staff ka PIN dohra hai. Har banday ko alag PIN chahiye.'))
        return
      }
      names.add(nameKey)
      pins.add(draft.pin)
    }
    const staff: Staff[] = []
    for (const draft of filled) {
      const salt = newSalt()
      staff.push({ id: newId(), name: draft.name.trim(), role: draft.role, pinSalt: salt, pinHash: await hashPin(draft.pin, salt), active: true })
    }
    goStep(3, (draft) => {
      draft.tables = Array.from({ length: count }, (_, i) => ({
        id: newId(),
        name: `T${i + 1}`,
        billRequested: false,
        reserved: false,
      }))
      draft.staff = staff
      draft.isDemo = false
    })
  }

  function updateStaffDraft(index: number, patch: Partial<StaffDraft>) {
    setStaffDraft((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)))
  }

  function togglePaymentMethod(method: PaymentMethod) {
    setOutlet((current) => ({ ...current, paymentMethods: toggledPaymentMethods(current.paymentMethods, method) }))
  }

  function finishSetup() {
    if (!outlet.name.trim()) {
      setSetupError(t('Outlet name is required.', 'Outlet ka naam lazmi hai.'))
      setStep(0)
      return
    }
    if (state.tables.length < 1 || !state.staff.some((person) => person.role === 'owner' && person.active)) {
      setSetupError(t('Tables and owner staff are required before finishing. Go back and complete that step.', 'Mukammal karne se pehle Table aur Malik staff lazmi hai. Wapas ja kar woh step mukammal karo.'))
      setStep(2)
      return
    }
    if (outlet.paymentMethods.length < 1) {
      setSetupError(t('Choose at least one payment method.', 'Kam az kam aik payment ka tareeqa chuno.'))
      setStep(3)
      return
    }
    update((draft) => {
      draft.outlet = outlet
      draft.setupComplete = true
      draft.setupStep = 0
      draft.isDemo = false
    })
    nav.go('orders')
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Logo />
        <LanguageToggle />
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-muted-brand">{t('Setup, about 10 minutes', 'Setup, taqreeban 10 minute')}</span>
      </div>
      <div className="mt-5 flex gap-1" aria-label={t('Setup progress', 'Setup ki progress')}>
        {STEPS.map((stepLabel, index) => (
          <div key={stepLabel.label} className={`h-2 flex-1 rounded-full ${index <= step ? 'bg-mez' : 'bg-deep/15'}`} title={t(stepLabel.label, stepLabel.labelUr)} />
        ))}
      </div>
      <h1 className="mt-4 font-display text-3xl font-extrabold text-deep">{t(STEPS[step].label, STEPS[step].labelUr)}</h1>
      {setupError ? <p className="mt-3 rounded-xl bg-chili/10 p-3 text-sm font-bold text-chili">{setupError}</p> : null}

      {step === 0 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <div className="grid gap-3">
            <Field label={t('Outlet name', 'Outlet ka naam')}>
              <input className={inputClass} value={outlet.name} onChange={(e) => setOutlet({ ...outlet, name: e.target.value })} placeholder={t('For example, Chai Wala Cafe', 'Misal ke tor par, Chai Wala Cafe')} />
            </Field>
            <Field label={t('City', 'Shehar')} hint={t('City sets the tax preset. You can change rates later in Settings.', 'Shehar se tax preset lag jata hai. Rates baad mein Settings mein badal sakte hain.')}>
              <select
                className={inputClass}
                value={outlet.city}
                onChange={(e) => {
                  const preset = TAX_PRESETS.find((p) => p.city === e.target.value)
                  setOutlet({ ...outlet, city: e.target.value, taxCashBps: preset?.taxCashBps ?? 0, taxDigitalBps: preset?.taxDigitalBps ?? 0 })
                }}
              >
                {TAX_PRESETS.map((preset) => (
                  <option key={preset.city} value={preset.city}>{preset.city}, {preset.province}</option>
                ))}
              </select>
            </Field>
            <p className="rounded-xl bg-cream p-3 text-sm text-muted-brand">
              {t(
                'Tax rates for this city are a preset only. Re-verify the cash and digital rates with SRB or PRA at launch, and change them in Settings if needed.',
                'Is sheher ke Tax rates sirf preset hain. Launch par Cash aur digital rates SRB ya PRA se dobara confirm karein, aur zaroorat ho to Settings mein badal dein.',
              )}{' '}
              {t('Service charge is separate from tax. If your outlet charges no tax, switch tax off in Settings.', 'Service charge Tax se alag hai. Agar aap ke outlet par Tax nahi lagta, to Settings mein Tax band kar dein.')}
            </p>
            <Field label={t('Phone number', 'Phone number')}>
              <input className={inputClass} inputMode="tel" value={outlet.phone} onChange={(e) => setOutlet({ ...outlet, phone: e.target.value })} />
            </Field>
          </div>
          <PrimaryButton className="mt-4 w-full" disabled={!outlet.name.trim()} onClick={() => goStep(1)}>
            {t('Continue to menu', 'Menu par jayein')}
          </PrimaryButton>
          <GhostButton
            className="mt-2 w-full"
            onClick={async () => {
              if (state.setupComplete && !state.isDemo && staff?.role === 'owner') {
                setDemoConfirmOpen(true)
                return
              }
              replaceState(await demoState())
              nav.go('orders')
            }}
          >
            {t('Skip setup, open demo outlet for testing', 'Setup chhodein, testing ke liye demo outlet kholein')}
          </GhostButton>
          {demoConfirmOpen ? (
            <Sheet title={t('Replace this outlet with the demo?', 'Is outlet ko demo se badal dein?')} onClose={() => setDemoConfirmOpen(false)}>
              <p className="mb-3 text-sm font-semibold text-chili">
                {t(
                  'Warning: this wipes the real outlet data on this device. Owner PIN is required.',
                  'Khabardar: is se is device par asal outlet ka data mit jayega. Malik ka PIN lazmi hai.',
                )}
              </p>
              <ManagerPinSheet
                ownerOnly
                title={t('Confirm demo wipe', 'Demo wipe confirm karein')}
                onClose={() => setDemoConfirmOpen(false)}
                onOk={async () => {
                  setDemoConfirmOpen(false)
                  replaceState(await demoState())
                  nav.go('orders')
                }}
              />
            </Sheet>
          ) : null}
          <p className="mt-2 text-center text-xs text-muted-brand">{t('Demo data is labelled and never mixes with a real outlet.', 'Demo data par demo likha hota hai, asal outlet se kabhi nahi milta.')}</p>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <Field
            label={t('Menu card photo', 'Menu card ki photo')}
            hint={
              provider.configured
                ? t('Items and prices will be read into a list for your confirmation.', 'Cheezein aur qeematein parh kar list mein aa jayengi, aap confirm kar dein ge.')
                : t('Photo reading is not connected yet. Use typing, paste, or a template below.', 'Photo parhna abhi connect nahi hai. Type karein, paste karein, ya neeche template use karein.')
            }
          >
            <input className={inputClass} type="file" accept="image/*,.pdf" onChange={(e) => void onPhoto(e.target.files?.[0])} />
          </Field>
          {photoUrl ? <img src={photoUrl} alt={t('Your menu card', 'Aap ka Menu card')} className="mt-3 max-h-56 w-full rounded-2xl object-contain" /> : null}
          {menuMessage ? <p className="mt-3 rounded-xl bg-cream p-3 text-sm font-semibold">{menuMessage}</p> : null}

          <p className="mb-2 mt-5 text-sm font-bold">{t('Or start from a template', 'Ya template se shuru karein')}</p>
          <div className="flex flex-wrap gap-2">
            {MENU_TEMPLATES.map((template, index) => (
              <Chip key={template.name} onClick={() => loadTemplate(index)}>{template.name}</Chip>
            ))}
          </div>

          <div className="mt-5 grid gap-2">
            <Field label={t('Paste menu list', 'Menu list paste karein')} hint={t('One item per line, name then price. For example: Zinger Burger, 450', 'Har line mein aik cheez, pehle naam phir qeemat. Misal: Zinger Burger, 450')}>
              <textarea className={inputClass} rows={4} value={bulkText} onChange={(e) => setBulkText(e.target.value)} />
            </Field>
            <div className="flex gap-2">
              <input className={inputClass} value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} aria-label={t('Category for pasted items', 'Paste ki gayi cheezon ki category')} />
              <GhostButton onClick={() => setRows((current) => [...current, ...parseBulkMenu(bulkText, bulkCategory || 'Menu')])}>{t('Add list', 'List add karein')}</GhostButton>
            </div>
          </div>

          {rows.length ? (
            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-display font-extrabold text-deep">{t('Confirm every row', 'Har row confirm karein')}</p>
                <GhostButton onClick={() => setRows((current) => current.map((row) => (row.confidence >= 0.8 ? { ...row, confirmed: true } : row)))}>{t('Confirm all clear rows', 'Saaf rows sab confirm karein')}</GhostButton>
              </div>
              <p className="text-xs font-semibold text-muted-brand">
                {t('Rows marked check are low confidence. Confirm all does not tick them, tick each one yourself after checking.', 'Jin rows par check likha hai, un par yakeen kam hai. Sab confirm karne se woh tick nahi hoti, check karke har aik ko khud tick karein.')}
              </p>
              <div className="space-y-2">
                {[...new Set(rows.map((row) => row.category.trim() || 'Menu'))].map((categoryName) => {
                  const key = categoryName.toLowerCase()
                  const station = categoryStations[key] ?? (/chai|coffee|drink/i.test(categoryName) ? 'chai' : 'kitchen')
                  return (
                    <div key={key} className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">{categoryName}</span>
                      <Chip active={station === 'kitchen'} onClick={() => setCategoryStations((current) => ({ ...current, [key]: 'kitchen' }))}>{t('Kitchen', 'Kitchen')}</Chip>
                      <Chip active={station === 'chai'} onClick={() => setCategoryStations((current) => ({ ...current, [key]: 'chai' }))}>{t('Chai counter', 'Chai counter')}</Chip>
                    </div>
                  )
                })}
              </div>
              {rows.map((row) => (
                <div key={row.id} className={`grid grid-cols-[auto_1fr_92px_auto] items-center gap-2 rounded-2xl p-2 ${row.confidence < 0.8 ? 'bg-amber-brand/25' : 'bg-cream'}`}>
                  <input
                    type="checkbox"
                    className="h-6 w-6"
                    checked={row.confirmed}
                    aria-label={`${t('Confirm', 'Confirm karein')} ${row.name}`}
                    onChange={(e) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, confirmed: e.target.checked } : r)))}
                  />
                  <div>
                    <input
                      className="min-h-12 w-full rounded-xl border border-deep/15 bg-white px-2 font-semibold"
                      value={row.name}
                      aria-label={t('Item name', 'Cheez ka naam')}
                      onChange={(e) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r)))}
                    />
                    <p className="mt-0.5 text-xs text-muted-brand">{row.category}{row.confidence < 0.8 ? t(', check this row', ', yeh row check karein') : ''}</p>
                  </div>
                  <input
                    className="money min-h-12 w-full rounded-xl border border-deep/15 bg-white px-2 font-bold"
                    inputMode="decimal"
                    value={row.priceRupees || ''}
                    aria-label={`${row.name} ${t('price', 'ki qeemat')}`}
                    onChange={(e) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, priceRupees: Number(e.target.value) || 0 } : r)))}
                  />
                  <button type="button" aria-label={`${t('Remove', 'Hatayein')} ${row.name}`} className="min-h-12 min-w-12 rounded-full bg-white font-bold text-chili" onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}>
                    x
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex gap-2">
            <GhostButton onClick={() => goStep(0)}>{t('Back', 'Wapas')}</GhostButton>
            <PrimaryButton className="flex-1" disabled={!allConfirmed} onClick={saveMenuAndContinue}>
              {rows.length ? `${t('Save', 'Save karein')} ${rows.length} ${t('items', 'cheezein')}, ${formatRs(rows.reduce((s, r) => s + rupeesToPaisa(r.priceRupees), 0))} ${t('menu value', 'Menu ki qeemat')}` : t('Add menu items first', 'Pehle Menu mein cheezein add karein')}
            </PrimaryButton>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <Field label={t('How many tables?', 'Kitne Table hain?')}>
            <input className={inputClass} inputMode="numeric" value={tableCount} onChange={(e) => setTableCount(e.target.value)} />
          </Field>
          <h3 className="mb-2 mt-5 font-display text-lg font-extrabold text-deep">{t('Staff PINs', 'Staff ke PIN')}</h3>
          <p className="mb-3 text-sm text-muted-brand">{t('Each person gets a role and a 4 digit PIN. Leave a row empty to skip it. Owner row is required.', 'Har banday ko aik role aur 4 number ka PIN milega. Jo row nahi chahiye, use khaali chhod dein. Malik wali row lazmi hai.')}</p>
          <StaffDraftRows drafts={staffDraft} onChange={updateStaffDraft} />
          <div className="mt-4 flex gap-2">
            <GhostButton onClick={() => goStep(1)}>{t('Back', 'Wapas')}</GhostButton>
            <PrimaryButton className="flex-1" onClick={() => void saveTablesStaffAndContinue()}>
              {t('Continue', 'Aage barhein')}
            </PrimaryButton>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <p className="mb-2 text-sm font-bold">{t('Payment methods you accept', 'Aap kaun si payment lete hain')}</p>
          <PaymentMethodChips methods={outlet.paymentMethods} onToggle={togglePaymentMethod} />
          <p className="mb-2 mt-5 text-sm font-bold">{t('Printer, optional', 'Printer, agar hai to')}</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerMode: 'none' })}>{t('No printer, kitchen screen', 'Printer nahi, Kitchen screen')}</Chip>
            <Chip active={outlet.printerMode === 'browser'} onClick={() => setOutlet({ ...outlet, printerMode: 'browser' })}>{t('Browser print', 'Browser se print')}</Chip>
            <Chip active={outlet.printerMode === 'bluetooth'} onClick={() => setOutlet({ ...outlet, printerMode: 'bluetooth' })}>{t('Bluetooth thermal', 'Bluetooth thermal')}</Chip>
            <Chip active={outlet.printerWidthMm === 58} disabled={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerWidthMm: 58 })}>58mm</Chip>
            <Chip active={outlet.printerWidthMm === 80} disabled={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerWidthMm: 80 })}>80mm</Chip>
          </div>
          <p className="mt-3 text-sm text-muted-brand">{t('You can skip the printer. The kitchen screen works without one, and print failure never blocks billing.', 'Printer chhod sakte hain. Kitchen screen is ke baghair chalti hai, aur print na ho to Bill kabhi nahi rukta.')}</p>
          <div className="mt-4 flex gap-2">
            <GhostButton onClick={() => goStep(2)}>{t('Back', 'Wapas')}</GhostButton>
            <PrimaryButton
              className="flex-1"
              onClick={() => {
                if (outlet.paymentMethods.length < 1) {
                  setSetupError(t('Choose at least one payment method.', 'Kam az kam aik payment ka tareeqa chuno.'))
                  return
                }
                goStep(4)
              }}
            >
              {t('Continue to test order', 'Test Order par jayein')}
            </PrimaryButton>
          </div>
        </section>
      ) : null}

      {step === 4 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-base">
            {t('Your outlet is ready. Do one guided test order now: pick a table, tap an item, send it to the kitchen, then open the bill and take a cash payment.', 'Aap ka outlet tayyar hai. Ab aik test Order kar ke dekhein: Table chunein, koi cheez tap karein, Kitchen mein bhejein, phir Bill khol kar Cash payment lein.')}
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-brand">
            <li>{t('Orders screen, choose T1.', 'Order screen par T1 chunein.')}</li>
            <li>{t('Tap one item, then Send to Kitchen.', 'Aik cheez tap karein, phir Kitchen mein bhejein.')}</li>
            <li>{t('Kitchen screen, mark it ready.', 'Kitchen screen par ready kar dein.')}</li>
            <li>{t('Open bill, take cash payment.', 'Bill kholein, Cash payment lein.')}</li>
            <li>{t('Check Hisaab shows the sale.', 'Hisaab mein sale check karein.')}</li>
          </ol>
          <PrimaryButton className="mt-4 w-full" onClick={finishSetup}>
            {t('Finish setup, start test order', 'Setup mukammal karein, test Order shuru karein')}
          </PrimaryButton>
          <GhostButton className="mt-2 w-full" onClick={() => goStep(3)}>{t('Back', 'Wapas')}</GhostButton>
        </section>
      ) : null}
    </div>
  )
}

function StaffDraftRows(
  props: Readonly<{ drafts: StaffDraft[]; onChange: (index: number, patch: Partial<StaffDraft>) => void }>,
) {
  const { t } = useLang()
  return (
    <div className="space-y-3">
      {props.drafts.map((draft, index) => (
        <div key={draft.id} className="grid grid-cols-[1fr_130px_92px] gap-2">
          <input className={inputClass} placeholder={t('Name', 'Naam')} aria-label={t('Name', 'Naam')} value={draft.name} onChange={(e) => props.onChange(index, { name: e.target.value })} />
          <select className={inputClass} value={draft.role} onChange={(e) => props.onChange(index, { role: e.target.value as Role })}>
            {(Object.keys(ROLE_LABELS) as Role[]).map((role) => (
              <option key={role} value={role}>{roleLabel(role, t)}</option>
            ))}
          </select>
          <input className={inputClass} placeholder={t('PIN', 'PIN')} aria-label={t('PIN', 'PIN')} inputMode="numeric" maxLength={4} type="password" value={draft.pin} onChange={(e) => props.onChange(index, { pin: e.target.value.replace(/\D/g, '') })} />
        </div>
      ))}
    </div>
  )
}

function PaymentMethodChips(
  props: Readonly<{ methods: PaymentMethod[]; onToggle: (method: PaymentMethod) => void }>,
) {
  const { t } = useLang()
  return (
    <div className="flex flex-wrap gap-2">
      {(['cash', 'card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((method) => (
        <Chip key={method} active={props.methods.includes(method)} onClick={() => props.onToggle(method)}>
          {paymentMethodLabel(method, t)}, {props.methods.includes(method) ? t('on', 'on hai') : t('off', 'off hai')}
        </Chip>
      ))}
    </div>
  )
}
