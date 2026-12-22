import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuditEntry, MenuItem, Order, OrderLine, Staff } from '../types'
import { dateKey, isToday, nowIso, todayKey } from '../lib/ids'
import { getPinLimiter, PinRateLimiter } from '../lib/pin'
import { normalizeLoadedState, saveState } from '../store/db'
import { enqueue, makeEntry, markSent, pendingEntries, pruneOutbox } from '../store/outbox'
import { demoState, emptyState } from '../store/seed'
import { applyUpdate, createStateHolder } from '../store/state'
import { LocalOnlyAdapter } from '../store/sync'

function makeLine(id: string, name: string): OrderLine {
  return {
    id,
    itemId: `item-${id}`,
    name,
    variantName: '',
    unitPricePaisa: 45000,
    qty: 1,
    modifiers: [],
    note: '',
    station: 'kitchen',
    kitchenStatus: 'new',
    sentAt: null,
    round: 1,
  }
}

function makeOrder(id: string): Order {
  return {
    id,
    number: 1,
    type: 'dine-in',
    tableId: null,
    customerName: '',
    customerPhone: '',
    address: '',
    status: 'open',
    lines: [],
    discount: null,
    serviceChargeOn: false,
    note: '',
    createdAt: nowIso(),
    createdBy: 'staff-1',
    billedAt: null,
    billedTotals: null,
    voidedAt: null,
    voidReason: '',
    mergedFromTableIds: [],
    splitGroupId: null,
  }
}

function makeStaff(id: string, name: string): Staff {
  return { id, name, role: 'owner', pinSalt: 'salt', pinHash: 'hash', active: true }
}

function makeItem(id: string, categoryId: string, name: string): MenuItem {
  return {
    id,
    categoryId,
    name,
    pricePaisa: 45000,
    station: 'kitchen',
    available: true,
    version: 1,
    variants: [],
    modifiers: [],
    isDeal: false,
    dealNote: '',
  }
}

describe('sequential updates in the same tick', () => {
  it('two synchronous updates both apply, add to order style', () => {
    const holder = createStateHolder(emptyState())
    holder.update((draft) => {
      draft.orders = [makeOrder('order-1')]
    })
    holder.update((draft) => {
      draft.orders[0].lines.push(makeLine('line-1', 'Zinger Burger'))
    })
    holder.update((draft) => {
      draft.orders[0].lines.push(makeLine('line-2', 'Doodh Patti Chai'))
      draft.orders[0].lines[0].qty = 2
    })
    expect(holder.current.orders).toHaveLength(1)
    expect(holder.current.orders[0].lines.map((line) => line.name)).toEqual(['Zinger Burger', 'Doodh Patti Chai'])
    expect(holder.current.orders[0].lines[0].qty).toBe(2)
  })

  it('update then audit keeps the mutation and the audit entry', () => {
    const holder = createStateHolder(emptyState())
    const order = makeOrder('order-1')
    holder.update(
      (draft) => {
        draft.orders = [order]
      },
      { entity: 'orders', entityId: order.id, op: 'append', payload: order },
    )
    const entry: AuditEntry = {
      id: 'audit-1',
      at: nowIso(),
      byStaffId: 'staff-1',
      action: 'order.created',
      detail: 'Order 1 created',
      reason: '',
    }
    holder.audit(entry)
    expect(holder.current.orders).toHaveLength(1)
    expect(holder.current.audit).toHaveLength(1)
    expect(holder.current.audit[0].id).toBe('audit-1')
    expect(pendingEntries(holder.current.outbox).map((e) => e.entity)).toEqual(['orders', 'audit_entries'])
  })

  it('setup sequence of menu save, staff save, and step advance all persist', () => {
    const holder = createStateHolder(emptyState())
    holder.update((draft) => {
      draft.outlet.name = 'Test Cafe'
      draft.categories = [{ id: 'cat-1', name: 'Burgers and Rolls', station: 'kitchen', sort: 1 }]
      draft.items = [makeItem('item-1', 'cat-1', 'Zinger Burger')]
      draft.setupStep = 1
    })
    holder.update((draft) => {
      draft.staff = [makeStaff('staff-1', 'Owner One')]
      draft.setupStep = 2
    })
    holder.update((draft) => {
      draft.tables = [{ id: 'table-1', name: 'T1', billRequested: false, reserved: false }]
      draft.setupStep = 3
      draft.setupComplete = true
    })
    expect(holder.current.outlet.name).toBe('Test Cafe')
    expect(holder.current.categories).toHaveLength(1)
    expect(holder.current.items).toHaveLength(1)
    expect(holder.current.staff.map((s) => s.name)).toEqual(['Owner One'])
    expect(holder.current.tables).toHaveLength(1)
    expect(holder.current.setupStep).toBe(3)
    expect(holder.current.setupComplete).toBe(true)
  })

  it('applyUpdate chains without losing earlier mutations', () => {
    let state = emptyState()
    state = applyUpdate(state, (draft) => {
      draft.setupStep = 1
    })
    state = applyUpdate(state, (draft) => {
      draft.staff = [makeStaff('staff-1', 'Owner One')]
    })
    expect(state.setupStep).toBe(1)
    expect(state.staff).toHaveLength(1)
  })
})

