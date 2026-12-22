import type { AppState, CafeTable, Order } from '../types'
import { calculateBill, paidPaisa, subtotalPaisa } from './billing'
import { todayKey } from './ids'

export type TableState = 'free' | 'occupied' | 'bill-requested' | 'reserved'

function isActive(order: Order): boolean {
  return order.status === 'open' || order.status === 'held' || order.status === 'billed'
}

function createdAtMs(order: Order): number {
  const ms = new Date(order.createdAt).getTime()
  return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY
}

/**
 * The table's active order. If duplicates ever exist, the earliest
 * created order wins, so the table keeps showing the original bill.
 */
export function openOrderForTable(state: AppState, tableId: string): Order | undefined {
  let earliest: Order | undefined
  for (const order of state.orders) {
    if (order.tableId !== tableId || !isActive(order)) continue
    if (!earliest || createdAtMs(order) < createdAtMs(earliest)) earliest = order
  }
  return earliest
}

export function tableState(state: AppState, table: CafeTable): TableState {
  const order = openOrderForTable(state, table.id)
  if (table.reserved && !order) return 'reserved'
  if (!order) return 'free'
  if (table.billRequested || order.status === 'billed') return 'bill-requested'
  return 'occupied'
}

/** Running subtotal of the table's active order, before discount and tax. */
export function tableRunningTotal(state: AppState, tableId: string): number {
  const order = openOrderForTable(state, tableId)
  return order ? subtotalPaisa(order.lines) : 0
}

export function activeOrders(state: AppState): Order[] {
  return state.orders.filter(isActive)
}


/** True while today's day close exists and has not been reopened. */
export function isDayClosed(state: AppState, now: Date = new Date()): boolean {
  return state.dayCloses.some((close) => close.date === todayKey(now) && !close.reopenedAt)
}

/**
 * Trading lock check shared by Orders, Tables, Kitchen entry points, and
 * Bill. Returns the block reason key, or null when trading is open.
 * Hisaab viewing and reopening stay available while locked.
 */
export function tradingBlockReason(state: AppState, now: Date = new Date()): 'day-closed' | null {
  return isDayClosed(state, now) ? 'day-closed' : null
}

export const DAY_CLOSED_MESSAGE = {
  english:
    'Day is closed. Trading is locked. The owner must reopen the day in Hisaab with a reason and PIN before orders or payments can continue.',
  romanUrdu:
    'Din band hai. Karobar lock hai. Order ya payment se pehle Malik ko Hisaab mein wajah aur PIN se din dobara kholna hoga.',
} as const

/** Best known total for an order, billed snapshot first, else cash-tax estimate. */
export function orderTotalPaisa(state: AppState, order: Order): number {
  if (order.billedTotals) return order.billedTotals.totalPaisa
  return calculateBill({
    lines: order.lines,
    discount: order.discount,
    serviceChargeBps: state.outlet.serviceChargeBps,
    serviceChargeOn: order.serviceChargeOn && state.outlet.serviceChargeEnabled,
    taxBps: state.outlet.taxEnabled ? state.outlet.taxCashBps : 0,
  }).totalPaisa
}

/**
 * Unpaid balance left on the other bills of the same split group.
 * Zero when this order is not split, or every sibling bill is settled.
 */
export function splitGroupRemainingPaisa(state: AppState, order: Order): number {
  const groupId = order.splitGroupId ?? order.id
  let remaining = 0
  for (const sibling of state.orders) {
    if (sibling.id === order.id) continue
    if ((sibling.splitGroupId ?? sibling.id) !== groupId) continue
    if (sibling.status === 'paid' || sibling.status === 'void') continue
    remaining += Math.max(0, orderTotalPaisa(state, sibling) - paidPaisa(state.payments, sibling.id))
  }
  return remaining
}
