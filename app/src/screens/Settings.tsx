import { useState } from 'react'
import { useStore } from '../store/state'
import type { PaymentMethod, Role } from '../types'
import { Chip, Field, GhostButton, PrimaryButton, ROLE_LABELS, Sheet, inputClass } from '../components/ui'
import { bpsToPercent, percentToBps } from '../lib/money'
import { TAX_PRESETS } from '../lib/tax'
import { hashPin, newSalt } from '../lib/pin'
import { newId } from '../lib/ids'
import { demoState, emptyState } from '../store/seed'
import { exportJson, exportOrdersCsv, exportPaymentsCsv } from '../services/export'
import { bluetoothSupported } from '../services/printing'
import type { Nav } from './Orders'

export default function Settings({ nav }: { nav: Nav }) {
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
    setMessage('Settings saved.')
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
      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="font-display text-2xl font-extrabold text-deep">Outlet settings</h2>
        <div className="mt-4 grid gap-3">
          <Field label="Outlet name">
            <input className={inputClass} value={outlet.name} onChange={(e) => setOutlet({ ...outlet, name: e.target.value })} />
          </Field>
          <Field label="City" hint="City sets the tax preset. Rates stay editable and must be re-verified with SRB or PRA at launch.">
            <select className={inputClass} value={outlet.city} onChange={(e) => applyPreset(e.target.value)}>
              {TAX_PRESETS.map((preset) => (
                <option key={preset.city} value={preset.city}>{preset.city}, {preset.province}</option>
              ))}
            </select>
          </Field>
          <Field label="Phone">
            <input className={inputClass} inputMode="tel" value={outlet.phone} onChange={(e) => setOutlet({ ...outlet, phone: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Chip active={outlet.taxEnabled} onClick={() => setOutlet({ ...outlet, taxEnabled: !outlet.taxEnabled })}>
              Tax {outlet.taxEnabled ? 'on' : 'off, zero tax'}
            </Chip>
            <Chip active={outlet.serviceChargeEnabled} onClick={() => setOutlet({ ...outlet, serviceChargeEnabled: !outlet.serviceChargeEnabled })}>
              Service charge {outlet.serviceChargeEnabled ? 'on' : 'off'}
            </Chip>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tax on cash, percent">
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.taxCashBps)} onChange={(e) => setOutlet({ ...outlet, taxCashBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
            <Field label="Tax on digital, percent">
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.taxDigitalBps)} onChange={(e) => setOutlet({ ...outlet, taxDigitalBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
            <Field label="Service charge, percent">
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.serviceChargeBps)} onChange={(e) => setOutlet({ ...outlet, serviceChargeBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
            <Field label="Counter discount limit, percent" hint="Above this, a manager PIN is asked.">
              <input className={inputClass} inputMode="decimal" value={bpsToPercent(outlet.discountLimitBps)} onChange={(e) => setOutlet({ ...outlet, discountLimitBps: percentToBps(Number(e.target.value) || 0) })} />
            </Field>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">Payment methods accepted</p>
            <div className="flex flex-wrap gap-2">
              {(['cash', 'card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((method) => (
                <Chip key={method} active={outlet.paymentMethods.includes(method)} onClick={() => toggleMethod(method)}>
                  {method === 'jazzcash' ? 'JazzCash' : method === 'easypaisa' ? 'Easypaisa' : method === 'raast' ? 'Raast QR' : method[0].toUpperCase() + method.slice(1)}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-bold">Printer</p>
            <div className="flex flex-wrap gap-2">
              <Chip active={outlet.printerMode === 'none'} onClick={() => setOutlet({ ...outlet, printerMode: 'none' })}>No printer</Chip>
              <Chip active={outlet.printerMode === 'browser'} onClick={() => setOutlet({ ...outlet, printerMode: 'browser' })}>Browser print</Chip>
              <Chip active={outlet.printerMode === 'bluetooth'} onClick={() => setOutlet({ ...outlet, printerMode: 'bluetooth' })}>
                Bluetooth thermal{bluetoothSupported() ? '' : ' (not in this browser)'}
              </Chip>
              <Chip active={outlet.printerWidthMm === 58} onClick={() => setOutlet({ ...outlet, printerWidthMm: 58 })}>58mm</Chip>
              <Chip active={outlet.printerWidthMm === 80} onClick={() => setOutlet({ ...outlet, printerWidthMm: 80 })}>80mm</Chip>
            </div>
            <p className="mt-2 text-xs text-muted-brand">Printing is optional. Print failure never blocks billing.</p>
          </div>
        </div>
        <PrimaryButton className="mt-4 w-full" onClick={saveOutlet}>Save settings</PrimaryButton>
        {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
      </section>

      <div className="space-y-4">
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-extrabold text-deep">Staff and PINs</h3>
            {isOwner ? <GhostButton onClick={() => setStaffSheet(true)}>Add staff</GhostButton> : null}
          </div>
          <ul className="mt-3 space-y-2">
            {state.staff.map((person) => (
              <li key={person.id} className="flex items-center gap-2 rounded-2xl bg-cream p-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{person.name}</p>
                  <p className="text-xs text-muted-brand">{ROLE_LABELS[person.role]}{person.active ? '' : ', inactive'}</p>
                </div>
                {isOwner ? (
                  <>
                    <GhostButton onClick={() => setPinSheetFor(person.id)}>Change PIN</GhostButton>
                    <GhostButton
                      onClick={() =>
                        update((draft) => {
                          const target = draft.staff.find((s) => s.id === person.id)
                          if (target) target.active = !target.active
                        })
                      }
                    >
                      {person.active ? 'Deactivate' : 'Activate'}
                    </GhostButton>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted-brand">PINs are stored only as salted hashes. Staff never need an email or password.</p>
        </section>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-xl font-extrabold text-deep">Tables</h3>
          <div className="mt-3 flex gap-2">
            <input className={inputClass} inputMode="numeric" value={tableCount} onChange={(e) => setTableCount(e.target.value)} aria-label="Number of tables" />
            <PrimaryButton
              onClick={() => {
                const count = Math.max(0, Math.min(100, Number(tableCount) || 0))
                update((draft) => {
                  const existing = draft.tables
                  draft.tables = Array.from({ length: count }, (_, i) => existing[i] ?? { id: newId(), name: `T${i + 1}`, billRequested: false, reserved: false })
                })
                setMessage(`Tables set to ${count}.`)
              }}
            >
              Set tables
            </PrimaryButton>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {state.tables.map((table) => (
              <input
                key={table.id}
                className="min-h-12 w-20 rounded-xl border border-deep/20 bg-cream px-2 text-center font-bold"
                value={table.name}
                aria-label={`Table name ${table.name}`}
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
          <h3 className="font-display text-xl font-extrabold text-deep">Your data</h3>
          <p className="mt-1 text-sm text-muted-brand">The outlet data belongs to the outlet. Export any time.</p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <GhostButton onClick={() => exportJson(state)}>Export JSON</GhostButton>
            <GhostButton onClick={() => exportOrdersCsv(state)}>Orders CSV</GhostButton>
            <GhostButton onClick={() => exportPaymentsCsv(state)}>Payments CSV</GhostButton>
          </div>
          <div className="mt-4 grid gap-2">
            <GhostButton
              onClick={async () => {
                replaceState(await demoState())
                nav.go('orders')
              }}
            >
              Open demo outlet for testing
            </GhostButton>
            {isOwner ? (
              <GhostButton
                className="text-chili"
                onClick={() => {
                  if (window.confirm('Start again from setup? Local data on this device will be cleared. Export first if you need it.')) {
                    replaceState(emptyState())
                    setStaff(null)
                    nav.go('setup')
                  }
                }}
              >
                Reset this device and run setup again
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

function AddStaffSheet({ onClose }: { onClose: () => void }) {
  const { update } = useStore()
  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('waiter')
  const [pin, setPin] = useState('')
  return (
    <Sheet title="Add staff" onClose={onClose}>
      <div className="grid gap-3">
        <Field label="Name">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
            <Chip key={r} active={role === r} onClick={() => setRole(r)}>{ROLE_LABELS[r]}</Chip>
          ))}
        </div>
        <Field label="4 digit PIN">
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
        Save staff
      </PrimaryButton>
    </Sheet>
  )
}

function ChangePinSheet({ staffId, onClose }: { staffId: string; onClose: () => void }) {
  const { state, update, audit } = useStore()
  const [pin, setPin] = useState('')
  const person = state.staff.find((s) => s.id === staffId)
  return (
    <Sheet title={`Change PIN, ${person?.name ?? ''}`} onClose={onClose}>
      <Field label="New 4 digit PIN">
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
        Save new PIN
      </PrimaryButton>
    </Sheet>
  )
}
