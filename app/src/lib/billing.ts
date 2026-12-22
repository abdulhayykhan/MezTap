import type { Discount, Order, OrderLine, Payment } from '../types'
import { bpsOf } from './money'

/**
 * Line total in paisa. Modifier deltas can reduce the price, but the
 * effective unit price floors at zero, so a line total is never negative.
 */
export function lineTotalPaisa(line: OrderLine): number {
  const modifiers = line.modifiers.reduce(
    (sum, m) => sum + (Number.isFinite(m.priceDeltaPaisa) ? m.priceDeltaPaisa : 0),
    0,
  )
  const unit = Number.isFinite(line.unitPricePaisa) ? line.unitPricePaisa : 0
  const qty = Number.isFinite(line.qty) ? Math.max(0, line.qty) : 0
  return Math.max(0, unit + modifiers) * qty
}

export function subtotalPaisa(lines: OrderLine[]): number {
  return lines.filter((l) => l.kitchenStatus !== 'cancelled').reduce((sum, l) => sum + lineTotalPaisa(l), 0)
}

/**
 * Discount in paisa, always between zero and the subtotal.
 * Percent discounts clamp to 0 to 100 percent. Amount discounts clamp
 * to 0 to the subtotal. Non-finite values count as no discount.
 */
export function discountPaisa(subtotal: number, discount: Discount | null): number {
  if (!discount || !Number.isFinite(subtotal) || subtotal <= 0) return 0
  if (!Number.isFinite(discount.value)) return 0
  if (discount.type === 'percent') {
    const percent = Math.min(100, Math.max(0, discount.value))
    return Math.min(subtotal, bpsOf(subtotal, Math.round(percent * 100)))
  }
  return Math.min(subtotal, Math.max(0, Math.round(discount.value)))
}

export interface BillTotals {
  subtotalPaisa: number
  discountPaisa: number
  serviceChargePaisa: number
  taxPaisa: number
  totalPaisa: number
}

export function calculateBill(input: {
  lines: OrderLine[]
  discount: Discount | null
  serviceChargeBps: number
  serviceChargeOn: boolean
  taxBps: number
}): BillTotals {
  const subtotal = subtotalPaisa(input.lines)
  const discount = discountPaisa(subtotal, input.discount)
  const afterDiscount = subtotal - discount
  const service = input.serviceChargeOn ? bpsOf(afterDiscount, input.serviceChargeBps) : 0
  const taxBase = afterDiscount + service
  const tax = bpsOf(taxBase, input.taxBps)
  return {
    subtotalPaisa: subtotal,
    discountPaisa: discount,
    serviceChargePaisa: service,
    taxPaisa: tax,
    totalPaisa: taxBase + tax,
  }
}

/**
 * True when a discount is above the counter limit and needs a manager PIN.
 * Exactly at the limit does not need a PIN. Semantics unchanged: the
 * clamped discount amount is compared against the limit share of subtotal.
 */
export function discountNeedsManagerPin(discount: Discount | null, subtotal: number, limitBps: number): boolean {
  if (!discount || !Number.isFinite(subtotal) || subtotal <= 0) return false
  const limit = Number.isFinite(limitBps) ? Math.max(0, limitBps) : 0
  const amount = discountPaisa(subtotal, discount)
  return amount * 10000 > subtotal * limit
}

export function paidPaisa(payments: Payment[], orderId: string): number {
  return payments.filter((p) => p.orderId === orderId).reduce((sum, p) => sum + p.amountPaisa, 0)
}

export function balancePaisa(totalPaisa: number, payments: Payment[], orderId: string): number {
  return totalPaisa - paidPaisa(payments, orderId)
}

/**
 * Equal split shares that always sum back to the total, including a
 * negative total (shares stay negative or zero and still sum exactly).
 * A non-finite total splits as zero. People below 1 counts as one share.
 */
export function splitEqually(totalPaisa: number, people: number): number[] {
  const total = Number.isFinite(totalPaisa) ? Math.round(totalPaisa) : 0
  const count = Number.isFinite(people) ? Math.floor(people) : 1
  if (count <= 1) return [total]
  const base = Math.floor(total / count)
  const remainder = total - base * count
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0))
}

export function orderLabel(order: Order, tableName?: string): string {
  if (order.type === 'dine-in') return tableName ?? 'Table'
  if (order.type === 'takeaway') return `Takeaway ${order.number}`
  if (order.type === 'delivery') return `Delivery ${order.number}`
  return `Phone ${order.number}`
}
