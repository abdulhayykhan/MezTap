import { useState } from 'react'
import { useStore } from '../store/state'
import type { AuditEntry, DayClose } from '../types'
import { Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { closingVariance, daySummary, type DaySummary } from '../lib/hisaab'
import { newId, nowIso, todayKey } from '../lib/ids'
import type { Nav } from './Orders'
import { useLang } from '../lib/i18n'

const EXPENSE_CATEGORIES = ['Sabzi', 'Doodh', 'Gas', 'Wages', 'Packing', 'Miscellaneous']

type Translate = (english: string, romanUrdu: string) => string

function syncStatusText(syncMode: 'local' | 'supabase', pendingCount: number, t: Translate): string {
  if (syncMode === 'local') return t('Saved on this device.', 'Is device par save hai.')
  if (pendingCount) return t(`${pendingCount} records waiting to sync.`, `${pendingCount} records sync ke muntazir hain.`)
  return t('All synced.', 'Sab sync ho gaya.')
}

function varianceText(variance: number, t: Translate): string {
  if (variance === 0) return t('Cash tallies exactly.', 'Cash bilkul barabar hai.')
  if (variance > 0) return t(`${formatRs(variance)} extra in drawer.`, `Drawer mein ${formatRs(variance)} zyada hain.`)
  return t(`${formatRs(-variance)} short in drawer.`, `Drawer mein ${formatRs(-variance)} kam hain.`)
}

function orderTypeLabel(t: Translate, type: string): string {
  const labels: Record<string, string> = {
    'dine-in': t('Dine-in', 'Table par'),
    takeaway: t('Takeaway', 'Parcel'),
    delivery: t('Delivery', 'Delivery'),
    phone: t('Phone', 'Phone'),
  }
  return labels[type] ?? type
}

function expenseCategoryLabel(t: Translate, category: string): string {
  const labels: Record<string, string> = {
    Sabzi: t('Sabzi', 'Sabzi'),
    Doodh: t('Doodh', 'Doodh'),
    Gas: t('Gas', 'Gas'),
    Wages: t('Wages', 'Tankhwah'),
    Packing: t('Packing', 'Packing'),
    Miscellaneous: t('Miscellaneous', 'Deegar'),
  }
  return labels[category] ?? category
}

function TodayHeader({
  summary,
  online,
  syncMode,
  pendingCount,
  lastSyncAt,
  onSync,
}: Readonly<{
  summary: DaySummary
  online: boolean
  syncMode: 'local' | 'supabase'
  pendingCount: number
  lastSyncAt: string | null
  onSync: () => void
}>) {
  const { t } = useLang()
  return (
    <div className="rounded-3xl bg-deep p-5 text-cream">
      <p className="text-sm font-semibold text-cream/80">{t('Today sales', 'Aaj ki sale')}</p>
      <p className="money font-display text-4xl font-extrabold">{formatRs(summary.salesPaisa)}</p>
      <p className="mt-1 text-sm text-cream/80">
        {t(`${summary.orderCount} paid orders, average bill`, `${summary.orderCount} ada shuda Orders, ausat Bill`)} <span className="money font-bold text-cream">{formatRs(summary.averageBillPaisa)}</span>
      </p>
      <p className="mt-2 text-xs text-cream/70">
        {online ? t('Online.', 'Online hai.') : t('Offline, billing keeps working.', 'Offline hai, Billing chalti rahegi.')}{' '}
        {syncStatusText(syncMode, pendingCount, t)}
        {lastSyncAt ? t(` Last sync ${new Date(lastSyncAt).toLocaleTimeString('en-PK')}.`, ` Aakhri sync ${new Date(lastSyncAt).toLocaleTimeString('en-PK')}.`) : ''}
      </p>
      {syncMode === 'supabase' ? (
        <button type="button" className="mt-3 min-h-12 rounded-full bg-cream px-4 text-sm font-bold text-deep" onClick={onSync}>
          {t('Sync now', 'Abhi sync karo')}
        </button>
      ) : null}
    </div>
  )
}

function StatGrid({ summary }: Readonly<{ summary: DaySummary }>) {
  const { t } = useLang()
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat label={t('Expected cash', 'Cash hona chahiye')} value={formatRs(summary.expectedCashPaisa)} />
      <Stat label={t('Card and wallets', 'Card aur wallets')} value={formatRs(summary.byMethod.card + summary.byMethod.jazzcash + summary.byMethod.easypaisa + summary.byMethod.raast)} />
      <Stat label={t('Udhaar today', 'Aaj ka Udhaar')} value={formatRs(summary.udhaarPaisa)} />
      <Stat label={t('Expenses', 'Kharchay')} value={formatRs(summary.expensesPaisa)} />
      <Stat label={t('Discounts', 'Discount')} value={formatRs(summary.discountPaisa)} />
      <Stat label={t('Tax collected', 'Jama Tax')} value={formatRs(summary.taxPaisa)} />
      <Stat label={t('Void bills', 'Void Bill')} value={String(summary.voidCount)} />
      <Stat label={t('Net cash', 'Bacha hua Cash')} value={formatRs(summary.netCashPaisa)} />
    </div>
  )
}

