import { useMemo, useState } from 'react'
import { useStore } from '../store/state'
import type { Category, MenuItem, PaymentMethod, Role, Staff } from '../types'
import { Chip, Field, GhostButton, Logo, PrimaryButton, ROLE_LABELS, inputClass } from '../components/ui'
import { TAX_PRESETS } from '../lib/tax'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { newId } from '../lib/ids'
import { hashPin, newSalt } from '../lib/pin'
import { MENU_TEMPLATES, demoState } from '../store/seed'
import { createExtractionProvider, parseBulkMenu, type ExtractedRow } from '../services/extraction'
import type { Nav } from './Orders'

const STEPS = ['Outlet', 'Menu', 'Tables and staff', 'Payments', 'Test order']

export default function Setup({ nav }: { nav: Nav }) {
  const { state, update, replaceState } = useStore()
  const [step, setStep] = useState(state.setupStep || 0)
  const [outlet, setOutlet] = useState(state.outlet)
  const [rows, setRows] = useState<ExtractedRow[]>([])
  const [bulkText, setBulkText] = useState('')
  const [bulkCategory, setBulkCategory] = useState('Menu')
  const [photoUrl, setPhotoUrl] = useState('')
  const [menuMessage, setMenuMessage] = useState('')
  const [tableCount, setTableCount] = useState(10)
  const [staffDraft, setStaffDraft] = useState<{ name: string; role: Role; pin: string }[]>([
    { name: '', role: 'owner', pin: '' },
    { name: '', role: 'counter', pin: '' },
    { name: '', role: 'waiter', pin: '' },
    { name: '', role: 'kitchen', pin: '' },
  ])
  const provider = useMemo(() => createExtractionProvider(), [])
  const allConfirmed = rows.length > 0 && rows.every((row) => row.confirmed && row.name.trim() && row.priceRupees > 0)

  function goStep(next: number) {
    setStep(next)
    update((draft) => {
      draft.setupStep = next
      draft.outlet = outlet
    })
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    setPhotoUrl(URL.createObjectURL(file))
    if (!provider.configured) {
      setMenuMessage('Menu photo reading is not connected yet, so nothing was read from this photo. Add items by typing or paste your menu list below. Every row still needs your confirmation.')
      return
    }
    try {
      const extracted = await provider.extract(file)
      setRows(extracted)
      setMenuMessage('Check every row. Rows marked Check are low confidence. Nothing goes live until you confirm each row.')
    } catch (error) {
      setMenuMessage(error instanceof Error ? error.message : 'Menu photo could not be read.')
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
    setMenuMessage(`${template.name} template loaded. Tick what you sell, fix prices, confirm every row you keep. Delete rows you do not sell.`)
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
          station: /chai|coffee|drink/i.test(row.category) ? 'chai' : 'kitchen',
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
    update((draft) => {
      draft.categories = categories
      draft.items = items
      draft.menuVersion += 1
      draft.outlet = outlet
    })
    goStep(2)
  }

  async function saveTablesStaffAndContinue() {
    const staff: Staff[] = []
    for (const draft of staffDraft) {
      if (!draft.name.trim() || draft.pin.length !== 4) continue
      const salt = newSalt()
      staff.push({ id: newId(), name: draft.name.trim(), role: draft.role, pinSalt: salt, pinHash: await hashPin(draft.pin, salt), active: true })
    }
    update((draft) => {
      draft.tables = Array.from({ length: Math.max(0, Math.min(100, tableCount)) }, (_, i) => ({
        id: newId(),
        name: `T${i + 1}`,
        billRequested: false,
        reserved: false,
      }))
      draft.staff = staff
      draft.outlet = outlet
    })
    goStep(3)
  }

  function finishSetup() {
    update((draft) => {
      draft.outlet = outlet
      draft.setupComplete = true
      draft.setupStep = 0
    })
    nav.go('orders')
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
      <div className="flex items-center justify-between gap-3">
        <Logo />
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-muted-brand">Setup, about 10 minutes</span>
      </div>
      <div className="mt-5 flex gap-1" aria-label="Setup progress">
        {STEPS.map((label, index) => (
          <div key={label} className={`h-2 flex-1 rounded-full ${index <= step ? 'bg-mez' : 'bg-deep/15'}`} title={label} />
        ))}
      </div>
      <h1 className="mt-4 font-display text-3xl font-extrabold text-deep">{STEPS[step]}</h1>

      {step === 0 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <div className="grid gap-3">
            <Field label="Outlet name">
              <input className={inputClass} value={outlet.name} onChange={(e) => setOutlet({ ...outlet, name: e.target.value })} placeholder="For example, Chai Wala Cafe" />
            </Field>
            <Field label="City" hint="City sets the tax preset. You can change rates later in Settings.">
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
              {TAX_PRESETS.find((p) => p.city === outlet.city)?.note} Service charge is separate from tax. If your outlet charges no tax, switch tax off in Settings.
            </p>
            <Field label="Phone number">
              <input className={inputClass} inputMode="tel" value={outlet.phone} onChange={(e) => setOutlet({ ...outlet, phone: e.target.value })} />
            </Field>
          </div>
          <PrimaryButton className="mt-4 w-full" disabled={!outlet.name.trim()} onClick={() => goStep(1)}>
            Continue to menu
          </PrimaryButton>
          <GhostButton
            className="mt-2 w-full"
            onClick={async () => {
              replaceState(await demoState())
              nav.go('orders')
            }}
          >
            Skip setup, open demo outlet for testing
          </GhostButton>
          <p className="mt-2 text-center text-xs text-muted-brand">Demo data is labelled and never mixes with a real outlet.</p>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <Field label="Menu card photo" hint={provider.configured ? 'Items and prices will be read into a list for your confirmation.' : 'Photo reading is not connected yet. Use typing, paste, or a template below.'}>
            <input className={inputClass} type="file" accept="image/*,.pdf" onChange={(e) => void onPhoto(e.target.files?.[0])} />
          </Field>
          {photoUrl ? <img src={photoUrl} alt="Your menu card" className="mt-3 max-h-56 w-full rounded-2xl object-contain" /> : null}
          {menuMessage ? <p className="mt-3 rounded-xl bg-cream p-3 text-sm font-semibold">{menuMessage}</p> : null}

          <p className="mb-2 mt-5 text-sm font-bold">Or start from a template</p>
          <div className="flex flex-wrap gap-2">
            {MENU_TEMPLATES.map((template, index) => (
              <Chip key={template.name} onClick={() => loadTemplate(index)}>{template.name}</Chip>
            ))}
          </div>

          <div className="mt-5 grid gap-2">
            <Field label="Paste menu list" hint="One item per line, name then price. For example: Zinger Burger, 450">
              <textarea className={inputClass} rows={4} value={bulkText} onChange={(e) => setBulkText(e.target.value)} />
            </Field>
            <div className="flex gap-2">
              <input className={inputClass} value={bulkCategory} onChange={(e) => setBulkCategory(e.target.value)} aria-label="Category for pasted items" />
              <GhostButton onClick={() => setRows((current) => [...current, ...parseBulkMenu(bulkText, bulkCategory || 'Menu')])}>Add list</GhostButton>
            </div>
          </div>

          {rows.length ? (
            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-display font-extrabold text-deep">Confirm every row</p>
                <GhostButton onClick={() => setRows((current) => current.map((row) => ({ ...row, confirmed: true })))}>Confirm all</GhostButton>
              </div>
              {rows.map((row) => (
                <div key={row.id} className={`grid grid-cols-[auto_1fr_92px_auto] items-center gap-2 rounded-2xl p-2 ${row.confidence < 0.8 ? 'bg-amber-brand/25' : 'bg-cream'}`}>
                  <input
                    type="checkbox"
                    className="h-6 w-6"
                    checked={row.confirmed}
                    aria-label={`Confirm ${row.name}`}
                    onChange={(e) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, confirmed: e.target.checked } : r)))}
                  />
                  <div>
                    <input
                      className="min-h-12 w-full rounded-xl border border-deep/15 bg-white px-2 font-semibold"
                      value={row.name}
                      aria-label="Item name"
                      onChange={(e) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, name: e.target.value } : r)))}
                    />
                    <p className="mt-0.5 text-xs text-muted-brand">{row.category}{row.confidence < 0.8 ? ', check this row' : ''}</p>
                  </div>
                  <input
                    className="money min-h-12 w-full rounded-xl border border-deep/15 bg-white px-2 font-bold"
                    inputMode="decimal"
                    value={row.priceRupees || ''}
                    aria-label={`Price for ${row.name}`}
                    onChange={(e) => setRows((current) => current.map((r) => (r.id === row.id ? { ...r, priceRupees: Number(e.target.value) || 0 } : r)))}
                  />
                  <button type="button" aria-label={`Remove ${row.name}`} className="min-h-12 min-w-12 rounded-full bg-white font-bold text-chili" onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}>
                    x
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex gap-2">
            <GhostButton onClick={() => goStep(0)}>Back</GhostButton>
            <PrimaryButton className="flex-1" disabled={!allConfirmed} onClick={saveMenuAndContinue}>
              {rows.length ? `Save ${rows.length} items, ${formatRs(rows.reduce((s, r) => s + rupeesToPaisa(r.priceRupees), 0))} menu value` : 'Add menu items first'}
            </PrimaryButton>
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <Field label="How many tables?">
            <input className={inputClass} inputMode="numeric" value={tableCount} onChange={(e) => setTableCount(Number(e.target.value) || 0)} />
          </Field>
          <h3 className="mb-2 mt-5 font-display text-lg font-extrabold text-deep">Staff PINs</h3>
          <p className="mb-3 text-sm text-muted-brand">Each person gets a role and a 4 digit PIN. Leave a row empty to skip it. Owner row is required.</p>
          <div className="space-y-3">
            {staffDraft.map((draft, index) => (
              <div key={index} className="grid grid-cols-[1fr_130px_92px] gap-2">
                <input className={inputClass} placeholder="Name" value={draft.name} onChange={(e) => setStaffDraft((all) => all.map((d, i) => (i === index ? { ...d, name: e.target.value } : d)))} />
                <select className={inputClass} value={draft.role} onChange={(e) => setStaffDraft((all) => all.map((d, i) => (i === index ? { ...d, role: e.target.value as Role } : d)))}>
                  {(Object.keys(ROLE_LABELS) as Role[]).map((role) => (
                    <option key={role} value={role}>{ROLE_LABELS[role]}</option>
                  ))}
                </select>
                <input className={inputClass} placeholder="PIN" inputMode="numeric" maxLength={4} type="password" value={draft.pin} onChange={(e) => setStaffDraft((all) => all.map((d, i) => (i === index ? { ...d, pin: e.target.value.replace(/\D/g, '') } : d)))} />
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-2">
            <GhostButton onClick={() => goStep(1)}>Back</GhostButton>
            <PrimaryButton
              className="flex-1"
              disabled={!staffDraft.some((d) => d.role === 'owner' && d.name.trim() && d.pin.length === 4)}
              onClick={() => void saveTablesStaffAndContinue()}
            >
              Continue
            </PrimaryButton>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <p className="mb-2 text-sm font-bold">Payment methods you accept</p>
          <div className="flex flex-wrap gap-2">
            {(['cash', 'card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((method) => (
              <Chip
                key={method}
                active={outlet.paymentMethods.includes(method)}
                onClick={() =>
                  setOutlet((current) => ({
                    ...current,
                    paymentMethods: current.paymentMethods.includes(method)
                      ? current.paymentMethods.filter((m) => m !== method)
                      : [...current.paymentMethods, method],
                  }))
                }
              >
                {method === 'jazzcash' ? 'JazzCash' : method === 'easypaisa' ? 'Easypaisa' : method === 'raast' ? 'Raast QR' : method[0].toUpperCase() + method.slice(1)}
              </Chip>
            ))}
          </div>
          <p className="mb-2 mt-5 text-sm font-bold">Printer, optional</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerMode: 'none' })}>No printer, kitchen screen</Chip>
            <Chip active={outlet.printerMode === 'browser'} onClick={() => setOutlet({ ...outlet, printerMode: 'browser' })}>Browser print</Chip>
            <Chip active={outlet.printerMode === 'bluetooth'} onClick={() => setOutlet({ ...outlet, printerMode: 'bluetooth' })}>Bluetooth thermal</Chip>
            <Chip active={outlet.printerWidthMm === 58} onClick={() => setOutlet({ ...outlet, printerWidthMm: 58 })}>58mm</Chip>
            <Chip active={outlet.printerWidthMm === 80} onClick={() => setOutlet({ ...outlet, printerWidthMm: 80 })}>80mm</Chip>
          </div>
          <p className="mt-3 text-sm text-muted-brand">You can skip the printer. The kitchen screen works without one, and print failure never blocks billing.</p>
          <div className="mt-4 flex gap-2">
            <GhostButton onClick={() => goStep(2)}>Back</GhostButton>
            <PrimaryButton className="flex-1" onClick={() => goStep(4)}>Continue to test order</PrimaryButton>
          </div>
        </section>
      ) : null}

      {step === 4 ? (
        <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
          <p className="text-base">
            Your outlet is ready. Do one guided test order now: pick a table, tap an item, send it to the kitchen, then open the bill and take a cash payment.
          </p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-brand">
            <li>Orders screen, choose T1.</li>
            <li>Tap one item, then Send to Kitchen.</li>
            <li>Kitchen screen, mark it ready.</li>
            <li>Open bill, take cash payment.</li>
            <li>Check Hisaab shows the sale.</li>
          </ol>
          <PrimaryButton className="mt-4 w-full" onClick={finishSetup}>
            Finish setup, start test order
          </PrimaryButton>
          <GhostButton className="mt-2 w-full" onClick={() => goStep(3)}>Back</GhostButton>
        </section>
      ) : null}
    </div>
  )
}