describe('local calendar dates', () => {
  it('uses the local date at 00:30, not the UTC date', () => {
    const localEarlyMorning = new Date(2026, 0, 2, 0, 30)
    expect(todayKey(localEarlyMorning)).toBe('2026-01-02')
    expect(dateKey(localEarlyMorning.toISOString())).toBe('2026-01-02')
    expect(isToday(localEarlyMorning.toISOString(), localEarlyMorning)).toBe(true)
  })

  it('late evening local time is still the same local day', () => {
    const localLateEvening = new Date(2026, 0, 2, 23, 45)
    expect(dateKey(localLateEvening.toISOString())).toBe('2026-01-02')
    expect(isToday(new Date(2026, 0, 1, 23, 45).toISOString(), localLateEvening)).toBe(false)
  })

  it('invalid timestamps have no date key and are not today', () => {
    expect(dateKey('not-a-date')).toBe('')
    expect(isToday('not-a-date')).toBe(false)
  })
})

describe('loading saved state', () => {
  it('migrates missing fields with defaults', () => {
    const loaded = normalizeLoadedState({
      setupComplete: true,
      outlet: { id: 'outlet-1', name: 'Test Cafe' },
      orders: [{ id: 'order-1' }],
      expenses: [{ id: 'expense-1', category: 'Doodh', amountPaisa: 15000 }],
    })
    expect(loaded).not.toBeNull()
    expect(loaded?.isDemo).toBe(false)
    expect(loaded?.orders[0].billedTotals).toBeNull()
    expect(loaded?.orders[0].voidedAt).toBeNull()
    expect(loaded?.orders[0].lines).toEqual([])
    expect(loaded?.expenses[0].method).toBe('cash')
    expect(loaded?.staff).toEqual([])
    expect(loaded?.outbox).toEqual([])
    expect(loaded?.outlet.paymentMethods.length).toBeGreaterThan(0)
    expect(loaded?.lastSyncAt).toBeNull()
  })

  it('keeps values that are already present', () => {
    const state = emptyState()
    state.isDemo = true
    state.setupComplete = true
    const loaded = normalizeLoadedState(state)
    expect(loaded?.isDemo).toBe(true)
    expect(loaded?.setupComplete).toBe(true)
    expect(loaded?.outlet.id).toBe(state.outlet.id)
  })

  it('rejects unusable shapes instead of crashing', () => {
    expect(normalizeLoadedState(null)).toBeNull()
    expect(normalizeLoadedState('state')).toBeNull()
    expect(normalizeLoadedState({ setupComplete: true })).toBeNull()
    expect(normalizeLoadedState({ setupComplete: 'yes', outlet: {} })).toBeNull()
    expect(normalizeLoadedState({ setupComplete: true, outlet: {}, orders: {} })).toBeNull()
  })

  it('saveState reports success or failure as a boolean', async () => {
    const result = await saveState(emptyState())
    expect(typeof result).toBe('boolean')
  })
})

