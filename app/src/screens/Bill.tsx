import { useMemo, useState } from 'react'
import { useStore } from '../store/state'
import type { Order, Payment, PaymentMethod } from '../types'
import { Chip, EmptyState, Field, GhostButton, ManagerPinSheet, PrimaryButton, Sheet, inputClass } from '../components/ui'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { balancePaisa, calculateBill, lineTotalPaisa, orderLabel, paidPaisa, splitEqually } from '../lib/billing'
import { blendedTaxBps } from '../lib/tax'
import { newId, nowIso } from '../lib/ids'
import { browserPrint, printViaBluetooth, whatsappReceiptLink } from '../services/printing'
import type { Nav } from './Orders'

const METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'Cash',
  card: 'Card',
  jazzcash: 'JazzCash',
  easypaisa: 'Easypaisa',
  raast: 'Raast QR',
  udhaar: 'Udhaar',
}

export function receiptLines(state: ReturnType<typeof useStore>['state'], order: Order, totals: ReturnType<typeof calculateBill>): string[] {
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
    lines.push(`${line.qty} x ${line.name}${line.variantName ? ` (${line.variantName})` : ''}  ${formatRs(lineTotalPaisa(line))}`)
  }
  lines.push('--------------------------------')
  lines.push(`Subtotal  ${formatRs(totals.subtotalPaisa)}`)
  if (totals.discountPaisa) lines.push(`Discount  -${formatRs(totals.discountPaisa)}`)
  if (totals.serviceChargePaisa) lines.push(`Service charge  ${formatRs(totals.serviceChargePaisa)}`)
  if (totals.taxPaisa) lines.push(`Tax  ${formatRs(totals.taxPaisa)}`)
  lines.push(`Total  ${formatRs(totals.totalPaisa)}`)
  lines.push('--------------------------------', 'Thank you', 'Bill by MezTap')
  return lines
}

