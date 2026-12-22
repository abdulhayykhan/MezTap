import { useMemo, useState } from 'react'
import { useStore } from '../store/state'
import type { Order, Outlet, Payment, PaymentMethod } from '../types'
import { Chip, EmptyState, Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { balancePaisa, calculateBill, discountNeedsManagerPin, lineTotalPaisa, orderLabel, paidPaisa, splitEqually, subtotalPaisa } from '../lib/billing'
import { blendedTaxBps } from '../lib/tax'
import { newId, nowIso } from '../lib/ids'
import { browserPrint, printViaBluetooth, whatsappReceiptLink } from '../services/printing'
import type { Nav } from './Orders'
import { useLang } from '../lib/i18n'
import { DAY_CLOSED_MESSAGE, isDayClosed, splitGroupRemainingPaisa } from '../lib/orders'

type Translate = (english: string, romanUrdu: string) => string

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

type BillTotals = ReturnType<typeof calculateBill>
type StoreState = ReturnType<typeof useStore>['state']

export function receiptLines(state: StoreState, order: Order, totals: BillTotals, taxBps?: number): string[] {
  const tableName = state.tables.find((t) => t.id === order.tableId)?.name
  const shown = order.billedTotals ?? { ...totals, taxBps: taxBps ?? 0, serviceChargeBps: state.outlet.serviceChargeBps }
  const billedDate = order.billedAt ? new Date(order.billedAt) : new Date()
  const lines = [
    state.outlet.name || 'MezTap',
    state.outlet.city,
    `Bill ${order.number}  ${orderLabel(order, tableName)}`,
    billedDate.toLocaleString('en-PK'),
  ]
  if (order.customerName) lines.push(`Customer: ${order.customerName}`)
  if (order.customerPhone) lines.push(`Phone: ${order.customerPhone}`)
  lines.push('--------------------------------')
  for (const line of order.lines) {
    if (line.kitchenStatus === 'cancelled') continue
    const variant = line.variantName ? ` (${line.variantName})` : ''
    lines.push(`${line.qty} x ${line.name}${variant}  ${formatRs(lineTotalPaisa(line))}`)
    for (const modifier of line.modifiers) {
      lines.push(modifier.priceDeltaPaisa ? `   + ${modifier.name}  ${formatRs(modifier.priceDeltaPaisa * line.qty)}` : `   + ${modifier.name}`)
    }
    if (line.note) lines.push(`   Note: ${line.note}`)
  }
  lines.push('--------------------------------', `Subtotal  ${formatRs(shown.subtotalPaisa)}`)
  if (shown.discountPaisa) lines.push(`Discount  -${formatRs(shown.discountPaisa)}`)
  if (shown.serviceChargePaisa) lines.push(`Service charge  ${formatRs(shown.serviceChargePaisa)}`)
  if (shown.taxPaisa || shown.taxBps) lines.push(`Tax (${shown.taxBps / 100} percent)  ${formatRs(shown.taxPaisa)}`)
  lines.push(`Total  ${formatRs(shown.totalPaisa)}`)
  const payments = state.payments.filter((pay) => pay.orderId === order.id)
  const paid = payments.reduce((sum, pay) => sum + pay.amountPaisa, 0)
  for (const pay of payments) lines.push(`Paid by ${pay.method}  ${formatRs(pay.amountPaisa)}`)
  if (payments.length) lines.push(`Paid  ${formatRs(paid)}`, `Balance  ${formatRs(Math.max(0, shown.totalPaisa - paid))}`)
  lines.push('--------------------------------', 'Thank you', 'Bill by MezTap')
  return lines
}

function plannedTaxBps(outlet: Outlet, plannedParts: { method: PaymentMethod; amountPaisa: number }[]): number {
  if (plannedParts.length) return blendedTaxBps(outlet, plannedParts)
  if (outlet.taxEnabled) return outlet.taxCashBps
  return 0
}

function changePaisa(tendered: string, amount: string, balance: number): number {
  if (!tendered) return 0
  const duePaisa = amount ? rupeesToPaisa(Number(amount) || 0) : balance
  return rupeesToPaisa(Number(tendered) || 0) - duePaisa
}

function paymentButtonLabel(amount: string, balance: number, method: PaymentMethod, t: Translate): string {
  if (balance <= 0) return t('Close bill, nothing to pay', 'Bill band karo, kuch dena nahi')
  const duePaisa = amount ? rupeesToPaisa(Number(amount) || 0) : balance
  if (method === 'udhaar') return t(`Record udhaar, ${formatRs(duePaisa)}`, `Udhaar likho, ${formatRs(duePaisa)}`)
  return t(`Take payment, ${formatRs(duePaisa)}`, `Payment lo, ${formatRs(duePaisa)}`)
}

function OpenBills({ nav, openOrders, tables }: Readonly<{ nav: Nav; openOrders: Order[]; tables: StoreState['tables'] }>) {
  const { t } = useLang()
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4 lg:pb-8">
      <h2 className="mb-3 font-display text-2xl font-extrabold text-deep">{t('Open bills', 'Khulay Bill')}</h2>
      {openOrders.length === 0 ? (
        <EmptyState title={t('No open bills', 'Koi khula Bill nahi')} text={t('Take an order first, then open its bill here.', 'Pehle Order lo, phir us ka Bill yahan kholo.')} action={<GhostButton onClick={() => nav.go('orders')}>{t('Go to Orders', 'Orders par jao')}</GhostButton>} />
      ) : (
        <div className="space-y-2">
          {openOrders.map((o) => (
            <button key={o.id} type="button" className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-4 font-semibold shadow-sm" onClick={() => nav.go('bill', o.id)}>
              <span>{t(`Order ${o.number}, ${orderLabel(o, tables.find((tb) => tb.id === o.tableId)?.name)}`, `Order ${o.number}, ${orderLabel(o, tables.find((tb) => tb.id === o.tableId)?.name)}`)}</span>
              <span className="money">{formatRs(o.lines.reduce((s, l) => s + lineTotalPaisa(l), 0))}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function TotalsBlock({
  totals,
  taxBps,
  taxEnabled,
  paid,
  balance,
}: Readonly<{ totals: BillTotals; taxBps: number; taxEnabled: boolean; paid: number; balance: number }>) {
  const { t } = useLang()
  const taxPercent = (taxBps / 100).toFixed(taxBps % 100 ? 1 : 0)
  return (
    <div className="mt-4 space-y-1 border-t border-deep/10 pt-3">
      <p className="flex justify-between"><span>{t('Subtotal', 'Subtotal')}</span><span className="money font-semibold">{formatRs(totals.subtotalPaisa)}</span></p>
      {totals.discountPaisa ? <p className="flex justify-between"><span>{t('Discount', 'Discount')}</span><span className="money font-semibold">-{formatRs(totals.discountPaisa)}</span></p> : null}
      {totals.serviceChargePaisa ? <p className="flex justify-between"><span>{t('Service charge', 'Service charge')}</span><span className="money font-semibold">{formatRs(totals.serviceChargePaisa)}</span></p> : null}
      {taxEnabled ? (
        <p className="flex justify-between"><span>{t(`Tax (${taxPercent} percent)`, `Tax (${taxPercent} feesad)`)}</span><span className="money font-semibold">{formatRs(totals.taxPaisa)}</span></p>
      ) : (
        <p className="text-sm text-muted-brand">{t('No tax charged by this outlet.', 'Is outlet par Tax nahi lagta.')}</p>
      )}
      <p className="flex justify-between text-xl font-extrabold text-deep"><span>{t('Total', 'Kul raqam')}</span><span className="money">{formatRs(totals.totalPaisa)}</span></p>
      <p className="flex justify-between"><span>{t('Paid', 'Ada shuda')}</span><span className="money font-semibold">{formatRs(paid)}</span></p>
      <p className="flex justify-between text-lg font-extrabold"><span>{t('Balance', 'Baaki')}</span><span className="money">{formatRs(Math.max(0, balance))}</span></p>
    </div>
  )
}

function PaymentsList({ payments }: Readonly<{ payments: Payment[] }>) {
  const { t } = useLang()
  if (!payments.length) return null
  return (
    <ul className="mt-3 space-y-1 text-sm text-muted-brand">
      {payments.map((p) => (
        <li key={p.id} className="flex justify-between">
          <span>{methodLabel(t, p.method)}{p.customerName ? `, ${p.customerName}` : ''}</span>
          <span className="money">{formatRs(p.amountPaisa)}</span>
        </li>
      ))}
    </ul>
  )
}

function BillSummary({
  order,
  tableName,
  totals,
  taxBps,
  taxEnabled,
  paid,
  balance,
  orderPayments,
  whatsappHref,
  onPrint,
  onSplitByItem,
  onVoid,
  readOnly,
}: Readonly<{
  order: Order
  tableName?: string
  totals: BillTotals
  taxBps: number
  taxEnabled: boolean
  paid: number
  balance: number
  orderPayments: Payment[]
  whatsappHref: string | null
  readOnly: boolean
  onPrint: () => void
  onSplitByItem: () => void
  onVoid: () => void
}>) {
  const { t } = useLang()
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h2 className="font-display text-2xl font-extrabold text-deep">
        {t(`Bill ${order.number}, ${orderLabel(order, tableName)}`, `Bill ${order.number}, ${orderLabel(order, tableName)}`)}
      </h2>
      <ul className="mt-4 space-y-2">
        {order.lines.filter((line) => line.kitchenStatus !== 'cancelled').map((line) => (
          <li key={line.id} className="flex justify-between gap-2 text-base">
            <span>
              {line.qty} x {line.name}{line.variantName ? `, ${line.variantName}` : ''}
              {line.modifiers.length ? <span className="block text-xs text-muted-brand">{line.modifiers.map((m) => m.name).join(', ')}</span> : null}
            </span>
            <span className="money font-semibold">{formatRs(lineTotalPaisa(line))}</span>
          </li>
        ))}
      </ul>
      <TotalsBlock totals={totals} taxBps={taxBps} taxEnabled={taxEnabled} paid={paid} balance={balance} />
      <PaymentsList payments={orderPayments} />
      {order.status === 'paid' ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-bold text-mez">{t('This bill is paid and closed.', 'Yeh Bill ada ho chuka hai aur band hai.')}</p> : null}
      {order.status === 'void' ? <p className="mt-3 rounded-xl bg-chili/10 p-3 text-sm font-bold text-chili">{t('This bill is void.', 'Yeh Bill void hai.')} {order.voidReason}</p> : null}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <GhostButton onClick={onPrint}>{t('Print receipt', 'Receipt print karo')}</GhostButton>
        {whatsappHref ? (
          <a
            className="flex min-h-12 items-center justify-center rounded-2xl border border-deep/15 bg-white px-4 text-sm font-semibold"
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
          >
            {t('WhatsApp receipt', 'WhatsApp par receipt bhejo')}
          </a>
        ) : (
          <p className="flex min-h-12 items-center rounded-2xl bg-cream px-4 text-xs font-semibold text-muted-brand">
            {t('WhatsApp receipt needs the customer phone number on the order.', 'WhatsApp receipt ke liye Order par customer ka Phone number chahiye.')}
          </p>
        )}
        {!readOnly ? <GhostButton onClick={onSplitByItem}>{t('Split by item', 'Item ke hisaab se alag karo')}</GhostButton> : null}
        {!readOnly ? <GhostButton onClick={onVoid}>{t('Void bill', 'Bill void karo')}</GhostButton> : null}
      </div>
    </section>
  )
}

function SplitEquallyControls({
  people,
  onPeopleChange,
  shares,
}: Readonly<{ people: number; onPeopleChange: (people: number) => void; shares: number[] }>) {
  const { t } = useLang()
  return (
    <div className="mt-6 border-t border-deep/10 pt-4">
      <h4 className="font-display text-lg font-extrabold text-deep">{t('Split equally', 'Barabar taqseem karo')}</h4>
      <div className="mt-2 flex items-center gap-3">
        <button type="button" aria-label={t('Fewer people', 'Kam log')} className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => onPeopleChange(Math.max(2, people - 1))}>-</button>
        <span className="money font-bold">{t(`${people} people`, `${people} log`)}</span>
        <button type="button" aria-label={t('More people', 'Zyada log')} className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => onPeopleChange(Math.min(20, people + 1))}>+</button>
      </div>
      <p className="money mt-2 text-sm text-muted-brand">{t(`Each pays ${shares.map((s) => formatRs(s)).join(', ')}`, `Har ek dega ${shares.map((s) => formatRs(s)).join(', ')}`)}</p>
    </div>
  )
}

function PaymentPanel({
  outletMethods,
  method,
  onMethodChange,
  amount,
  onAmountChange,
  tendered,
  onTenderedChange,
  customerName,
  onCustomerNameChange,
  balance,
  change,
  message,
  onAddPayment,
  people,
  onPeopleChange,
  shares,
  locked,
}: Readonly<{
  outletMethods: PaymentMethod[]
  method: PaymentMethod
  onMethodChange: (method: PaymentMethod) => void
  amount: string
  onAmountChange: (amount: string) => void
  tendered: string
  onTenderedChange: (tendered: string) => void
  customerName: string
  onCustomerNameChange: (customerName: string) => void
  balance: number
  change: number
  message: string
  onAddPayment: () => void
  people: number
  onPeopleChange: (people: number) => void
  shares: number[]
  locked: boolean
}>) {
  const { t } = useLang()
  const methods = ([...outletMethods, 'udhaar'] as PaymentMethod[]).filter((m, i, arr) => arr.indexOf(m) === i)
  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <h3 className="font-display text-xl font-extrabold text-deep">{t('Payment', 'Payment')}</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        {methods.map((m) => (
          <Chip key={m} active={method === m} onClick={() => onMethodChange(m)}>{methodLabel(t, m)}</Chip>
        ))}
      </div>
      <div className="mt-4 grid gap-3">
        <Field label={t('Amount in Rs', 'Raqam Rs mein')} hint={t('Leave empty to pay the full balance. Write less for part payment.', 'Khali chhoro to pura Baaki ada ho jayega. Kam likho to kuch hissa ada hoga.')}>
          <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => onAmountChange(e.target.value)} placeholder={String(Math.max(0, balance / 100))} />
        </Field>
        {method === 'cash' ? (
          <Field label={t('Cash given in Rs', 'Diye gaye Cash Rs mein')}>
            <input className={inputClass} inputMode="decimal" value={tendered} onChange={(e) => onTenderedChange(e.target.value)} />
          </Field>
        ) : null}
        {method === 'udhaar' ? (
          <Field label={t('Customer name for khata', 'Khata ke liye customer ka naam')}>
            <input className={inputClass} value={customerName} onChange={(e) => onCustomerNameChange(e.target.value)} />
          </Field>
        ) : null}
        {tendered && change >= 0 ? <p className="text-base font-bold text-mez">{t('Change back:', 'Baaki paisay wapas karo:')} <span className="money">{formatRs(change)}</span></p> : null}
      </div>
      <PrimaryButton className="mt-4 w-full" disabled={locked} onClick={onAddPayment}>
        {paymentButtonLabel(amount, balance, method, t)}
      </PrimaryButton>
      {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
      {balance > 0 ? <SplitEquallyControls people={people} onPeopleChange={onPeopleChange} shares={shares} /> : null}
    </section>
  )
}

function SplitByItemSheet({
  order,
  selectedLineIds,
  onToggleLine,
  onClose,
  onConfirm,
}: Readonly<{
  order: Order
  selectedLineIds: string[]
  onToggleLine: (lineId: string, checked: boolean) => void
  onClose: () => void
  onConfirm: () => void
}>) {
  const { t } = useLang()
  return (
    <Sheet title={t('Split by item', 'Item ke hisaab se alag karo')} onClose={onClose}>
      <p className="mb-3 text-sm text-muted-brand">{t('Tick the items for the separate bill.', 'Alag Bill ke liye items par nishan lagao.')}</p>
      <div className="space-y-2">
        {order.lines.filter((line) => line.kitchenStatus !== 'cancelled').map((line) => (
          <label key={line.id} className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-3 font-semibold">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={selectedLineIds.includes(line.id)}
              onChange={(e) => onToggleLine(line.id, e.target.checked)}
            />
            <span className="flex-1">{line.qty} x {line.name}</span>
            <span className="money">{formatRs(lineTotalPaisa(line))}</span>
          </label>
        ))}
      </div>
      <PrimaryButton className="mt-4 w-full" disabled={selectedLineIds.length === 0} onClick={onConfirm}>
        {t('Make separate bill', 'Alag Bill banao')}
      </PrimaryButton>
    </Sheet>
  )
}

function VoidSheet({
  voidReason,
  onVoidReasonChange,
  onClose,
  onVoid,
}: Readonly<{
  voidReason: string
  onVoidReasonChange: (reason: string) => void
  onClose: () => void
  onVoid: (name: string) => void
}>) {
  const { t } = useLang()
  return (
    <Sheet title={t('Void this bill', 'Yeh Bill void karo')} onClose={onClose}>
      <Field label={t('Reason', 'Wajah')} hint={t('The void and reason stay in the owner audit list.', 'Void aur wajah owner ki audit list mein rahegi.')}>
        <input className={inputClass} value={voidReason} onChange={(e) => onVoidReasonChange(e.target.value)} placeholder={t('For example, wrong table', 'Masalan, ghalat Table')} />
      </Field>
      {voidReason.trim() ? (
        <div className="mt-4">
          <ManagerPinSheet title={t('Void approval', 'Void ki manzoori')} onClose={onClose} onOk={onVoid} />
        </div>
      ) : null}
    </Sheet>
  )
}

export default function Bill({ nav, orderId }: Readonly<{ nav: Nav; orderId?: string }>) {
  const { t } = useLang()
  const { state, staff, update } = useStore()
  const [method, setMethod] = useState<PaymentMethod>(state.outlet.paymentMethods[0] ?? 'cash')
  const [discountPinOpen, setDiscountPinOpen] = useState(false)
  const [discountApproved, setDiscountApproved] = useState(false)
  const [amount, setAmount] = useState('')
  const [tendered, setTendered] = useState('')
  const [customerName, setCustomerName] = useState('')
  const [people, setPeople] = useState(2)
  const [voidOpen, setVoidOpen] = useState(false)
  const [voidReason, setVoidReason] = useState('')
  const [splitItemsOpen, setSplitItemsOpen] = useState(false)
  const [selectedLineIds, setSelectedLineIds] = useState<string[]>([])
  const [message, setMessage] = useState('')
  const [showReceipt, setShowReceipt] = useState(false)

  const order = state.orders.find((o) => o.id === orderId)
  const orderPayments = useMemo(() => (order ? state.payments.filter((p) => p.orderId === order.id) : []), [state.payments, order])

  if (staff && staff.role !== 'owner' && staff.role !== 'manager' && staff.role !== 'counter') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6">
        <EmptyState
          title={t('Counter makes the bill', 'Bill counter banata hai')}
          text={t('Waiter and kitchen cannot take payment, void, or discount. Request the bill from Tables and counter will make it.', 'Waiter aur Kitchen payment, void ya Discount nahi kar sakte. Table se Bill mango, counter Bill banayega.')}
          action={<GhostButton onClick={() => nav.go('tables')}>{t('Go to Tables', 'Table par jao')}</GhostButton>}
        />
      </div>
    )
  }

  if (!order) {
    const open = state.orders.filter((o) => o.status === 'open' || o.status === 'held' || o.status === 'billed')
    return <OpenBills nav={nav} openOrders={open} tables={state.tables} />
  }

  const readOnly = order.status === 'paid' || order.status === 'void'
  const dayClosed = isDayClosed(state)
  const dayClosedMessage = t(DAY_CLOSED_MESSAGE.english, DAY_CLOSED_MESSAGE.romanUrdu)
  const paid = paidPaisa(state.payments, order.id)
  const amountNumber = amount.trim() === '' ? null : Number(amount)
  const amountValid = amountNumber === null || (Number.isFinite(amountNumber) && amountNumber > 0)
  const plannedAmount = amountNumber === null ? null : rupeesToPaisa(Math.max(0, amountNumber))
  let taxBps = order.billedTotals?.taxBps ?? plannedTaxBps(state.outlet, orderPayments.map((pay) => ({ method: pay.method, amountPaisa: pay.amountPaisa })))
  let totals = order.billedTotals
    ? {
        subtotalPaisa: order.billedTotals.subtotalPaisa,
        discountPaisa: order.billedTotals.discountPaisa,
        serviceChargePaisa: order.billedTotals.serviceChargePaisa,
        taxPaisa: order.billedTotals.taxPaisa,
        totalPaisa: order.billedTotals.totalPaisa,
      }
    : calculateBill({
        lines: order.lines,
        discount: order.discount,
        serviceChargeBps: state.outlet.serviceChargeBps,
        serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
        taxBps,
      })
  if (!order.billedTotals) {
    for (let i = 0; i < 4; i += 1) {
      const remaining = Math.max(0, totals.totalPaisa - paid)
      const currentPart = plannedAmount === null ? remaining : Math.min(plannedAmount, remaining)
      const parts = [
        ...orderPayments.map((pay) => ({ method: pay.method, amountPaisa: pay.amountPaisa })),
        ...(currentPart > 0 ? [{ method, amountPaisa: currentPart }] : []),
      ]
      const nextTaxBps = plannedTaxBps(state.outlet, parts)
      const nextTotals = calculateBill({
        lines: order.lines,
        discount: order.discount,
        serviceChargeBps: state.outlet.serviceChargeBps,
        serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
        taxBps: nextTaxBps,
      })
      taxBps = nextTaxBps
      if (nextTotals.totalPaisa === totals.totalPaisa) {
        totals = nextTotals
        break
      }
      totals = nextTotals
    }
  }
  const balance = balancePaisa(totals.totalPaisa, state.payments, order.id)
  const change = changePaisa(tendered, amount, balance)
  const shares = splitEqually(balance > 0 ? balance : totals.totalPaisa, people)
  const discountNeedsPin =
    !readOnly &&
    !discountApproved &&
    discountNeedsManagerPin(order.discount, subtotalPaisa(order.lines), state.outlet.discountLimitBps) &&
    !(order.discount?.reason ?? '').startsWith('Manager approved')

  function snapshot() {
    return {
      subtotalPaisa: totals.subtotalPaisa,
      discountPaisa: totals.discountPaisa,
      serviceChargePaisa: totals.serviceChargePaisa,
      taxPaisa: totals.taxPaisa,
      totalPaisa: totals.totalPaisa,
      taxBps,
      serviceChargeBps: state.outlet.serviceChargeBps,
    }
  }

  function closeZeroBill() {
    if (dayClosed) { setMessage(dayClosedMessage); return }
    if (!order || readOnly) return
    const snap = snapshot()
    update(
      (draft) => {
        const target = draft.orders.find((o) => o.id === order.id)
        if (!target) return
        target.billedTotals = target.billedTotals ?? snap
        target.billedAt = target.billedAt ?? nowIso()
        target.status = 'paid'
        const table = draft.tables.find((tb) => tb.id === target.tableId)
        if (table) {
          table.billRequested = false
          table.reserved = false
        }
      },
      { entity: 'orders', entityId: order.id, op: 'upsert', payload: { id: order.id, status: 'paid', billedTotals: snap } },
    )
    setMessage(t('Bill closed. Nothing was due.', 'Bill band ho gaya. Kuch dena nahi tha.'))
  }

  function addPayment() {
    if (dayClosed) { setMessage(dayClosedMessage); return }
    if (!order || readOnly) return
    if (discountNeedsPin) {
      setMessage(t('This discount is now above the counter limit. A manager PIN is needed before payment.', 'Yeh Discount ab counter ki limit se zyada hai. Payment se pehle manager ka PIN chahiye.'))
      setDiscountPinOpen(true)
      return
    }
    if (balance <= 0) {
      closeZeroBill()
      return
    }
    if (!amountValid) {
      setMessage(t('Write a correct amount in Rs, or leave it empty for the full balance.', 'Sahi raqam Rs mein likho, ya pura Baaki lene ke liye khaali chhod do.'))
      return
    }
    const requested = plannedAmount === null ? balance : plannedAmount
    const amountPaisa = Math.min(requested, balance)
    const capped = requested > balance
    if (amountPaisa <= 0) {
      setMessage(t('Write a correct amount in Rs, or leave it empty for the full balance.', 'Sahi raqam Rs mein likho, ya pura Baaki lene ke liye khaali chhod do.'))
      return
    }
    if (method === 'cash' && tendered.trim() !== '') {
      const tenderedNumber = Number(tendered)
      if (!Number.isFinite(tenderedNumber) || tenderedNumber < 0) {
        setMessage(t('Write the cash given correctly in Rs.', 'Diya gaya Cash sahi Rs mein likho.'))
        return
      }
      if (rupeesToPaisa(tenderedNumber) < amountPaisa) {
        setMessage(t('Cash given is less than the bill amount. Ask for the full cash first.', 'Diya gaya Cash Bill ki raqam se kam hai. Pehle pura Cash mango.'))
        return
      }
    }
    if (method === 'udhaar' && !customerName.trim() && !order.customerName) {
      setMessage(t('Write the customer name for udhaar, so the khata is clear.', 'Udhaar ke liye customer ka naam likho, taake khata saaf rahe.'))
      return
    }
    const payment: Payment = {
      id: newId(),
      orderId: order.id,
      method,
      amountPaisa,
      tenderedPaisa: tendered.trim() !== '' ? rupeesToPaisa(Number(tendered) || 0) : amountPaisa,
      customerName: customerName.trim() || order.customerName,
      kind: 'payment',
      linkedPaymentId: null,
      createdAt: nowIso(),
      createdBy: staff?.id ?? 'system',
    }
    const newPaid = paid + amountPaisa
    const snap = snapshot()
    update(
      (draft) => {
        draft.payments = [payment, ...draft.payments]
        const target = draft.orders.find((o) => o.id === order.id)
        if (target) {
          target.billedTotals = target.billedTotals ?? snap
          target.billedAt = target.billedAt ?? nowIso()
          if (newPaid >= totals.totalPaisa) {
            target.status = 'paid'
            const table = draft.tables.find((tb) => tb.id === target.tableId)
            if (table) {
              table.billRequested = false
              table.reserved = false
            }
          } else {
            target.status = 'billed'
          }
        }
      },
      { entity: 'payments', entityId: payment.id, op: 'append', payload: payment },
    )
    setAmount('')
    setTendered('')
    const capNote = capped ? t(' Amount was capped at the balance.', ' Raqam Baaki tak mehdood kar di gayi.') : ''
    const splitRemaining = newPaid >= totals.totalPaisa ? splitGroupRemainingPaisa(state, order) : 0
    if (newPaid >= totals.totalPaisa && splitRemaining > 0) {
      setMessage(
        t(
          `This bill is settled. ${formatRs(splitRemaining)} is still unpaid on the other split bill, so the table is still occupied.`,
          `Yeh Bill ada ho gaya. Doosray alag Bill par ${formatRs(splitRemaining)} abhi baaki hai, is liye Table abhi bhara hua hai.`,
        ) + capNote,
      )
    } else if (newPaid >= totals.totalPaisa) {
      setMessage(t('Bill paid. Table is free.', 'Bill ho gaya. Table khaali hai.') + capNote)
    } else {
      setMessage(t('Part payment saved. Balance is still open.', 'Kuch payment save ho gayi. Baaki abhi khula hai.') + capNote)
    }
  }

  async function printReceipt() {
    if (!order) return
    if (state.outlet.printerMode === 'none') {
      setMessage(t('No printer is set for this outlet. Choose a printer in Settings, or send the WhatsApp receipt.', 'Is outlet ke liye koi printer set nahi hai. Settings mein printer chuno, ya WhatsApp receipt bhejo.'))
      return
    }
    const lines = receiptLines(state, order, totals, taxBps)
    if (state.outlet.printerMode === 'bluetooth') {
      try {
        await printViaBluetooth(lines, state.outlet.printerWidthMm)
        setMessage(t('Receipt printed.', 'Receipt print ho gaya.'))
        return
      } catch (error) {
        setMessage(error instanceof Error ? error.message : t('Bluetooth print failed. The bill is saved, use Print instead.', 'Bluetooth print nahi hua. Bill save hai, Print istemal karo.'))
      }
    }
    setShowReceipt(true)
    setTimeout(browserPrint, 50)
  }

  function splitBlockReason(): string | null {
    if (dayClosed) return dayClosedMessage
    if (!order || readOnly) return t('This bill is closed, it cannot be split.', 'Yeh Bill band hai, alag nahi ho sakta.')
    if (orderPayments.length > 0) return t('Part payment is already taken, so this bill cannot be split by item now.', 'Kuch payment pehle hi li ja chuki hai, is liye ab yeh Bill item ke hisaab se alag nahi ho sakta.')
    if (order.discount) return t('Remove the discount first, then split by item. Discount does not split cleanly.', 'Pehle Discount hatao, phir item ke hisaab se alag karo. Discount saaf tor par taqseem nahi hota.')
    if (order.billedTotals) return t('This bill total is already locked, it cannot be split now.', 'Is Bill ka total pehle hi band ho chuka hai, ab alag nahi ho sakta.')
    return null
  }

  function openSplit() {
    const blocked = splitBlockReason()
    if (blocked) {
      setMessage(blocked)
      return
    }
    setSelectedLineIds([])
    setSplitItemsOpen(true)
  }

  function splitByItems() {
    if (!order || selectedLineIds.length === 0) return
    const activeLines = order.lines.filter((l) => l.kitchenStatus !== 'cancelled')
    if (selectedLineIds.length >= activeLines.length) {
      setMessage(t('Leave at least one item on the first bill. All items cannot move to the separate bill.', 'Pehle Bill par kam az kam aik item chhodo. Saaray item alag Bill par nahi ja sakte.'))
      return
    }
    const splitOrder: Order = {
      ...structuredClone(order),
      id: newId(),
      number: state.nextOrderNumber,
      lines: order.lines.filter((l) => selectedLineIds.includes(l.id) && l.kitchenStatus !== 'cancelled'),
      status: 'billed',
      discount: null,
      billedAt: null,
      billedTotals: null,
      voidedAt: null,
      voidReason: '',
      splitGroupId: order.splitGroupId ?? order.id,
      createdAt: nowIso(),
    }
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'split-bill',
      detail: `Order ${order.number} split into order ${splitOrder.number} by item`,
      reason: '',
    }
    update(
      (draft) => {
        const source = draft.orders.find((o) => o.id === order.id)
        if (!source) return
        source.lines = source.lines.filter((l) => !selectedLineIds.includes(l.id))
        source.splitGroupId = source.splitGroupId ?? source.id
        draft.orders = [splitOrder, ...draft.orders]
        draft.nextOrderNumber += 1
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'orders', entityId: splitOrder.id, op: 'append', payload: splitOrder },
    )
    setSplitItemsOpen(false)
    nav.go('bill', splitOrder.id)
  }

  function toggleLine(lineId: string, checked: boolean) {
    setSelectedLineIds((ids) => (checked ? [...ids, lineId] : ids.filter((id) => id !== lineId)))
  }

  function openVoid() {
    if (dayClosed) { setMessage(dayClosedMessage); return }
    if (!order || readOnly) return
    if (orderPayments.length > 0) {
      setMessage(t('Payment is already taken on this bill, so it cannot be voided here. Ask the owner.', 'Is Bill par payment li ja chuki hai, is liye yahan void nahi ho sakta. Malik se poochho.'))
      return
    }
    setVoidOpen(true)
  }

  function voidBill(name: string) {
    if (dayClosed) { setMessage(dayClosedMessage); return }
    if (!order || readOnly) return
    const entry = {
      id: newId(),
      at: nowIso(),
      byStaffId: staff?.id ?? 'system',
      action: 'void',
      detail: `Order ${order.number} voided, approved by ${name}`,
      reason: voidReason.trim(),
    }
    update(
      (draft) => {
        const target = draft.orders.find((o) => o.id === order.id)
        if (target) {
          target.status = 'void'
          target.voidedAt = nowIso()
          target.voidReason = voidReason.trim()
        }
        const table = draft.tables.find((tb) => tb.id === order.tableId)
        if (table) table.billRequested = false
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      },
      { entity: 'orders', entityId: order.id, op: 'upsert', payload: { id: order.id, status: 'void', voidReason: voidReason.trim() } },
    )
    setVoidOpen(false)
    nav.go('tables')
  }

  const receiptText = receiptLines(state, order, totals, taxBps).join('\n')
  const tableName = state.tables.find((t) => t.id === order.tableId)?.name
  const customerDigits = order.customerPhone.replace(/\D/g, '')
  const whatsappHref = customerDigits.length >= 10 ? whatsappReceiptLink(order.customerPhone, receiptText) : null
  const receiptClass = state.outlet.printerWidthMm === 58 ? 'print-area print-58' : 'print-area print-80'

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 pb-28 pt-4 lg:grid-cols-2 lg:pb-8">
      {dayClosed ? (
        <p className="rounded-xl bg-chili/10 p-3 text-sm font-bold text-chili lg:col-span-2" role="alert">{dayClosedMessage}</p>
      ) : null}
      <BillSummary
        order={order}
        tableName={tableName}
        totals={totals}
        taxBps={taxBps}
        taxEnabled={state.outlet.taxEnabled}
        paid={paid}
        balance={balance}
        orderPayments={orderPayments}
        whatsappHref={whatsappHref}
        onPrint={() => void printReceipt()}
        readOnly={readOnly}
        onSplitByItem={openSplit}
        onVoid={openVoid}
      />
      {!readOnly ? (
        <PaymentPanel
          outletMethods={state.outlet.paymentMethods}
          method={method}
          onMethodChange={setMethod}
          amount={amount}
          onAmountChange={setAmount}
          tendered={tendered}
          onTenderedChange={setTendered}
          customerName={customerName}
          onCustomerNameChange={setCustomerName}
          balance={balance}
          change={change}
          message={message}
          onAddPayment={addPayment}
          people={people}
          onPeopleChange={setPeople}
          shares={shares}
          locked={dayClosed}
        />
      ) : (
        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <h3 className="font-display text-xl font-extrabold text-deep">{t('Payment', 'Payment')}</h3>
          <p className="mt-2 text-sm text-muted-brand">{t('This bill is closed. Payment, split, and void are locked.', 'Yeh Bill band hai. Payment, alag karna aur void band hain.')}</p>
          {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
        </section>
      )}
      {discountNeedsPin ? (
        <div className="rounded-3xl bg-amber-brand/25 p-5 lg:col-span-2">
          <p className="font-bold">{t('Discount is above the counter limit now.', 'Discount ab counter ki limit se zyada hai.')}</p>
          <p className="mt-1 text-sm">{t('A manager PIN is needed before payment.', 'Payment se pehle manager ka PIN chahiye.')}</p>
          <GhostButton className="mt-3" onClick={() => setDiscountPinOpen(true)}>{t('Manager PIN', 'Manager ka PIN')}</GhostButton>
        </div>
      ) : null}
      {discountPinOpen ? (
        <ManagerPinSheet
          title={t('Discount approval', 'Discount ki manzoori')}
          onClose={() => setDiscountPinOpen(false)}
          onOk={() => {
            setDiscountApproved(true)
            setDiscountPinOpen(false)
            setMessage(t('Discount approved. Take payment now.', 'Discount manzoor ho gaya. Ab payment lo.'))
          }}
        />
      ) : null}
      {splitItemsOpen ? (
        <SplitByItemSheet
          order={order}
          selectedLineIds={selectedLineIds}
          onToggleLine={toggleLine}
          onClose={() => setSplitItemsOpen(false)}
          onConfirm={splitByItems}
        />
      ) : null}
      {voidOpen ? (
        <VoidSheet voidReason={voidReason} onVoidReasonChange={setVoidReason} onClose={() => setVoidOpen(false)} onVoid={voidBill} />
      ) : null}
      {showReceipt ? <pre className={receiptClass}>{receiptText}</pre> : null}
    </div>
  )
}
