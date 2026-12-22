import { useState } from 'react'
import { useStore } from '../store/state'
import type { AuditEntry, DayClose, Payment, PaymentMethod } from '../types'
import { Chip, Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { closingVariance, daySummary, type DaySummary } from '../lib/hisaab'
import { newId, nowIso, todayKey, dateKey } from '../lib/ids'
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

function methodLabel(t: Translate, method: PaymentMethod): string {
  const labels: Record<PaymentMethod, string> = {
    cash: t('Cash', 'Cash'),
    card: t('Card', 'Card'),
    jazzcash: t('JazzCash', 'JazzCash'),
    easypaisa: t('Easypaisa', 'Easypaisa'),
    raast: t('Raast QR', 'Raast QR'),
    udhaar: t('Udhaar', 'Udhaar'),
  }
  return labels[method]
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
      {summary.expectedCashPaisa < 0 ? (
        <p className="col-span-2 rounded-2xl bg-amber-brand/25 p-3 text-sm font-semibold lg:col-span-4">
          {t(
            'Expected cash is negative because cash expenses today are more than cash taken today. Check the expense list and cash payments below. It does not mean the drawer must have negative cash.',
            'Cash hona chahiye negative hai kyun ke aaj ke Cash kharchay aaj liye gaye Cash se zyada hain. Neeche kharchon ki list aur Cash payments check karein. Is ka matlab yeh nahi ke drawer mein negative Cash hona chahiye.',
          )}
        </p>
      ) : null}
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
      {todayClose ? (
        <p className="mt-4 rounded-2xl bg-deep p-4 font-bold text-cream">
          {t('Day is closed and locked. Expenses and closing again are blocked until the day is reopened with a reason and PIN.', 'Din band aur lock hai. Jab tak wajah aur PIN se din dobara na khule, kharcha aur dobara band karna band hai.')}
        </p>
      ) : null}
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <GhostButton disabled={Boolean(todayClose)} onClick={onAddExpense}>{t('Add expense', 'Kharcha likho')}</GhostButton>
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
  openBillCount,
  kitchenCount,
  onClose,
  onCloseWithPin,
}: Readonly<{
  expectedCashPaisa: number
  counted: string
  onCountedChange: (counted: string) => void
  variance: number
  openBillCount: number
  kitchenCount: number
  onClose: () => void
  onCloseWithPin: () => void
}>) {
  const { t } = useLang()
  const [acknowledged, setAcknowledged] = useState(false)
  const countedNumber = counted.trim() === '' ? null : Number(counted)
  const countedValid = countedNumber !== null && Number.isFinite(countedNumber) && countedNumber >= 0
  const hasWarnings = openBillCount > 0 || kitchenCount > 0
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
      {hasWarnings ? (
        <div className="mt-3 rounded-2xl bg-amber-brand/25 p-3 text-sm font-semibold">
          <p>
            {t(
              `Warning before closing: ${openBillCount} open bills and ${kitchenCount} kitchen items are still not served. Closing locks today.`,
              `Band karne se pehle khabardar: ${openBillCount} khulay Bill aur ${kitchenCount} Kitchen item abhi diye nahi gaye. Band karne se aaj lock ho jayega.`,
            )}
          </p>
          <label className="mt-2 flex min-h-12 items-center gap-3 font-bold">
            <input type="checkbox" className="h-5 w-5" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
            {t('I checked open bills and kitchen, close anyway', 'Mene khulay Bill aur Kitchen check kar liye, phir bhi band karo')}
          </label>
        </div>
      ) : null}
      {counted.trim() !== '' && !countedValid ? (
        <p className="mt-3 text-sm font-semibold text-chili">{t('Counted cash must be zero or more, in Rs.', 'Gina gaya Cash zero ya zyada hona chahiye, Rs mein.')}</p>
      ) : null}
      {countedValid ? (
        <p className={`mt-3 text-base font-extrabold ${varianceClass}`}>
          {varianceText(variance, t)}
        </p>
      ) : null}
      <PrimaryButton className="mt-4 w-full" disabled={!countedValid || (hasWarnings && !acknowledged)} onClick={onCloseWithPin}>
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
  const { state, staff, update, pendingCount, online, syncMode, syncNow } = useStore()
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [counted, setCounted] = useState('')
  const [pinForClose, setPinForClose] = useState(false)
  const [pinForReopen, setPinForReopen] = useState(false)
  const [reopenReason, setReopenReason] = useState('')
  const [repayFor, setRepayFor] = useState<Payment | null>(null)
  const [message, setMessage] = useState('')

  const summary = daySummary(state)
  const todayClose = state.dayCloses.find((c) => c.date === todayKey() && !c.reopenedAt)
  const staffName = (id: string) => state.staff.find((s) => s.id === id)?.name ?? t('Staff', 'Staff')
  const auditToday = state.audit.filter((a) => dateKey(a.at) === todayKey()).slice(0, 20)
  const countedPaisa = rupeesToPaisa(Number(counted) || 0)
  const variance = closingVariance(summary.expectedCashPaisa, countedPaisa)

  function closeDay(closedByName: string) {
    if (todayClose) return
    const countedNumber = Number(counted)
    if (!Number.isFinite(countedNumber) || countedNumber < 0) return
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
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'day-close',
      detail: `Day closed by ${closedByName}, variance ${formatRs(variance)}`,
      reason: '',
    }
    update(
      (draft) => {
        draft.dayCloses = [close, ...draft.dayCloses]
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'day_closes', entityId: close.id, op: 'append', payload: close },
    )
    setPinForClose(false)
    setCloseOpen(false)
    setMessage(t('Day closed and locked.', 'Din band aur lock ho gaya.'))
  }

  function reopenDay(name: string) {
    if (!todayClose) return
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'day-reopen',
      detail: `Day reopened by ${name}`,
      reason: reopenReason.trim(),
    }
    update(
      (draft) => {
        const close = draft.dayCloses.find((c) => c.id === todayClose.id)
        if (close) {
          close.reopenedBy = staff?.id ?? 'system'
          close.reopenedAt = nowIso()
          close.reopenReason = reopenReason.trim()
        }
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'day_closes', entityId: todayClose.id, op: 'upsert', payload: { id: todayClose.id, reopenedAt: nowIso() } },
    )
    setPinForReopen(false)
    setMessage(t('Day reopened. Expenses and closing are open again.', 'Din dobara khul gaya. Kharcha aur band karna phir khul gaya hai.'))
  }

  if (staff && staff.role !== 'owner' && staff.role !== 'manager') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h2 className="font-display text-2xl font-extrabold text-deep">{t('Hisaab is for owner and manager', 'Hisaab Malik aur manager ke liye hai')}</h2>
          <p className="mt-2 text-sm text-muted-brand">{t('Counter, waiter, and kitchen cannot see day money or close the day.', 'Counter, waiter aur Kitchen din ke paisay nahi dekh sakte aur din band nahi kar sakte.')}</p>
          <GhostButton className="mt-4" onClick={() => nav.go('orders')}>{t('Go to Orders', 'Orders par jao')}</GhostButton>
        </section>
      </div>
    )
  }

  const todayExpenses = state.expenses.filter((e) => dateKey(e.createdAt) === todayKey())
  const udhaarRows = state.payments
    .filter((pay) => pay.method === 'udhaar' && pay.kind === 'payment')
    .map((pay) => {
      const repaid = state.payments
        .filter((other) => other.kind === 'correction' && other.linkedPaymentId === pay.id)
        .reduce((sum, other) => sum + other.amountPaisa, 0)
      return { payment: pay, outstanding: pay.amountPaisa - repaid }
    })
    .filter((row) => row.outstanding > 0)
  const openBillCount = state.orders.filter((o) => o.status === 'open' || o.status === 'held' || o.status === 'billed').length
  const kitchenCount = state.orders
    .filter((o) => o.status !== 'void')
    .reduce((sum, o) => sum + o.lines.filter((l) => l.sentAt && l.kitchenStatus !== 'served' && l.kitchenStatus !== 'cancelled').length, 0)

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
      {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
      <ExpenseList expenses={todayExpenses} />
      <UdhaarList rows={udhaarRows} locked={Boolean(todayClose)} onRepay={setRepayFor} />
      {expenseOpen && !todayClose ? <ExpenseSheet onClose={() => setExpenseOpen(false)} onSaved={() => setMessage(t('Expense saved. It is in the list below.', 'Kharcha save ho gaya. Woh neeche list mein hai.'))} /> : null}
      {repayFor && !todayClose ? (
        <RepaySheet
          payment={repayFor}
          outstanding={udhaarRows.find((row) => row.payment.id === repayFor.id)?.outstanding ?? 0}
          onClose={() => setRepayFor(null)}
          onSaved={() => {
            setRepayFor(null)
            setMessage(t('Khata repayment saved.', 'Khata ki wapsi save ho gayi.'))
          }}
        />
      ) : null}
      {closeOpen ? (
        <CloseDaySheet
          expectedCashPaisa={summary.expectedCashPaisa}
          counted={counted}
          onCountedChange={setCounted}
          variance={variance}
          openBillCount={openBillCount}
          kitchenCount={kitchenCount}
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

function ExpenseList({ expenses }: Readonly<{ expenses: ReturnType<typeof useStore>['state']['expenses'] }>) {
  const { t } = useLang()
  return (
    <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
      <h3 className="font-display text-lg font-extrabold text-deep">{t('Expenses today', 'Aaj ke kharchay')}</h3>
      {expenses.length ? (
        <ul className="mt-2 space-y-1 text-sm">
          {expenses.map((expense) => (
            <li key={expense.id} className="flex justify-between gap-2">
              <span>
                {expenseCategoryLabel(t, expense.category)}, {methodLabel(t, expense.method ?? 'cash')}
                {expense.note ? `, ${expense.note}` : ''}
              </span>
              <span className="money font-semibold">{formatRs(expense.amountPaisa)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted-brand">{t('No expenses saved today yet.', 'Aaj abhi koi kharcha save nahi hua.')}</p>
      )}
    </section>
  )
}

function UdhaarList(
  props: Readonly<{
    rows: { payment: Payment; outstanding: number }[]
    locked: boolean
    onRepay: (payment: Payment) => void
  }>,
) {
  const { t } = useLang()
  return (
    <section className="mt-4 rounded-3xl bg-white p-5 shadow-sm">
      <h3 className="font-display text-lg font-extrabold text-deep">{t('Khata, udhaar still to collect', 'Khata, lena baaki Udhaar')}</h3>
      {props.rows.length ? (
        <ul className="mt-2 space-y-2 text-sm">
          {props.rows.map(({ payment, outstanding }) => (
            <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-cream p-3">
              <span className="font-semibold">
                {payment.customerName || t('Customer', 'Customer')}, <span className="money">{formatRs(outstanding)}</span>{' '}
                <span className="text-muted-brand">({new Date(payment.createdAt).toLocaleDateString('en-PK')})</span>
              </span>
              <GhostButton disabled={props.locked} onClick={() => props.onRepay(payment)}>
                {t('Record repayment', 'Wapsi likho')}
              </GhostButton>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted-brand">{t('No udhaar is outstanding.', 'Koi Udhaar lena baaki nahi hai.')}</p>
      )}
      {props.locked && props.rows.length ? (
        <p className="mt-2 text-xs font-semibold text-muted-brand">{t('Day is closed, reopen it before recording repayment.', 'Din band hai, wapsi likhne se pehle din dobara kholo.')}</p>
      ) : null}
    </section>
  )
}

function RepaySheet(
  props: Readonly<{ payment: Payment; outstanding: number; onClose: () => void; onSaved: () => void }>,
) {
  const { t } = useLang()
  const { staff, update } = useStore()
  const [amount, setAmount] = useState(String(props.outstanding / 100))
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [error, setError] = useState('')
  return (
    <Sheet title={t('Khata repayment', 'Khata ki wapsi')} onClose={props.onClose}>
      <p className="mb-3 text-sm text-muted-brand">
        {props.payment.customerName}, {t('still to collect', 'lena baaki hai')} <span className="money font-bold text-ink">{formatRs(props.outstanding)}</span>
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        {(['cash', 'card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((m) => (
          <Chip key={m} active={method === m} onClick={() => setMethod(m)}>{methodLabel(t, m)}</Chip>
        ))}
      </div>
      <Field label={t('Repayment amount in Rs', 'Wapsi ki raqam Rs mein')}>
        <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} />
      </Field>
      {error ? <p className="mt-2 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton
        className="mt-4 w-full"
        onClick={() => {
          const amountNumber = Number(amount)
          if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
            setError(t('Write a correct repayment amount in Rs.', 'Wapsi ki sahi raqam Rs mein likho.'))
            return
          }
          const amountPaisa = rupeesToPaisa(amountNumber)
          if (amountPaisa > props.outstanding) {
            setError(t('Repayment cannot be more than the udhaar still to collect.', 'Wapsi lena baaki Udhaar se zyada nahi ho sakti.'))
            return
          }
          const repayment: Payment = {
            id: newId(),
            orderId: props.payment.orderId,
            method,
            amountPaisa,
            tenderedPaisa: amountPaisa,
            customerName: props.payment.customerName,
            kind: 'correction',
            linkedPaymentId: props.payment.id,
            createdAt: nowIso(),
            createdBy: staff?.id ?? 'system',
          }
          const entry = {
            id: newId(),
            at: nowIso(),
            byStaffId: staff?.id ?? 'system',
            action: 'khata-repayment',
            detail: `${props.payment.customerName} repaid ${formatRs(amountPaisa)} by ${method}`,
            reason: '',
          }
          update(
            (draft) => {
              draft.payments = [repayment, ...draft.payments]
              draft.audit = [entry, ...draft.audit].slice(0, 1000)
            },
            { entity: 'payments', entityId: repayment.id, op: 'append', payload: repayment },
          )
          props.onSaved()
        }}
      >
        {t('Save repayment', 'Wapsi save karo')}
      </PrimaryButton>
    </Sheet>
  )
}

function ExpenseSheet({ onClose, onSaved }: Readonly<{ onClose: () => void; onSaved: () => void }>) {
  const { t } = useLang()
  const { staff, update } = useStore()
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0])
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [error, setError] = useState('')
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
        <div>
          <p className="mb-2 text-sm font-bold">{t('Paid by', 'Kis se diya')}</p>
          <div className="flex flex-wrap gap-2">
            <Chip active={method === 'cash'} onClick={() => setMethod('cash')}>{t('Cash', 'Cash')}</Chip>
            {(['card', 'jazzcash', 'easypaisa', 'raast'] as PaymentMethod[]).map((m) => (
              <Chip key={m} active={method === m} onClick={() => setMethod(m)}>{methodLabel(t, m)}</Chip>
            ))}
          </div>
        </div>
        <Field label={t('Amount in Rs', 'Raqam Rs mein')}>
          <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} />
        </Field>
        <Field label={t('Note', 'Note')}>
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
      {error ? <p className="mt-2 text-sm font-semibold text-chili">{error}</p> : null}
      <PrimaryButton
        className="mt-4 w-full"
        onClick={() => {
          const amountNumber = Number(amount)
          if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
            setError(t('Write a correct expense amount in Rs, more than zero.', 'Kharchay ki sahi raqam Rs mein likho, zero se zyada.'))
            return
          }
          const expense = {
            id: newId(),
            category,
            amountPaisa: rupeesToPaisa(amountNumber),
            method,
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
          onSaved()
          onClose()
        }}
      >
        {t('Save expense', 'Kharcha save karo')}
      </PrimaryButton>
    </Sheet>
  )
}
