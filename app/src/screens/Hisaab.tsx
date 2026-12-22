import { useState } from 'react'
import { useStore } from '../store/state'
import { Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { closingVariance, daySummary } from '../lib/hisaab'
import { newId, nowIso, todayKey } from '../lib/ids'
import type { Nav } from './Orders'

const EXPENSE_CATEGORIES = ['Sabzi', 'Doodh', 'Gas', 'Wages', 'Packing', 'Miscellaneous']

export default function Hisaab({ nav }: { nav: Nav }) {
  const { state, staff, update, audit, pendingCount, online, syncMode, syncNow } = useStore()
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [counted, setCounted] = useState('')
  const [pinForClose, setPinForClose] = useState(false)
  const [pinForReopen, setPinForReopen] = useState(false)
  const [reopenReason, setReopenReason] = useState('')

  const summary = daySummary(state)
  const todayClose = state.dayCloses.find((c) => c.date === todayKey() && !c.reopenedAt)
  const staffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? 'Staff'
  const auditToday = state.audit.filter((a) => a.at.slice(0, 10) === todayKey()).slice(0, 20)
  const countedPaisa = rupeesToPaisa(Number(counted) || 0)
  const variance = closingVariance(summary.expectedCashPaisa, countedPaisa)

  function closeDay(closedByName: string) {
    const close = {
      id: newId(),
      date: todayKey(),
      expectedCashPaisa: summary.expectedCashPaisa,
      countedCashPaisa: countedPaisa,
      variancePaisa: variance,
      closedBy: staff?.id ?? 'system',
      closedAt: nowIso(),
      reopenedBy: null,
      reopenedAt: null,
      reopenReason: '',
    }
    update(
      (draft) => {
        draft.dayCloses = [close, ...draft.dayCloses]
      },
      { entity: 'day_closes', entityId: close.id, op: 'append', payload: close },
    )
    audit('day-close', `Day closed by ${closedByName}, variance ${formatRs(variance)}`)
    setPinForClose(false)
    setCloseOpen(false)
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 lg:pb-8">
      <div className="rounded-3xl bg-deep p-5 text-cream">
        <p className="text-sm font-semibold text-cream/80">Today sales</p>
        <p className="money font-display text-4xl font-extrabold">{formatRs(summary.salesPaisa)}</p>
        <p className="mt-1 text-sm text-cream/80">
          {summary.orderCount} paid orders, average bill <span className="money font-bold text-cream">{formatRs(summary.averageBillPaisa)}</span>
        </p>
        <p className="mt-2 text-xs text-cream/70">
          {online ? 'Online.' : 'Offline, billing keeps working.'}{' '}
          {syncMode === 'local' ? 'Saved on this device.' : pendingCount ? `${pendingCount} records waiting to sync.` : 'All synced.'}
          {state.lastSyncAt ? ` Last sync ${new Date(state.lastSyncAt).toLocaleTimeString('en-PK')}.` : ''}
        </p>
        {syncMode === 'supabase' ? (
          <button type="button" className="mt-3 min-h-12 rounded-full bg-cream px-4 text-sm font-bold text-deep" onClick={() => void syncNow()}>
            Sync now
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Expected cash" value={formatRs(summary.expectedCashPaisa)} />
        <Stat label="Card and wallets" value={formatRs(summary.byMethod.card + summary.byMethod.jazzcash + summary.byMethod.easypaisa + summary.byMethod.raast)} />
        <Stat label="Udhaar today" value={formatRs(summary.udhaarPaisa)} />
        <Stat label="Expenses" value={formatRs(summary.expensesPaisa)} />
        <Stat label="Discounts" value={formatRs(summary.discountPaisa)} />
        <Stat label="Tax collected" value={formatRs(summary.taxPaisa)} />
        <Stat label="Void bills" value={String(summary.voidCount)} />
        <Stat label="Net cash" value={formatRs(summary.netCashPaisa)} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-lg font-extrabold text-deep">Money by method</h3>
          <ul className="mt-2 space-y-1 text-sm">
            <li className="flex justify-between"><span>Cash</span><span className="money font-semibold">{formatRs(summary.byMethod.cash)}</span></li>
            <li className="flex justify-between"><span>Card</span><span className="money font-semibold">{formatRs(summary.byMethod.card)}</span></li>
            <li className="flex justify-between"><span>JazzCash</span><span className="money font-semibold">{formatRs(summary.byMethod.jazzcash)}</span></li>
            <li className="flex justify-between"><span>Easypaisa</span><span className="money font-semibold">{formatRs(summary.byMethod.easypaisa)}</span></li>
            <li className="flex justify-between"><span>Raast QR</span><span className="money font-semibold">{formatRs(summary.byMethod.raast)}</span></li>
            <li className="flex justify-between"><span>Udhaar</span><span className="money font-semibold">{formatRs(summary.udhaarPaisa)}</span></li>
          </ul>
          <h4 className="mt-4 font-display font-extrabold text-deep">Top items today</h4>
          {summary.topItems.length ? (
            <ul className="mt-1 space-y-1 text-sm">
              {summary.topItems.map((item) => (
                <li key={item.name} className="flex justify-between"><span>{item.name}</span><span className="money font-semibold">{item.qty}</span></li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-brand">No paid orders yet today.</p>
          )}
          <h4 className="mt-4 font-display font-extrabold text-deep">Order types</h4>
          <ul className="mt-1 space-y-1 text-sm">
            {Object.entries(summary.byType).map(([type, amount]) => (
              <li key={type} className="flex justify-between capitalize"><span>{type}</span><span className="money font-semibold">{formatRs(amount)}</span></li>
            ))}
            {Object.keys(summary.byType).length === 0 ? <li className="text-muted-brand">Nothing yet.</li> : null}
          </ul>
        </section>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-lg font-extrabold text-deep">Discounts, voids, audit</h3>
          {auditToday.length ? (
            <ul className="mt-2 space-y-2 text-sm">
              {auditToday.map((entry) => (
                <li key={entry.id} className="rounded-xl bg-cream p-3">
                  <span className="font-bold capitalize">{entry.action}</span> by {staffName(entry.byStaffId)}
                  <span className="block text-muted-brand">{entry.detail}{entry.reason ? `, ${entry.reason}` : ''}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-brand">No discounts, voids, or corrections today.</p>
          )}
        </section>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <GhostButton onClick={() => setExpenseOpen(true)}>Add expense</GhostButton>
        <GhostButton onClick={() => nav.go('bill')}>Open bills</GhostButton>
        {todayClose ? (
          <GhostButton onClick={() => setPinForReopen(true)}>Reopen day</GhostButton>
        ) : (
          <PrimaryButton onClick={() => setCloseOpen(true)}>Close day</PrimaryButton>
        )}
      </div>
      {todayClose ? (
        <p className="mt-3 rounded-2xl bg-mez/10 p-4 text-sm font-semibold text-mez">
          Day closed. Expected {formatRs(todayClose.expectedCashPaisa)}, counted {formatRs(todayClose.countedCashPaisa)}, difference{' '}
          {formatRs(todayClose.variancePaisa)}.
        </p>
      ) : null}

      {expenseOpen ? <ExpenseSheet onClose={() => setExpenseOpen(false)} /> : null}

      {closeOpen ? (
        <Sheet title="Close the day" onClose={() => setCloseOpen(false)}>
          <p className="text-sm text-muted-brand">
            Expected cash is <span className="money font-bold text-ink">{formatRs(summary.expectedCashPaisa)}</span> after expenses.
            Count the drawer and write the counted cash.
          </p>
          <div className="mt-3">
            <Field label="Counted cash in Rs">
              <input className={inputClass} inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} />
            </Field>
          </div>
          {counted ? (
            <p className={`mt-3 text-base font-extrabold ${variance === 0 ? 'text-mez' : 'text-chili'}`}>
              {variance === 0 ? 'Cash tallies exactly.' : variance > 0 ? `${formatRs(variance)} extra in drawer.` : `${formatRs(-variance)} short in drawer.`}
            </p>
          ) : null}
          <PrimaryButton className="mt-4 w-full" disabled={!counted} onClick={() => setPinForClose(true)}>
            Close with PIN
          </PrimaryButton>
        </Sheet>
      ) : null}

      {pinForClose ? <ManagerPinSheet title="Day closing PIN" onClose={() => setPinForClose(false)} onOk={closeDay} /> : null}

      {pinForReopen && todayClose ? (
        <Sheet title="Reopen the day" onClose={() => setPinForReopen(false)}>
          <Field label="Reason">
            <input className={inputClass} value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} />
          </Field>
          {reopenReason.trim() ? (
            <div className="mt-4">
              <ManagerPinSheet
                title="Reopen approval"
                onClose={() => setPinForReopen(false)}
                onOk={(name) => {
                  update((draft) => {
                    const close = draft.dayCloses.find((c) => c.id === todayClose.id)
                    if (close) {
                      close.reopenedBy = staff?.id ?? 'system'
                      close.reopenedAt = nowIso()
                      close.reopenReason = reopenReason.trim()
                    }
                  })
                  audit('day-reopen', `Day reopened by ${name}`, reopenReason.trim())
                  setPinForReopen(false)
                }}
              />
            </div>
          ) : null}
        </Sheet>
      ) : null}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-brand">{label}</p>
      <p className="money mt-1 font-display text-xl font-extrabold text-deep">{value}</p>
    </div>
  )
}

function ExpenseSheet({ onClose }: { onClose: () => void }) {
  const { staff, update } = useStore()
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  return (
    <Sheet title="Add expense" onClose={onClose}>
      <div className="grid gap-3">
        <Field label="Category">
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount in Rs">
          <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Note">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      <PrimaryButton
        className="mt-4 w-full"
        disabled={!amount || Number(amount) <= 0}
        onClick={() => {
          const expense = {
            id: newId(),
            category,
            amountPaisa: rupeesToPaisa(Number(amount)),
            note: note.trim(),
            createdAt: nowIso(),
            createdBy: staff?.id ?? 'system',
          }
          update(
            (draft) => {
              draft.expenses = [expense, ...draft.expenses]
            },
            { entity: 'expenses', entityId: expense.id, op: 'append', payload: expense },
          )
          onClose()
        }}
      >
        Save expense
      </PrimaryButton>
    </Sheet>
  )
}
