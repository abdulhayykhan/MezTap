import type { AppState } from '../types'

function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Owner data export. PIN hashes are never exported. */
export function exportJson(state: AppState): void {
  const safe = {
    ...state,
    staff: state.staff.map(({ pinHash: _pinHash, pinSalt: _pinSalt, ...rest }) => rest),
  }
  download(`meztap-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(safe, null, 2), 'application/json')
}

export function exportOrdersCsv(state: AppState): void {
  const header = 'order_number,type,table,status,created_at,items,subtotal_rupees'
  const rows = state.orders.map((order) => {
    const table = state.tables.find((t) => t.id === order.tableId)?.name ?? ''
    const items = order.lines.map((l) => `${l.qty} x ${l.name}`).join('; ')
    const subtotal = order.lines.reduce((sum, l) => sum + (l.unitPricePaisa + l.modifiers.reduce((s, m) => s + m.priceDeltaPaisa, 0)) * l.qty, 0) / 100
    return [order.number, order.type, table, order.status, order.createdAt, items, subtotal].map(csvCell).join(',')
  })
  download(`meztap-orders-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows].join('\n'), 'text/csv')
}

export function exportPaymentsCsv(state: AppState): void {
  const header = 'payment_id,order_id,method,amount_rupees,customer,created_at'
  const rows = state.payments.map((p) =>
    [p.id, p.orderId, p.method, p.amountPaisa / 100, p.customerName, p.createdAt].map(csvCell).join(','),
  )
  download(`meztap-payments-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows].join('\n'), 'text/csv')
}
