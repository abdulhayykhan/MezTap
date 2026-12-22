import type { Discount, Order, OrderLine, Payment } from '../types'
import { bpsOf } from './money'

export function lineTotalPaisa(line: OrderLine): number {
  const modifiers = line.modifiers.reduce((sum, m) => sum + m.priceDeltaPaisa, 0)
  return (line.unitPricePaisa + modifiers) * line.qty
}

export function subtotalPaisa(lines: OrderLine[]): number {
  return lines.filter((l) => l.kitchenStatus !== 'cancelled').reduce((sum, l) => sum + lineTotalPaisa(l), 0)
}

export function discountPaisa(subtotal: number, discount: Discount | null): number {
  if (!discount) return 0
  if (discount.type === 'percent') return Math.min(subtotal, bpsOf(subtotal, Math.round(discount.value * 100)))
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

/** True when a percent discount is above the counter limit and needs a manager PIN. */
export function discountNeedsManagerPin(discount: Discount | null, subtotal: number, limitBps: number): boolean {
  if (!discount || subtotal <= 0) return false
  const amount = discountPaisa(subtotal, discount)
  return amount * 10000 > subtotal * limitBps
}

export function paidPaisa(payments: Payment[], orderId: string): number {
  return payments.filter((p) => p.orderId === orderId).reduce((sum, p) => sum + p.amountPaisa, 0)
}

export function balancePaisa(totalPaisa: number, payments: Payment[], orderId: string): number {
  return totalPaisa - paidPaisa(payments, orderId)
}

/** Equal split shares that always sum back to the total. */
export function splitEqually(totalPaisa: number, people: number): number[] {
  if (people <= 1) return [totalPaisa]
  const base = Math.floor(totalPaisa / people)
  const remainder = totalPaisa - base * people
  return Array.from({ length: people }, (_, i) => base + (i < remainder ? 1 : 0))
}

export function orderLabel(order: Order, tableName?: string): string {
  if (order.type === 'dine-in') return tableName ?? 'Table'
  if (order.type === 'takeaway') return `Takeaway ${order.number}`
  if (order.type === 'delivery') return `Delivery ${order.number}`
  return `Phone ${order.number}`
}
