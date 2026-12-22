import type { AppState, CafeTable, Order } from '../types'
import { subtotalPaisa } from './billing'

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
