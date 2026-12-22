import type { AppState, Order, PaymentMethod } from '../types'
import { calculateBill } from './billing'
import { blendedTaxBps } from './tax'

export interface DaySummary {
  salesPaisa: number
  orderCount: number
  averageBillPaisa: number
  expectedCashPaisa: number
  byMethod: Record<PaymentMethod, number>
  udhaarPaisa: number
  discountPaisa: number
  voidCount: number
  expensesPaisa: number
  taxPaisa: number
  netCashPaisa: number
  topItems: { name: string; qty: number }[]
  byType: Record<string, number>
}

/**
 * Local calendar date key (YYYY-MM-DD) for an ISO timestamp.
 * Day boundaries follow the outlet's local clock, not UTC, so a bill
 * paid after midnight local time counts on the new local day.
 * Returns an empty string for an unparseable timestamp.
 * Local helper until lib/ids exports a shared dateKey.
 */
export function localDateKey(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function safePaisa(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
}

/**
 * Totals for a paid order. The billedTotals snapshot taken at bill time
 * is the source of truth when present, so later menu, discount, or tax
 * setting changes never rewrite a past day. Older orders without a
 * snapshot fall back to recomputing from their lines and payments.
 */
function orderTotals(
  state: AppState,
  order: Order,
  orderPayments: { method: PaymentMethod; amountPaisa: number }[],
): { totalPaisa: number; discountPaisa: number; taxPaisa: number } {
  if (order.billedTotals) {
    return {
      totalPaisa: safePaisa(order.billedTotals.totalPaisa),
      discountPaisa: safePaisa(order.billedTotals.discountPaisa),
      taxPaisa: safePaisa(order.billedTotals.taxPaisa),
    }
  }
  const totals = calculateBill({
    lines: order.lines,
    discount: order.discount,
    serviceChargeBps: state.outlet.serviceChargeBps,
    serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
    taxBps: blendedTaxBps(state.outlet, orderPayments),
  })
  return { totalPaisa: totals.totalPaisa, discountPaisa: totals.discountPaisa, taxPaisa: totals.taxPaisa }
}

export function daySummary(state: AppState, dayKey?: string): DaySummary {
  const targetDay = dayKey ?? localDateKey(new Date().toISOString())
  const inDay = (iso: string) => localDateKey(iso) === targetDay
  const paidOrders = state.orders.filter((o) => o.status === 'paid' && o.billedAt && inDay(o.billedAt))
  const payments = state.payments.filter((p) => inDay(p.createdAt))
  const byMethod: Record<PaymentMethod, number> = { cash: 0, card: 0, jazzcash: 0, easypaisa: 0, raast: 0, udhaar: 0 }
  for (const payment of payments) {
    if (payment.method in byMethod && Number.isFinite(payment.amountPaisa)) {
      byMethod[payment.method] += payment.amountPaisa
    }
  }

  let sales = 0
  let discount = 0
  let tax = 0
  const itemQty = new Map<string, number>()
  const byType: Record<string, number> = {}
  for (const order of paidOrders) {
    const orderPayments = payments.filter((p) => p.orderId === order.id)
    const totals = orderTotals(state, order, orderPayments)
    sales += totals.totalPaisa
    discount += totals.discountPaisa
    tax += totals.taxPaisa
    byType[order.type] = (byType[order.type] ?? 0) + totals.totalPaisa
    for (const line of order.lines) {
      if (line.kitchenStatus === 'cancelled') continue
      itemQty.set(line.name, (itemQty.get(line.name) ?? 0) + line.qty)
    }
  }

  const dayExpenses = state.expenses.filter((e) => inDay(e.createdAt))
  const expenses = dayExpenses.reduce((sum, e) => sum + e.amountPaisa, 0)
  // Only cash-method expenses leave the drawer. Expenses recorded before
  // the method field existed have no method and count as cash.
  const cashExpenses = dayExpenses
    .filter((e) => (e.method ?? 'cash') === 'cash')
    .reduce((sum, e) => sum + e.amountPaisa, 0)
  const expectedCash = byMethod.cash - cashExpenses

  return {
    salesPaisa: sales,
    orderCount: paidOrders.length,
    averageBillPaisa: paidOrders.length ? Math.round(sales / paidOrders.length) : 0,
    expectedCashPaisa: expectedCash,
    byMethod,
    udhaarPaisa: byMethod.udhaar,
    discountPaisa: discount,
    voidCount: state.orders.filter((o) => o.status === 'void' && inDay(o.voidedAt ?? o.createdAt)).length,
    expensesPaisa: expenses,
    taxPaisa: tax,
    netCashPaisa: expectedCash,
    topItems: [...itemQty.entries()]
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name))
      .slice(0, 5),
    byType,
  }
}

export function closingVariance(expectedCashPaisa: number, countedCashPaisa: number): number {
  return countedCashPaisa - expectedCashPaisa
}
