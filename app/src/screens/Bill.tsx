import { useMemo, useState } from 'react'
import { useStore } from '../store/state'
import type { Order, Outlet, Payment, PaymentMethod } from '../types'
import { Chip, EmptyState, Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { balancePaisa, calculateBill, lineTotalPaisa, orderLabel, paidPaisa, splitEqually } from '../lib/billing'
import { blendedTaxBps } from '../lib/tax'
import { newId, nowIso } from '../lib/ids'
import { browserPrint, printViaBluetooth, whatsappReceiptLink } from '../services/printing'
import type { Nav } from './Orders'
import { useLang } from '../lib/i18n'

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

export function receiptLines(state: StoreState, order: Order, totals: BillTotals): string[] {
  const tableName = state.tables.find((t) => t.id === order.tableId)?.name
  const lines = [
    state.outlet.name || 'MezTap',
    state.outlet.city,
    `Bill ${order.number}  ${orderLabel(order, tableName)}`,
    new Date().toLocaleString('en-PK'),
    '--------------------------------',
  ]
  for (const line of order.lines) {
    if (line.kitchenStatus === 'cancelled') continue
    const variant = line.variantName ? ` (${line.variantName})` : ''
    lines.push(`${line.qty} x ${line.name}${variant}  ${formatRs(lineTotalPaisa(line))}`)
  }
  lines.push('--------------------------------', `Subtotal  ${formatRs(totals.subtotalPaisa)}`)
  if (totals.discountPaisa) lines.push(`Discount  -${formatRs(totals.discountPaisa)}`)
  if (totals.serviceChargePaisa) lines.push(`Service charge  ${formatRs(totals.serviceChargePaisa)}`)
  if (totals.taxPaisa) lines.push(`Tax  ${formatRs(totals.taxPaisa)}`)
  lines.push(`Total  ${formatRs(totals.totalPaisa)}`, '--------------------------------', 'Thank you', 'Bill by MezTap')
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
  if (balance <= 0) return t('Bill is paid', 'Bill ho gaya')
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
}: Readonly<{
  order: Order
  tableName?: string
  totals: BillTotals
  taxBps: number
  taxEnabled: boolean
  paid: number
  balance: number
  orderPayments: Payment[]
  whatsappHref: string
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
        {order.lines.map((line) => (
          <li key={line.id} className="flex justify-between gap-2 text-base">
            <span>{line.qty} x {line.name}{line.variantName ? `, ${line.variantName}` : ''}</span>
            <span className="money font-semibold">{formatRs(lineTotalPaisa(line))}</span>
          </li>
        ))}
      </ul>
      <TotalsBlock totals={totals} taxBps={taxBps} taxEnabled={taxEnabled} paid={paid} balance={balance} />
      <PaymentsList payments={orderPayments} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <GhostButton onClick={onPrint}>{t('Print receipt', 'Receipt print karo')}</GhostButton>
        <a
          className="flex min-h-12 items-center justify-center rounded-2xl border border-deep/15 bg-white px-4 text-sm font-semibold"
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
        >
          {t('WhatsApp receipt', 'WhatsApp par receipt bhejo')}
        </a>
        <GhostButton onClick={onSplitByItem}>{t('Split by item', 'Item ke hisaab se alag karo')}</GhostButton>
        <GhostButton onClick={onVoid}>{t('Void bill', 'Bill void karo')}</GhostButton>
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
          <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => onAmountChange(e.target.value)} placeholder={String(Math.max(0, Math.round(balance / 100)))} />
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
      <PrimaryButton className="mt-4 w-full" disabled={balance <= 0} onClick={onAddPayment}>
        {paymentButtonLabel(amount, balance, method, t)}
      </PrimaryButton>
      {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}
      <SplitEquallyControls people={people} onPeopleChange={onPeopleChange} shares={shares} />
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
        {order.lines.map((line) => (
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
  const { state, staff, update, audit } = useStore()
  const [method, setMethod] = useState<PaymentMethod>('cash')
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

  if (!order) {
    const open = state.orders.filter((o) => o.status === 'open' || o.status === 'billed' || o.status === 'held')
    return <OpenBills nav={nav} openOrders={open} tables={state.tables} />
  }

  const plannedParts = [
    ...orderPayments.map((p) => ({ method: p.method, amountPaisa: p.amountPaisa })),
    ...(amount ? [{ method, amountPaisa: rupeesToPaisa(Number(amount) || 0) }] : []),
  ]
  const taxBps = plannedTaxBps(state.outlet, plannedParts)
  const totals = calculateBill({
    lines: order.lines,
    discount: order.discount,
    serviceChargeBps: state.outlet.serviceChargeBps,
    serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
    taxBps,
  })
  const paid = paidPaisa(state.payments, order.id)
  const balance = balancePaisa(totals.totalPaisa, state.payments, order.id)
  const change = changePaisa(tendered, amount, balance)
  const shares = splitEqually(balance > 0 ? balance : totals.totalPaisa, people)

  function addPayment() {
    if (!order) return
    const amountPaisa = amount ? rupeesToPaisa(Number(amount) || 0) : balance
    if (amountPaisa <= 0) return
    if (method === 'udhaar' && !customerName.trim() && !order.customerName) {
      setMessage(t('Write the customer name for udhaar, so the khata is clear.', 'Udhaar ke liye customer ka naam likho, taake khata saaf rahe.'))
      return
    }
    const payment: Payment = {
      id: newId(),
      orderId: order.id,
      method,
      amountPaisa,
      tenderedPaisa: tendered ? rupeesToPaisa(Number(tendered) || 0) : amountPaisa,
      customerName: customerName.trim() || order.customerName,
      kind: 'payment',
      linkedPaymentId: null,
      createdAt: nowIso(),
      createdBy: staff?.id ?? 'system',
    }
    const newPaid = paid + amountPaisa
    update(
      (draft) => {
        draft.payments = [payment, ...draft.payments]
        const target = draft.orders.find((o) => o.id === order.id)
        if (target) {
          target.billedAt = target.billedAt ?? nowIso()
          if (newPaid >= totals.totalPaisa) {
            target.status = 'paid'
            const table = draft.tables.find((t) => t.id === target.tableId)
            if (table) table.billRequested = false
          } else {
            target.status = 'billed'
          }
        }
      },
      { entity: 'payments', entityId: payment.id, op: 'append', payload: payment },
    )
    setAmount('')
    setTendered('')
    setMessage(newPaid >= totals.totalPaisa ? t('Bill paid. Table is free.', 'Bill ho gaya. Table khali hai.') : t('Part payment saved. Balance is still open.', 'Kuch payment save ho gayi. Baaki abhi khula hai.'))
  }

  async function printReceipt() {
    if (!order) return
    const lines = receiptLines(state, order, totals)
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

  function splitByItems() {
    if (!order || selectedLineIds.length === 0) return
    const splitOrder: Order = {
      ...structuredClone(order),
      id: newId(),
      number: state.nextOrderNumber,
      lines: order.lines.filter((l) => selectedLineIds.includes(l.id)),
      status: 'billed',
      discount: null,
      splitGroupId: order.splitGroupId ?? order.id,
      createdAt: nowIso(),
    }
    update((draft) => {
      const source = draft.orders.find((o) => o.id === order.id)
      if (!source) return
      source.lines = source.lines.filter((l) => !selectedLineIds.includes(l.id))
      source.splitGroupId = source.splitGroupId ?? source.id
      draft.orders = [splitOrder, ...draft.orders]
      draft.nextOrderNumber += 1
    })
    audit('split-bill', `Order ${order.number} split into order ${splitOrder.number} by item`)
    setSplitItemsOpen(false)
    nav.go('bill', splitOrder.id)
  }

  function toggleLine(lineId: string, checked: boolean) {
    setSelectedLineIds((ids) => (checked ? [...ids, lineId] : ids.filter((id) => id !== lineId)))
  }

  function voidBill(name: string) {
    if (!order) return
    update((draft) => {
      const target = draft.orders.find((o) => o.id === order.id)
      if (target) {
        target.status = 'void'
        target.voidReason = voidReason.trim()
      }
      const table = draft.tables.find((t) => t.id === order.tableId)
      if (table) table.billRequested = false
    })
    audit('void', `Order ${order.number} voided, approved by ${name}`, voidReason.trim())
    setVoidOpen(false)
    nav.go('tables')
  }

  const receiptText = receiptLines(state, order, totals).join('\n')
  const tableName = state.tables.find((t) => t.id === order.tableId)?.name
  const whatsappHref = whatsappReceiptLink(order.customerPhone || state.outlet.phone, receiptText)
  const receiptClass = state.outlet.printerWidthMm === 58 ? 'print-area print-58' : 'print-area print-80'

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 pb-28 pt-4 lg:grid-cols-2 lg:pb-8">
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
        onSplitByItem={() => setSplitItemsOpen(true)}
        onVoid={() => setVoidOpen(true)}
      />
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
      />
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