describe('outbox dedupe and pruning', () => {
  it('dedupes a pending logical duplicate with a different entry id', () => {
    const first = makeEntry('orders', 'order-1', 'append', { id: 'order-1', total: 100 })
    const retry = makeEntry('orders', 'order-1', 'append', { total: 100, id: 'order-1' })
    expect(enqueue(enqueue([], first), retry)).toHaveLength(1)
  })

  it('still queues a changed payload or a different entity id', () => {
    const first = makeEntry('orders', 'order-1', 'upsert', { id: 'order-1', total: 100 })
    const changed = makeEntry('orders', 'order-1', 'upsert', { id: 'order-1', total: 200 })
    const other = makeEntry('orders', 'order-2', 'upsert', { id: 'order-1', total: 100 })
    const entries = enqueue(enqueue(enqueue([], first), changed), other)
    expect(entries).toHaveLength(3)
  })

  it('prune with keep 0 drops finished entries and keeps pending ones', () => {
    const sent = { ...makeEntry('orders', 'order-1', 'append', {}), status: 'sent' as const }
    const pending = makeEntry('orders', 'order-2', 'append', {})
    expect(pruneOutbox([sent, pending], 0).map((e) => e.id)).toEqual([pending.id])
  })

  it('prune preserves chronological order', () => {
    const a = { ...makeEntry('orders', 'a', 'append', {}), status: 'sent' as const }
    const b = makeEntry('orders', 'b', 'append', {})
    const c = { ...makeEntry('orders', 'c', 'append', {}), status: 'sent' as const }
    const d = makeEntry('orders', 'd', 'append', {})
    expect(pruneOutbox([a, b, c, d], 1).map((e) => e.entityId)).toEqual(['b', 'c', 'd'])
    expect(pruneOutbox([a, b, c, d], 10).map((e) => e.entityId)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('local mode sends nothing, so entries stay pending for later sync', async () => {
    const entry = makeEntry('orders', 'order-1', 'append', { id: 'order-1' })
    const entries = enqueue([], entry)
    const result = await new LocalOnlyAdapter().push(entries)
    expect(result).toEqual({ sentIds: [], mode: 'local' })
    expect(pendingEntries(entries)).toHaveLength(1)
    expect(markSent(entries, result.sentIds)[0].status).toBe('pending')
  })
})

describe('PIN rate limiter', () => {
  beforeEach(() => {
    const data = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        data.set(key, value)
      },
      removeItem: (key: string) => {
        data.delete(key)
      },
    })
  })

  afterEach(() => {
    getPinLimiter().recordSuccess()
    vi.unstubAllGlobals()
  })

  it('persists failures across instances and locks on the fifth', () => {
    const signIn = new PinRateLimiter()
    signIn.recordFailure()
    signIn.recordFailure()
    signIn.recordFailure()
    signIn.recordFailure()
    const managerSheet = new PinRateLimiter()
    expect(managerSheet.failureCount).toBe(4)
    expect(managerSheet.locked).toBe(false)
    managerSheet.recordFailure()
    expect(managerSheet.locked).toBe(true)
    expect(managerSheet.lockedUntilMs).toBeGreaterThan(Date.now())
    const afterReload = new PinRateLimiter()
    expect(afterReload.locked).toBe(true)
    afterReload.recordSuccess()
    expect(signIn.locked).toBe(false)
    expect(signIn.failureCount).toBe(0)
  })

  it('getPinLimiter returns one shared instance', () => {
    getPinLimiter().recordSuccess()
    const first = getPinLimiter()
    first.recordFailure()
    expect(getPinLimiter()).toBe(first)
    expect(getPinLimiter().failureCount).toBe(1)
  })
})

describe('demo seed modifiers', () => {
  it('only burger, roll, and sandwich items carry cheese and spice modifiers', async () => {
    const state = await demoState()
    const byName = new Map(state.items.map((item) => [item.name, item]))
    for (const name of ['Zinger Burger', 'Chicken Roll', 'Club Sandwich']) {
      expect(byName.get(name)?.modifiers.map((m) => m.name)).toContain('Extra cheese')
    }
    for (const name of ['Chicken Biryani', 'Chicken Karahi Half', 'Daal Fry', 'Naan', 'Masala Fries']) {
      expect(byName.get(name)?.modifiers).toEqual([])
    }
  })
})