function MoneyBreakdown({ summary }: Readonly<{ summary: DaySummary }>) {
  const { t } = useLang()
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h3 className="font-display text-lg font-extrabold text-deep">{t('Money by method', 'Tareeqay ke hisaab se paisay')}</h3>
      <ul className="mt-2 space-y-1 text-sm">
        <li className="flex justify-between"><span>{t('Cash', 'Cash')}</span><span className="money font-semibold">{formatRs(summary.byMethod.cash)}</span></li>
        <li className="flex justify-between"><span>{t('Card', 'Card')}</span><span className="money font-semibold">{formatRs(summary.byMethod.card)}</span></li>
        <li className="flex justify-between"><span>{t('JazzCash', 'JazzCash')}</span><span className="money font-semibold">{formatRs(summary.byMethod.jazzcash)}</span></li>
        <li className="flex justify-between"><span>{t('Easypaisa', 'Easypaisa')}</span><span className="money font-semibold">{formatRs(summary.byMethod.easypaisa)}</span></li>
        <li className="flex justify-between"><span>{t('Raast QR', 'Raast QR')}</span><span className="money font-semibold">{formatRs(summary.byMethod.raast)}</span></li>
        <li className="flex justify-between"><span>{t('Udhaar', 'Udhaar')}</span><span className="money font-semibold">{formatRs(summary.udhaarPaisa)}</span></li>
      </ul>
      <h4 className="mt-4 font-display font-extrabold text-deep">{t('Top items today', 'Aaj ke top items')}</h4>
      {summary.topItems.length ? (
        <ul className="mt-1 space-y-1 text-sm">
          {summary.topItems.map((item) => (
            <li key={item.name} className="flex justify-between"><span>{item.name}</span><span className="money font-semibold">{item.qty}</span></li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted-brand">{t('No paid orders yet today.', 'Aaj abhi koi ada shuda Order nahi.')}</p>
      )}
      <h4 className="mt-4 font-display font-extrabold text-deep">{t('Order types', 'Order ki qisam')}</h4>
      <ul className="mt-1 space-y-1 text-sm">
        {Object.entries(summary.byType).map(([type, amount]) => (
          <li key={type} className="flex justify-between"><span>{orderTypeLabel(t, type)}</span><span className="money font-semibold">{formatRs(amount)}</span></li>
        ))}
        {Object.keys(summary.byType).length === 0 ? <li className="text-muted-brand">{t('Nothing yet.', 'Abhi kuch nahi.')}</li> : null}
      </ul>
    </section>
  )
}

function AuditList({
  entries,
  staffName,
}: Readonly<{ entries: AuditEntry[]; staffName: (id: string) => string }>) {
  const { t } = useLang()
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h3 className="font-display text-lg font-extrabold text-deep">{t('Discounts, voids, audit', 'Discount, void, audit')}</h3>
      {entries.length ? (
        <ul className="mt-2 space-y-2 text-sm">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-xl bg-cream p-3">
              <span className="font-bold capitalize">{entry.action}</span> {t(`by ${staffName(entry.byStaffId)}`, `${staffName(entry.byStaffId)} ne`)}
              <span className="block text-muted-brand">{entry.detail}{entry.reason ? `, ${entry.reason}` : ''}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-brand">{t('No discounts, voids, or corrections today.', 'Aaj koi Discount, void ya durusti nahi.')}</p>
      )}
    </section>
  )
}

function DayActions({
  todayClose,
  onAddExpense,
  onOpenBills,
  onReopenDay,
  onCloseDay,
}: Readonly<{
  todayClose: DayClose | undefined
  onAddExpense: () => void
  onOpenBills: () => void
  onReopenDay: () => void
  onCloseDay: () => void
}>) {
  const { t } = useLang()
  return (
    <>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <GhostButton onClick={onAddExpense}>{t('Add expense', 'Kharcha likho')}</GhostButton>
        <GhostButton onClick={onOpenBills}>{t('Open bills', 'Khulay Bill')}</GhostButton>
        {todayClose ? (
          <GhostButton onClick={onReopenDay}>{t('Reopen day', 'Din dobara kholo')}</GhostButton>
        ) : (
          <PrimaryButton onClick={onCloseDay}>{t('Close day', 'Din band karo')}</PrimaryButton>
        )}
      </div>
      {todayClose ? (
        <p className="mt-3 rounded-2xl bg-mez/10 p-4 text-sm font-semibold text-mez">
          {t(
            `Day closed. Expected ${formatRs(todayClose.expectedCashPaisa)}, counted ${formatRs(todayClose.countedCashPaisa)}, difference ${formatRs(todayClose.variancePaisa)}.`,
            `Din band ho gaya. Hona chahiye tha ${formatRs(todayClose.expectedCashPaisa)}, gina gaya ${formatRs(todayClose.countedCashPaisa)}, farq ${formatRs(todayClose.variancePaisa)}.`,
          )}
        </p>
      ) : null}
    </>
  )
}

function CloseDaySheet({
  expectedCashPaisa,
  counted,
  onCountedChange,
  variance,
  onClose,
  onCloseWithPin,
}: Readonly<{
  expectedCashPaisa: number
  counted: string
  onCountedChange: (counted: string) => void
  variance: number
  onClose: () => void
  onCloseWithPin: () => void
}>) {
  const { t } = useLang()
  const varianceClass = variance === 0 ? 'text-mez' : 'text-chili'
  return (
    <Sheet title={t('Close the day', 'Din band karo')} onClose={onClose}>
      <p className="text-sm text-muted-brand">
        {t('Expected cash is', 'Kharchon ke baad Cash hona chahiye')} <span className="money font-bold text-ink">{formatRs(expectedCashPaisa)}</span>{' '}
        {t('after expenses. Count the drawer and write the counted cash.', 'Drawer gin kar gina gaya Cash likho.')}
      </p>
      <div className="mt-3">
        <Field label={t('Counted cash in Rs', 'Gina gaya Cash Rs mein')}>
          <input className={inputClass} inputMode="decimal" value={counted} onChange={(e) => onCountedChange(e.target.value)} />
        </Field>
      </div>
      {counted ? (
        <p className={`mt-3 text-base font-extrabold ${varianceClass}`}>
          {varianceText(variance, t)}
        </p>
      ) : null}
      <PrimaryButton className="mt-4 w-full" disabled={!counted} onClick={onCloseWithPin}>
        {t('Close with PIN', 'PIN se din band karo')}
      </PrimaryButton>
    </Sheet>
  )
}

function ReopenDaySheet({
  reopenReason,
  onReopenReasonChange,
  onClose,
  onReopen,
}: Readonly<{
  reopenReason: string
  onReopenReasonChange: (reason: string) => void
  onClose: () => void
  onReopen: (name: string) => void
}>) {
  const { t } = useLang()
  return (
    <Sheet title={t('Reopen the day', 'Din dobara kholo')} onClose={onClose}>
      <Field label={t('Reason', 'Wajah')}>
        <input className={inputClass} value={reopenReason} onChange={(e) => onReopenReasonChange(e.target.value)} />
      </Field>
      {reopenReason.trim() ? (
        <div className="mt-4">
          <ManagerPinSheet title={t('Reopen approval', 'Dobara kholne ki manzoori')} onClose={onClose} onOk={onReopen} />
        </div>
      ) : null}
    </Sheet>
  )
}

export default function Hisaab({ nav }: Readonly<{ nav: Nav }>) {
  const { t } = useLang()
  const { state, staff, update, audit, pendingCount, online, syncMode, syncNow } = useStore()
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [counted, setCounted] = useState('')
  const [pinForClose, setPinForClose] = useState(false)
  const [pinForReopen, setPinForReopen] = useState(false)
  const [reopenReason, setReopenReason] = useState('')

  const summary = daySummary(state)
  const todayClose = state.dayCloses.find((c) => c.date === todayKey() && !c.reopenedAt)
  const staffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? t('Staff', 'Staff')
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

  function reopenDay(name: string) {
    if (!todayClose) return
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
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 lg:pb-8">
      <TodayHeader
        summary={summary}
        online={online}
        syncMode={syncMode}
        pendingCount={pendingCount}
        lastSyncAt={state.lastSyncAt}
        onSync={() => void syncNow()}
      />
      <StatGrid summary={summary} />
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <MoneyBreakdown summary={summary} />
        <AuditList entries={auditToday} staffName={staffName} />
      </div>
      <DayActions
        todayClose={todayClose}
        onAddExpense={() => setExpenseOpen(true)}
        onOpenBills={() => nav.go('bill')}
        onReopenDay={() => setPinForReopen(true)}
        onCloseDay={() => setCloseOpen(true)}
      />
      {expenseOpen ? <ExpenseSheet onClose={() => setExpenseOpen(false)} /> : null}
      {closeOpen ? (
        <CloseDaySheet
          expectedCashPaisa={summary.expectedCashPaisa}
          counted={counted}
          onCountedChange={setCounted}
          variance={variance}
          onClose={() => setCloseOpen(false)}
          onCloseWithPin={() => setPinForClose(true)}
        />
      ) : null}
      {pinForClose ? <ManagerPinSheet title={t('Day closing PIN', 'Din band karne ka PIN')} onClose={() => setPinForClose(false)} onOk={closeDay} /> : null}
      {pinForReopen && todayClose ? (
        <ReopenDaySheet
          reopenReason={reopenReason}
          onReopenReasonChange={setReopenReason}
          onClose={() => setPinForReopen(false)}
          onReopen={reopenDay}
        />
      ) : null}
    </div>
  )
}

function Stat({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-brand">{label}</p>
      <p className="money mt-1 font-display text-xl font-extrabold text-deep">{value}</p>
    </div>
  )
}

function ExpenseSheet({ onClose }: Readonly<{ onClose: () => void }>) {
  const { t } = useLang()
  const { staff, update } = useStore()
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  return (
    <Sheet title={t('Add expense', 'Kharcha likho')} onClose={onClose}>
      <div className="grid gap-3">
        <Field label={t('Category', 'Qisam')}>
          <select className={inputClass} value={category} onChange={(e) => setCategory(e.target.value)}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{expenseCategoryLabel(t, c)}</option>
            ))}
          </select>
        </Field>
        <Field label={t('Amount in Rs', 'Raqam Rs mein')}>
          <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label={t('Note', 'Note')}>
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
        {t('Save expense', 'Kharcha save karo')}
      </PrimaryButton>
    </Sheet>
  )
}
