import type { AppState, CafeTable, Order } from '../types'
import { subtotalPaisa } from './billing'

export type TableState = 'free' | 'occupied' | 'bill-requested' | 'reserved'

export function openOrderForTable(state: AppState, tableId: string): Order | undefined {
  return state.orders.find((o) => o.tableId === tableId && (o.status === 'open' || o.status === 'held' || o.status === 'billed'))
}

export function tableState(state: AppState, table: CafeTable): TableState {
  if (table.reserved && !openOrderForTable(state, table.id)) return 'reserved'
  const order = openOrderForTable(state, table.id)
  if (!order) return 'free'
  if (table.billRequested || order.status === 'billed') return 'bill-requested'
  return 'occupied'
}

export function tableRunningTotal(state: AppState, tableId: string): number {
  const order = openOrderForTable(state, tableId)
  return order ? subtotalPaisa(order.lines) : 0
}

export function activeOrders(state: AppState): Order[] {
  return state.orders.filter((o) => o.status === 'open' || o.status === 'held' || o.status === 'billed')
}