export default function Bill({ nav, orderId }: { nav: Nav; orderId?: string }) {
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
    return (
      <div className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4 lg:pb-8">
        <h2 className="mb-3 font-display text-2xl font-extrabold text-deep">Open bills</h2>
        {open.length === 0 ? (
          <EmptyState title="No open bills" text="Take an order first, then open its bill here." action={<GhostButton onClick={() => nav.go('orders')}>Go to Orders</GhostButton>} />
        ) : (
          <div className="space-y-2">
            {open.map((o) => (
              <button key={o.id} type="button" className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-white px-4 font-semibold shadow-sm" onClick={() => nav.go('bill', o.id)}>
                <span>Order {o.number}, {orderLabel(o, state.tables.find((t) => t.id === o.tableId)?.name)}</span>
                <span className="money">{formatRs(o.lines.reduce((s, l) => s + lineTotalPaisa(l), 0))}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    )
  }

  const plannedParts = [
    ...orderPayments.map((p) => ({ method: p.method, amountPaisa: p.amountPaisa })),
    ...(amount ? [{ method, amountPaisa: rupeesToPaisa(Number(amount) || 0) }] : []),
  ]
  const taxBps = plannedParts.length ? blendedTaxBps(state.outlet, plannedParts) : state.outlet.taxEnabled ? state.outlet.taxCashBps : 0
  const totals = calculateBill({
    lines: order.lines,
    discount: order.discount,
    serviceChargeBps: state.outlet.serviceChargeBps,
    serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
    taxBps,
  })
  const paid = paidPaisa(state.payments, order.id)
  const balance = balancePaisa(totals.totalPaisa, state.payments, order.id)
  const change = tendered ? rupeesToPaisa(Number(tendered) || 0) - (amount ? rupeesToPaisa(Number(amount) || 0) : balance) : 0
  const shares = splitEqually(balance > 0 ? balance : totals.totalPaisa, people)

  function addPayment() {
    if (!order) return
    const amountPaisa = amount ? rupeesToPaisa(Number(amount) || 0) : balance
    if (amountPaisa <= 0) return
    if (method === 'udhaar' && !customerName.trim() && !order.customerName) {
      setMessage('Write the customer name for udhaar, so the khata is clear.')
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
    setMessage(newPaid >= totals.totalPaisa ? 'Bill paid. Table is free.' : 'Part payment saved. Balance is still open.')
  }

  async function printReceipt() {
    if (!order) return
    const lines = receiptLines(state, order, totals)
    if (state.outlet.printerMode === 'bluetooth') {
      try {
        await printViaBluetooth(lines, state.outlet.printerWidthMm)
        setMessage('Receipt printed.')
        return
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Bluetooth print failed. The bill is saved, use Print instead.')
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

  const receiptText = receiptLines(state, order, totals).join('\n')

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4 px-4 pb-28 pt-4 lg:grid-cols-2 lg:pb-8">
      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="font-display text-2xl font-extrabold text-deep">
          Bill {order.number}, {orderLabel(order, state.tables.find((t) => t.id === order.tableId)?.name)}
        </h2>
        <ul className="mt-4 space-y-2">
          {order.lines.map((line) => (
            <li key={line.id} className="flex justify-between gap-2 text-base">
              <span>{line.qty} x {line.name}{line.variantName ? `, ${line.variantName}` : ''}</span>
              <span className="money font-semibold">{formatRs(lineTotalPaisa(line))}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 space-y-1 border-t border-deep/10 pt-3">
          <p className="flex justify-between"><span>Subtotal</span><span className="money font-semibold">{formatRs(totals.subtotalPaisa)}</span></p>
          {totals.discountPaisa ? <p className="flex justify-between"><span>Discount</span><span className="money font-semibold">-{formatRs(totals.discountPaisa)}</span></p> : null}
          {totals.serviceChargePaisa ? <p className="flex justify-between"><span>Service charge</span><span className="money font-semibold">{formatRs(totals.serviceChargePaisa)}</span></p> : null}
          {state.outlet.taxEnabled ? (
            <p className="flex justify-between"><span>Tax ({(taxBps / 100).toFixed(taxBps % 100 ? 1 : 0)} percent)</span><span className="money font-semibold">{formatRs(totals.taxPaisa)}</span></p>
          ) : (
            <p className="text-sm text-muted-brand">No tax charged by this outlet.</p>
          )}
          <p className="flex justify-between text-xl font-extrabold text-deep"><span>Total</span><span className="money">{formatRs(totals.totalPaisa)}</span></p>
          <p className="flex justify-between"><span>Paid</span><span className="money font-semibold">{formatRs(paid)}</span></p>
          <p className="flex justify-between text-lg font-extrabold"><span>Balance</span><span className="money">{formatRs(Math.max(0, balance))}</span></p>
        </div>
        {orderPayments.length ? (
          <ul className="mt-3 space-y-1 text-sm text-muted-brand">
            {orderPayments.map((p) => (
              <li key={p.id} className="flex justify-between">
                <span>{METHOD_LABELS[p.method]}{p.customerName ? `, ${p.customerName}` : ''}</span>
                <span className="money">{formatRs(p.amountPaisa)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <GhostButton onClick={() => void printReceipt()}>Print receipt</GhostButton>
          <a
            className="flex min-h-12 items-center justify-center rounded-2xl border border-deep/15 bg-white px-4 text-sm font-semibold"
            href={whatsappReceiptLink(order.customerPhone || state.outlet.phone, receiptText)}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp receipt
          </a>
          <GhostButton onClick={() => setSplitItemsOpen(true)}>Split by item</GhostButton>
          <GhostButton onClick={() => setVoidOpen(true)}>Void bill</GhostButton>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h3 className="font-display text-xl font-extrabold text-deep">Payment</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {([...state.outlet.paymentMethods, 'udhaar'] as PaymentMethod[])
            .filter((m, i, arr) => arr.indexOf(m) === i)
            .map((m) => (
              <Chip key={m} active={method === m} onClick={() => setMethod(m)}>{METHOD_LABELS[m]}</Chip>
            ))}
        </div>
        <div className="mt-4 grid gap-3">
          <Field label="Amount in Rs" hint="Leave empty to pay the full balance. Write less for part payment.">
            <input className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={String(Math.max(0, Math.round(balance / 100)))} />
          </Field>
          {method === 'cash' ? (
            <Field label="Cash given in Rs">
              <input className={inputClass} inputMode="decimal" value={tendered} onChange={(e) => setTendered(e.target.value)} />
            </Field>
          ) : null}
          {method === 'udhaar' ? (
            <Field label="Customer name for khata">
              <input className={inputClass} value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
            </Field>
          ) : null}
          {tendered && change >= 0 ? <p className="text-base font-bold text-mez">Change back: <span className="money">{formatRs(change)}</span></p> : null}
        </div>
        <PrimaryButton className="mt-4 w-full" disabled={balance <= 0} onClick={addPayment}>
          {balance <= 0 ? 'Bill is paid' : `Take payment, ${formatRs(amount ? rupeesToPaisa(Number(amount) || 0) : balance)}`}
        </PrimaryButton>
        {message ? <p className="mt-3 rounded-xl bg-mez/10 p-3 text-sm font-semibold text-mez">{message}</p> : null}

        <div className="mt-6 border-t border-deep/10 pt-4">
          <h4 className="font-display text-lg font-extrabold text-deep">Split equally</h4>
          <div className="mt-2 flex items-center gap-3">
            <button type="button" aria-label="Fewer people" className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => setPeople(Math.max(2, people - 1))}>-</button>
            <span className="money font-bold">{people} people</span>
            <button type="button" aria-label="More people" className="min-h-12 min-w-12 rounded-full bg-cream text-lg font-bold" onClick={() => setPeople(Math.min(20, people + 1))}>+</button>
          </div>
          <p className="money mt-2 text-sm text-muted-brand">Each pays {shares.map((s) => formatRs(s)).join(', ')}</p>
        </div>
      </section>

      {splitItemsOpen ? (
        <Sheet title="Split by item" onClose={() => setSplitItemsOpen(false)}>
          <p className="mb-3 text-sm text-muted-brand">Tick the items for the separate bill.</p>
          <div className="space-y-2">
            {order.lines.map((line) => (
              <label key={line.id} className="flex min-h-12 items-center gap-3 rounded-2xl bg-white px-3 font-semibold">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={selectedLineIds.includes(line.id)}
                  onChange={(e) =>
                    setSelectedLineIds((ids) => (e.target.checked ? [...ids, line.id] : ids.filter((id) => id !== line.id)))
                  }
                />
                <span className="flex-1">{line.qty} x {line.name}</span>
                <span className="money">{formatRs(lineTotalPaisa(line))}</span>
              </label>
            ))}
          </div>
          <PrimaryButton className="mt-4 w-full" disabled={selectedLineIds.length === 0} onClick={splitByItems}>
            Make separate bill
          </PrimaryButton>
        </Sheet>
      ) : null}

      {voidOpen ? (
        <Sheet title="Void this bill" onClose={() => setVoidOpen(false)}>
          <Field label="Reason" hint="The void and reason stay in the owner audit list.">
            <input className={inputClass} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="For example, wrong table" />
          </Field>
          {voidReason.trim() ? (
            <div className="mt-4">
              <ManagerPinSheet
                title="Void approval"
                onClose={() => setVoidOpen(false)}
                onOk={(name) => {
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
                }}
              />
            </div>
          ) : null}
        </Sheet>
      ) : null}

      {showReceipt ? <pre className={`print-area ${state.outlet.printerWidthMm === 58 ? 'print-58' : 'print-80'}`}>{receiptText}</pre> : null}
    </div>
  )
}
