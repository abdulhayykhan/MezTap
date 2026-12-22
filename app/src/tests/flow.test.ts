import { describe, expect, it } from 'vitest'
import { calculateBill } from '../lib/billing'
import { daySummary } from '../lib/hisaab'
import { newId, nowIso, todayKey } from '../lib/ids'
import { hashPin, newSalt, verifyPin } from '../lib/pin'
import { blendedTaxBps, taxBpsForMethod } from '../lib/tax'
import { demoState, emptyState } from '../store/seed'
import { applyUpdate, createStateHolder } from '../store/state'
import type { Order, Payment } from '../types'

function makeOrder(tableId: string, itemId: string): Order {
  return {
    id: newId(),
    number: 1,
    type: 'dine-in',
    tableId,
    customerName: '',
    customerPhone: '',
    address: '',
    status: 'open',
    lines: [
      {
        id: newId(),
        itemId,
        name: 'Zinger Burger',
        variantName: 'Regular',
        unitPricePaisa: 45000,
        qty: 2,
        modifiers: [{ name: 'Extra cheese', priceDeltaPaisa: 8000 }],
        note: '',
        station: 'kitchen',
        kitchenStatus: 'new',
        sentAt: nowIso(),
        round: 1,
      },
      {
        id: newId(),
        itemId: 'chai',
        name: 'Doodh Patti Chai',
        variantName: '',
        unitPricePaisa: 12000,
        qty: 2,
        modifiers: [],
        note: '',
        station: 'chai',
        kitchenStatus: 'new',
        sentAt: nowIso(),
        round: 1,
      },
    ],
    discount: null,
    serviceChargeOn: true,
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

describe('order to kitchen to bill to pay flow', () => {
  it('adds an item to a new order in one update and keeps it', async () => {
    const state = await demoState()
    const holder = createStateHolder(state)
    const table = state.tables[0]
    const item = state.items.find((i) => i.name === 'Doodh Patti Chai')
    expect(item).toBeTruthy()
    const order = makeOrder(table.id, item?.id ?? '')
    holder.update((draft) => {
      draft.orders = [order, ...draft.orders]
    })
    holder.update((draft) => {
      const found = draft.orders.find((o) => o.id === order.id)
      if (found) found.lines[0].qty += 1
    })
    const saved = holder.current.orders.find((o) => o.id === order.id)
    expect(saved?.lines).toHaveLength(2)
    expect(saved?.lines[0].qty).toBe(3)
  })

  it('kitchen rounds advance independently', async () => {
    const state = await demoState()
    const order = makeOrder(state.tables[0].id, state.items[0].id)
    order.lines.push({ ...order.lines[0], id: newId(), round: 2, kitchenStatus: 'new' })
    const next = applyUpdate({ ...state, orders: [order] }, (draft) => {
      for (const line of draft.orders[0].lines) {
        if (line.round === 1) line.kitchenStatus = 'ready'
      }
    })
    expect(next.orders[0].lines.filter((l) => l.round === 1).every((l) => l.kitchenStatus === 'ready')).toBe(true)
    expect(next.orders[0].lines.find((l) => l.round === 2)?.kitchenStatus).toBe('new')
  })

  it('digital full payment gets digital tax and hisaab agrees with collected', async () => {
    const state = await demoState()
    const order = makeOrder(state.tables[0].id, state.items[0].id)
    const taxBps = taxBpsForMethod(state.outlet, 'jazzcash')
    expect(taxBps).toBe(800)
    const totals = calculateBill({
      lines: order.lines,
      discount: null,
      serviceChargeBps: state.outlet.serviceChargeBps,
      serviceChargeOn: true,
      taxBps,
    })
    const payment: Payment = {
      id: newId(),
      orderId: order.id,
      method: 'jazzcash',
      amountPaisa: totals.totalPaisa,
      tenderedPaisa: totals.totalPaisa,
      customerName: '',
      kind: 'payment',
      linkedPaymentId: null,
      createdAt: nowIso(),
      createdBy: 'staff-1',
    }
    const paid: Order = {
      ...order,
      status: 'paid',
      billedAt: nowIso(),
      billedTotals: { ...totals, taxBps, serviceChargeBps: state.outlet.serviceChargeBps },
    }
    const summary = daySummary({ ...state, orders: [paid], payments: [payment] })
    expect(summary.salesPaisa).toBe(totals.totalPaisa)
    expect(summary.byMethod.jazzcash).toBe(totals.totalPaisa)
    expect(summary.taxPaisa).toBe(totals.taxPaisa)
    expect(blendedTaxBps(state.outlet, [payment])).toBe(800)
  })
})

describe('setup to sign-in', () => {
  it('staff saved in setup sequence persist and PIN verifies', async () => {
    const salt = newSalt()
    const pinHash = await hashPin('4321', salt)
    const holder = createStateHolder(emptyState())
    holder.update((draft) => {
      draft.outlet.name = 'Test Cafe'
      draft.setupStep = 1
    })
    holder.update((draft) => {
      draft.staff = [{ id: newId(), name: 'Owner One', role: 'owner', pinSalt: salt, pinHash, active: true }]
      draft.tables = [{ id: newId(), name: 'T1', billRequested: false, reserved: false }]
      draft.setupStep = 4
    })
    holder.update((draft) => {
      draft.setupComplete = true
    })
    expect(holder.current.staff).toHaveLength(1)
    expect(holder.current.setupComplete).toBe(true)
    const staff = holder.current.staff[0]
    await expect(verifyPin('4321', staff.pinSalt, staff.pinHash)).resolves.toBe(true)
    await expect(verifyPin('0000', staff.pinSalt, staff.pinHash)).resolves.toBe(false)
  })
})

describe('price edit and day close lock', () => {
  it('price edit updates display price and versions together', async () => {
    const state = await demoState()
    const zinger = state.items.find((i) => i.name === 'Zinger Burger')
    expect(zinger?.pricePaisa).toBe(45000)
    const next = applyUpdate(state, (draft) => {
      const item = draft.items.find((i) => i.id === zinger?.id)
      if (item) {
        item.pricePaisa = 46000
        item.version += 1
      }
      draft.menuVersion += 1
    })
    const edited = next.items.find((i) => i.id === zinger?.id)
    expect(edited?.pricePaisa).toBe(46000)
    expect(edited?.version).toBe((zinger?.version ?? 1) + 1)
    expect(next.menuVersion).toBe(state.menuVersion + 1)
  })

  it('closed day is locked until reopened', async () => {
    const state = await demoState()
    const close = {
      id: newId(),
      date: todayKey(),
      expectedCashPaisa: 100000,
      countedCashPaisa: 100000,
      variancePaisa: 0,
      closedBy: 'staff-1',
      closedAt: nowIso(),
      reopenedBy: null,
      reopenedAt: null,
      reopenReason: '',
    }
    const closed = applyUpdate(state, (draft) => {
      draft.dayCloses = [close, ...draft.dayCloses]
    })
    const locked = closed.dayCloses.find((c) => c.date === todayKey() && !c.reopenedAt)
    expect(locked).toBeTruthy()
    const reopened = applyUpdate(closed, (draft) => {
      const found = draft.dayCloses.find((c) => c.id === close.id)
      if (found) {
        found.reopenedBy = 'staff-1'
        found.reopenedAt = nowIso()
        found.reopenReason = 'Late bill'
      }
    })
    expect(reopened.dayCloses.find((c) => c.date === todayKey() && !c.reopenedAt)).toBeUndefined()
  })
})
