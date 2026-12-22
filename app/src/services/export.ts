import type { AppState } from '../types'
import { lineTotalPaisa } from '../lib/billing'
import { paisaToRupees } from '../lib/money'

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Revoke late: revoking immediately can cancel the download in some
  // browsers before the blob has been read.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const FORMULA_LEADERS = new Set(['=', '+', '-', '@', '\t', '\r'])

/**
 * One CSV cell. Text is quoted when it contains a comma, quote, or line
 * break (including a bare carriage return). String cells that a
 * spreadsheet could read as a formula, starting with = + - @ or a tab
 * or carriage return before one of those, are neutralised with a
 * leading apostrophe. Numeric cells stay numeric, so negative amounts
 * remain real numbers.
 */
export function csvCell(value: string | number): string {
  let text = String(value)
  if (typeof value === 'string') {
    const trimmed = text.replace(/^[\t\r ]+/, '')
    if (trimmed.length > 0 && FORMULA_LEADERS.has(trimmed[0])) text = `'${text}`
  }
  return /[",\n\r\t]/.test(text) || text !== text.trim() ? `"${text.replaceAll('"', '""')}"` : text
}

const SECRET_KEYS = new Set(['pinHash', 'pinSalt'])

/**
 * Deep copy with PIN material removed at every level, including staff
 * records nested inside outbox payloads. Arrays and plain objects are
 * walked recursively. Other values pass through unchanged.
 */
export function stripSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stripSecrets)
  if (value && typeof value === 'object') {
    const copy: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value)) {
      if (SECRET_KEYS.has(key)) continue
      copy[key] = stripSecrets(entry)
    }
    return copy
  }
  return value
}

/** Owner data export text. PIN hashes and salts are never exported. */
export function exportJsonText(state: AppState): string {
  return JSON.stringify(stripSecrets(state), null, 2)
}

export function exportJson(state: AppState): void {
  download(`meztap-export-${new Date().toISOString().slice(0, 10)}.json`, exportJsonText(state), 'application/json')
}

/**
 * Orders CSV text. Cancelled lines are excluded from both the items
 * list and the subtotal, matching what the customer was billed for.
 */
export function ordersCsvText(state: AppState): string {
  const header = 'order_number,type,table,status,created_at,items,subtotal_rupees'
  const rows = state.orders.map((order) => {
    const table = state.tables.find((t) => t.id === order.tableId)?.name ?? ''
    const activeLines = order.lines.filter((l) => l.kitchenStatus !== 'cancelled')
    const items = activeLines.map((l) => `${l.qty} x ${l.name}`).join('; ')
    const subtotal = paisaToRupees(activeLines.reduce((sum, l) => sum + lineTotalPaisa(l), 0))
    return [order.number, order.type, table, order.status, order.createdAt, items, subtotal].map(csvCell).join(',')
  })
  return [header, ...rows].join('\n')
}

export function exportOrdersCsv(state: AppState): void {
  download(`meztap-orders-${new Date().toISOString().slice(0, 10)}.csv`, ordersCsvText(state), 'text/csv')
}

export function paymentsCsvText(state: AppState): string {
  const header = 'payment_id,order_id,method,amount_rupees,customer,created_at'
  const rows = state.payments.map((p) =>
    [p.id, p.orderId, p.method, paisaToRupees(p.amountPaisa), p.customerName, p.createdAt].map(csvCell).join(','),
  )
  return [header, ...rows].join('\n')
}

export function exportPaymentsCsv(state: AppState): void {
  download(`meztap-payments-${new Date().toISOString().slice(0, 10)}.csv`, paymentsCsvText(state), 'text/csv')
}
