import type { AppState, PaymentMethod } from '../types'
import { calculateBill } from './billing'
import { blendedTaxBps } from './tax'
import { isToday } from './ids'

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

export function daySummary(state: AppState, dateKey?: string): DaySummary {
  const inDay = (iso: string) => (dateKey ? iso.slice(0, 10) === dateKey : isToday(iso))
  const paidOrders = state.orders.filter((o) => o.status === 'paid' && o.billedAt && inDay(o.billedAt))
  const payments = state.payments.filter((p) => inDay(p.createdAt))
  const byMethod: Record<PaymentMethod, number> = { cash: 0, card: 0, jazzcash: 0, easypaisa: 0, raast: 0, udhaar: 0 }
  for (const payment of payments) byMethod[payment.method] += payment.amountPaisa

  let sales = 0
  let discount = 0
  let tax = 0
  const itemQty = new Map<string, number>()
  const byType: Record<string, number> = {}
  for (const order of paidOrders) {
    const orderPayments = payments.filter((p) => p.orderId === order.id)
    const totals = calculateBill({
      lines: order.lines,
      discount: order.discount,
      serviceChargeBps: state.outlet.serviceChargeBps,
      serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
      taxBps: blendedTaxBps(state.outlet, orderPayments),
    })
    sales += totals.totalPaisa
    discount += totals.discountPaisa
    tax += totals.taxPaisa
    byType[order.type] = (byType[order.type] ?? 0) + totals.totalPaisa
    for (const line of order.lines) itemQty.set(line.name, (itemQty.get(line.name) ?? 0) + line.qty)
  }

  const expenses = state.expenses.filter((e) => inDay(e.createdAt)).reduce((sum, e) => sum + e.amountPaisa, 0)
  const expectedCash = byMethod.cash - expenses

  return {
    salesPaisa: sales,
    orderCount: paidOrders.length,
    averageBillPaisa: paidOrders.length ? Math.round(sales / paidOrders.length) : 0,
    expectedCashPaisa: expectedCash,
    byMethod,
    udhaarPaisa: byMethod.udhaar,
    discountPaisa: discount,
    voidCount: state.orders.filter((o) => o.status === 'void' && inDay(o.createdAt)).length,
    expensesPaisa: expenses,
    taxPaisa: tax,
    netCashPaisa: expectedCash,
    topItems: [...itemQty.entries()].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, 5),
    byType,
  }
}

export function closingVariance(expectedCashPaisa: number, countedCashPaisa: number): number {
  return countedCashPaisa - expectedCashPaisa
}
