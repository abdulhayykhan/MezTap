import { describe, expect, it } from 'vitest'
import { enqueue, makeEntry, markLocal, markSent, pendingEntries, pruneOutbox } from '../store/outbox'
import { closingVariance, daySummary } from '../lib/hisaab'
import { demoState } from '../store/seed'
import { rupeesToPaisa } from '../lib/money'
import { nowIso } from '../lib/ids'
import type { Order, OutboxEntry, Payment } from '../types'

describe('offline outbox', () => {
  it('never enqueues the same entry id twice', () => {
    const entry = makeEntry('orders', 'o1', 'append', { id: 'o1' })
    const once = enqueue([], entry)
    const twice = enqueue(once, entry)
    expect(twice).toHaveLength(1)
  })

  it('tracks pending, sent, and local states', () => {
    const a = makeEntry('orders', 'o1', 'append', {})
    const b = makeEntry('payments', 'p1', 'append', {})
    let entries = enqueue(enqueue([], a), b)
    expect(pendingEntries(entries)).toHaveLength(2)
    entries = markSent(entries, [a.id])
    expect(pendingEntries(entries)).toHaveLength(1)
    entries = markLocal(entries)
    expect(pendingEntries(entries)).toHaveLength(0)
  })

  it('prunes done entries but keeps every pending entry', () => {
    let entries: OutboxEntry[] = Array.from({ length: 600 }, (_, i) => ({ ...makeEntry('orders', `o${i}`, 'append' as const, {}), status: 'sent' as const }))
    const pending = makeEntry('orders', 'keep-me', 'append', {})
    entries = enqueue(entries, pending)
    const pruned = pruneOutbox(entries, 500)
    expect(pruned.some((e) => e.id === pending.id)).toBe(true)
    expect(pruned.length).toBeLessThanOrEqual(501)
  })
})

describe('day closing', () => {
  it('variance is counted minus expected', () => {
    expect(closingVariance(rupeesToPaisa(5000), rupeesToPaisa(4900))).toBe(-rupeesToPaisa(100))
    expect(closingVariance(rupeesToPaisa(5000), rupeesToPaisa(5000))).toBe(0)
  })

  it('summary counts paid sales, expected cash, and expenses', async () => {
    const state = await demoState()
    const item = state.items[0]
    const order: Order = {
      id: 'order-1',
      number: 1,
      type: 'dine-in',
      tableId: state.tables[0].id,
      customerName: '',
      customerPhone: '',
      address: '',
      status: 'paid',
      lines: [
        {
          id: 'line-1',
          itemId: item.id,
          name: item.name,
          variantName: '',
          unitPricePaisa: rupeesToPaisa(1000),
          qty: 1,
          modifiers: [],
          note: '',
          station: 'kitchen',
          kitchenStatus: 'served',
          sentAt: nowIso(),
          round: 1,
        },
      ],
      discount: null,
      serviceChargeOn: false,
      note: '',
      createdAt: nowIso(),
      createdBy: state.staff[0].id,
      billedAt: nowIso(),
      billedTotals: null,
      voidedAt: null,
      voidReason: '',
      mergedFromTableIds: [],
      splitGroupId: null,
    }
    const payment: Payment = {
      id: 'payment-1',
      orderId: order.id,
      method: 'cash',
      amountPaisa: rupeesToPaisa(1150),
      tenderedPaisa: rupeesToPaisa(1150),
      customerName: '',
      kind: 'payment',
      linkedPaymentId: null,
      createdAt: nowIso(),
      createdBy: state.staff[0].id,
    }
    state.orders = [order]
    state.payments = [payment]
    state.expenses = [
      { id: 'expense-1', category: 'Doodh', amountPaisa: rupeesToPaisa(150), method: 'cash', note: '', createdAt: nowIso(), createdBy: state.staff[0].id },
    ]
    const summary = daySummary(state)
    expect(summary.orderCount).toBe(1)
    expect(summary.salesPaisa).toBe(rupeesToPaisa(1150))
    expect(summary.expectedCashPaisa).toBe(rupeesToPaisa(1000))
    expect(summary.taxPaisa).toBe(rupeesToPaisa(150))
  })
})
