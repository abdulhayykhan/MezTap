import { describe, expect, it } from 'vitest'
import {
  calculateBill,
  discountNeedsManagerPin,
  discountPaisa,
  lineTotalPaisa,
  splitEqually,
  subtotalPaisa,
} from '../lib/billing'
import { closingVariance, daySummary, localDateKey } from '../lib/hisaab'
import { bpsOf, formatRs, rupeesToPaisa } from '../lib/money'
import { openOrderForTable } from '../lib/orders'
import { blendedTaxBps, clampTaxBps, TAX_PRESETS, taxBpsForMethod } from '../lib/tax'
import { csvCell, exportJsonText, ordersCsvText, paymentsCsvText } from '../services/export'
import { normalizeExtractedRows, parseBulkMenu } from '../services/extraction'
import { normalizeWhatsAppPhone, receiptBytes, whatsappReceiptLink, wrapReceiptLine } from '../services/printing'
import { emptyOutlet, emptyState } from '../store/seed'
import type { AppState, Expense, Order, OrderLine, Payment, PaymentMethod } from '../types'

function line(overrides: Partial<OrderLine> = {}): OrderLine {
  return {
    id: 'line-1',
    itemId: 'item-1',
    name: 'Zinger Burger',
    variantName: '',
    unitPricePaisa: rupeesToPaisa(450),
    qty: 1,
    modifiers: [],
    note: '',
    station: 'kitchen',
    kitchenStatus: 'served',
    sentAt: null,
    round: 1,
    ...overrides,
  }
}

function order(overrides: Partial<Order> = {}): Order {
  return {
    id: 'order-1',
    number: 1,
    type: 'dine-in',
    tableId: 'table-1',
    customerName: '',
    customerPhone: '',
    address: '',
    status: 'paid',
    lines: [line()],
    discount: null,
    serviceChargeOn: false,
    note: '',
    createdAt: new Date(2026, 11, 22, 12, 0).toISOString(),
    createdBy: 'staff-1',
    billedAt: new Date(2026, 11, 22, 12, 30).toISOString(),
    billedTotals: null,
    voidedAt: null,
    voidReason: '',
    mergedFromTableIds: [],
    splitGroupId: null,
    ...overrides,
  }
}

function payment(overrides: Partial<Payment> = {}): Payment {
  return {
    id: 'payment-1',
    orderId: 'order-1',
    method: 'cash',
    amountPaisa: rupeesToPaisa(450),
    tenderedPaisa: rupeesToPaisa(450),
    customerName: '',
    kind: 'payment',
    linkedPaymentId: null,
    createdAt: new Date(2026, 11, 22, 12, 30).toISOString(),
    createdBy: 'staff-1',
    ...overrides,
  }
}

function expense(overrides: Partial<Expense> = {}): Expense {
  return {
    id: 'expense-1',
    category: 'Doodh',
    amountPaisa: rupeesToPaisa(150),
    method: 'cash',
    note: '',
    createdAt: new Date(2026, 11, 22, 13, 0).toISOString(),
    createdBy: 'staff-1',
    ...overrides,
  }
}

function stateWith(overrides: Partial<AppState> = {}): AppState {
  return { ...emptyState(), ...overrides }
}

describe('money', () => {
  it('converts rupees decimal safely', () => {
    expect(rupeesToPaisa(1.005)).toBe(101)
    expect(rupeesToPaisa(10.5)).toBe(1050)
    expect(rupeesToPaisa(0.1 + 0.2)).toBe(30)
    expect(rupeesToPaisa(-1.005)).toBe(-101)
    expect(rupeesToPaisa(Number.NaN)).toBe(0)
    expect(Object.is(rupeesToPaisa(-0.001), 0)).toBe(true)
  })

  it('shows paisa only when non-zero and never negative zero', () => {
    expect(formatRs(0)).toBe('Rs 0')
    expect(formatRs(-0)).toBe('Rs 0')
    expect(formatRs(-0.4)).toBe('Rs 0')
    expect(formatRs(45000)).toBe('Rs 450')
    expect(formatRs(1050)).toBe('Rs 10.50')
    expect(formatRs(1005)).toBe('Rs 10.05')
    expect(formatRs(125050)).toBe('Rs 1,250.50')
    expect(formatRs(-1050)).toBe('-Rs 10.50')
    expect(formatRs(-45000)).toBe('-Rs 450')
  })

  it('bpsOf never goes negative', () => {
    expect(bpsOf(100000, 1500)).toBe(15000)
    expect(bpsOf(100000, -1500)).toBe(0)
    expect(bpsOf(-100000, 1500)).toBe(0)
    expect(bpsOf(100000, Number.NaN)).toBe(0)
  })
})

describe('tax', () => {
  it('Karachi preset: cash and udhaar at cash rate, digital lower', () => {
    const karachi = TAX_PRESETS.find((p) => p.city === 'Karachi')
    const outlet = { ...emptyOutlet(), taxCashBps: karachi?.taxCashBps ?? 0, taxDigitalBps: karachi?.taxDigitalBps ?? 0 }
    expect(taxBpsForMethod(outlet, 'cash')).toBe(1500)
    expect(taxBpsForMethod(outlet, 'udhaar')).toBe(1500)
    expect(taxBpsForMethod(outlet, 'jazzcash')).toBe(800)
    expect(taxBpsForMethod(outlet, 'easypaisa')).toBe(800)
    expect(taxBpsForMethod(outlet, 'raast')).toBe(800)
    expect(taxBpsForMethod(outlet, 'card')).toBe(800)
  })

  it('Lahore preset: cash 16 percent, digital 8 percent', () => {
    const lahore = TAX_PRESETS.find((p) => p.city === 'Lahore')
    const outlet = { ...emptyOutlet(), taxCashBps: lahore?.taxCashBps ?? 0, taxDigitalBps: lahore?.taxDigitalBps ?? 0 }
    expect(taxBpsForMethod(outlet, 'cash')).toBe(1600)
    expect(taxBpsForMethod(outlet, 'jazzcash')).toBe(800)
  })

  it('zero and disabled tax bill at zero', () => {
    const zero = { ...emptyOutlet(), taxCashBps: 0, taxDigitalBps: 0 }
    expect(taxBpsForMethod(zero, 'cash')).toBe(0)
    expect(taxBpsForMethod(zero, 'card')).toBe(0)
    const disabled = { ...emptyOutlet(), taxEnabled: false }
    expect(taxBpsForMethod(disabled, 'cash')).toBe(0)
    expect(blendedTaxBps(disabled, [{ method: 'cash', amountPaisa: 1000 }])).toBe(0)
  })

  it('clamps outlet rates to 0 to 10000 bps', () => {
    expect(clampTaxBps(-500)).toBe(0)
    expect(clampTaxBps(25000)).toBe(10000)
    expect(clampTaxBps(Number.NaN)).toBe(0)
    const outlet = { ...emptyOutlet(), taxCashBps: 99999, taxDigitalBps: -100 }
    expect(taxBpsForMethod(outlet, 'cash')).toBe(10000)
    expect(taxBpsForMethod(outlet, 'card')).toBe(0)
  })

  it('blended rate weights parts and ignores negative parts', () => {
    const outlet = emptyOutlet()
    expect(
      blendedTaxBps(outlet, [
        { method: 'cash', amountPaisa: rupeesToPaisa(500) },
        { method: 'jazzcash', amountPaisa: rupeesToPaisa(500) },
      ]),
    ).toBe(1150)
    expect(
      blendedTaxBps(outlet, [
        { method: 'cash', amountPaisa: rupeesToPaisa(500) },
        { method: 'jazzcash', amountPaisa: -rupeesToPaisa(500) },
      ]),
    ).toBe(1500)
    expect(blendedTaxBps(outlet, [])).toBe(1500)
    expect(blendedTaxBps(outlet, [{ method: 'udhaar', amountPaisa: 1000 }])).toBe(1500)
  })
})

describe('billing', () => {
  it('line total floors unit plus modifiers at zero', () => {
    const reduced = line({ modifiers: [{ name: 'Deal off', priceDeltaPaisa: -rupeesToPaisa(100) }] })
    expect(lineTotalPaisa(reduced)).toBe(rupeesToPaisa(350))
    const wiped = line({ qty: 3, modifiers: [{ name: 'Free', priceDeltaPaisa: -rupeesToPaisa(999) }] })
    expect(lineTotalPaisa(wiped)).toBe(0)
    expect(subtotalPaisa([wiped, line()])).toBe(rupeesToPaisa(450))
  })

  it('clamps percent and amount discounts', () => {
    const subtotal = rupeesToPaisa(1000)
    expect(discountPaisa(subtotal, { type: 'percent', value: 150, byStaffId: '', reason: '' })).toBe(subtotal)
    expect(discountPaisa(subtotal, { type: 'percent', value: -10, byStaffId: '', reason: '' })).toBe(0)
    expect(discountPaisa(subtotal, { type: 'percent', value: Number.NaN, byStaffId: '', reason: '' })).toBe(0)
    expect(discountPaisa(subtotal, { type: 'amount', value: rupeesToPaisa(5000), byStaffId: '', reason: '' })).toBe(subtotal)
    expect(discountPaisa(subtotal, { type: 'amount', value: -500, byStaffId: '', reason: '' })).toBe(0)
    expect(discountPaisa(0, { type: 'percent', value: 10, byStaffId: '', reason: '' })).toBe(0)
  })

  it('bill totals never go negative with extreme discount and rates', () => {
    const totals = calculateBill({
      lines: [line()],
      discount: { type: 'percent', value: 500, byStaffId: '', reason: '' },
      serviceChargeBps: -500,
      serviceChargeOn: true,
      taxBps: -1500,
    })
    expect(totals.discountPaisa).toBe(totals.subtotalPaisa)
    expect(totals.serviceChargePaisa).toBe(0)
    expect(totals.taxPaisa).toBe(0)
    expect(totals.totalPaisa).toBe(0)
  })

  it('discount PIN boundary: exactly at limit is fine, one paisa over needs PIN', () => {
    const subtotal = rupeesToPaisa(1000)
    expect(discountNeedsManagerPin({ type: 'percent', value: 10, byStaffId: '', reason: '' }, subtotal, 1000)).toBe(false)
    expect(
      discountNeedsManagerPin({ type: 'amount', value: rupeesToPaisa(100), byStaffId: '', reason: '' }, subtotal, 1000),
    ).toBe(false)
    expect(
      discountNeedsManagerPin({ type: 'amount', value: rupeesToPaisa(100) + 1, byStaffId: '', reason: '' }, subtotal, 1000),
    ).toBe(true)
    expect(discountNeedsManagerPin(null, subtotal, 1000)).toBe(false)
    expect(discountNeedsManagerPin({ type: 'percent', value: 50, byStaffId: '', reason: '' }, 0, 1000)).toBe(false)
  })

  it('split always sums to the total, including negative totals', () => {
    for (const [total, people] of [
      [100001, 3],
      [100000, 4],
      [1, 3],
      [0, 3],
      [-100, 3],
      [-1, 3],
      [-100001, 7],
    ] as const) {
      const shares = splitEqually(total, people)
      expect(shares).toHaveLength(people)
      expect(shares.reduce((a, b) => a + b, 0)).toBe(total)
    }
    expect(splitEqually(5000, 1)).toEqual([5000])
    expect(splitEqually(5000, 0)).toEqual([5000])
    expect(splitEqually(Number.NaN, 3)).toEqual([0, 0, 0])
  })
})

describe('orders', () => {
  it('openOrderForTable returns the earliest active order', () => {
    const later = order({ id: 'later', status: 'open', createdAt: new Date(2026, 11, 22, 13, 0).toISOString() })
    const earlier = order({ id: 'earlier', status: 'held', createdAt: new Date(2026, 11, 22, 11, 0).toISOString() })
    const paid = order({ id: 'paid', status: 'paid', createdAt: new Date(2026, 11, 22, 10, 0).toISOString() })
    const state = stateWith({ orders: [later, paid, earlier] })
    expect(openOrderForTable(state, 'table-1')?.id).toBe('earlier')
    expect(openOrderForTable(state, 'table-9')).toBeUndefined()
  })
})

describe('hisaab', () => {
  it('closing variance is counted minus expected', () => {
    expect(closingVariance(rupeesToPaisa(5000), rupeesToPaisa(4900))).toBe(-rupeesToPaisa(100))
    expect(closingVariance(rupeesToPaisa(5000), rupeesToPaisa(5100))).toBe(rupeesToPaisa(100))
    expect(closingVariance(0, 0)).toBe(0)
  })

  it('uses the billedTotals snapshot over recomputation', () => {
    const snapshotOrder = order({
      lines: [line({ unitPricePaisa: rupeesToPaisa(1000) })],
      billedTotals: {
        subtotalPaisa: rupeesToPaisa(1000),
        discountPaisa: rupeesToPaisa(100),
        serviceChargePaisa: 0,
        taxPaisa: rupeesToPaisa(72),
        totalPaisa: rupeesToPaisa(972),
        taxBps: 800,
        serviceChargeBps: 0,
      },
    })
    const state = stateWith({ orders: [snapshotOrder], payments: [payment({ amountPaisa: rupeesToPaisa(972) })] })
    const summary = daySummary(state, '2026-12-22')
    expect(summary.salesPaisa).toBe(rupeesToPaisa(972))
    expect(summary.discountPaisa).toBe(rupeesToPaisa(100))
    expect(summary.taxPaisa).toBe(rupeesToPaisa(72))
    expect(summary.byType['dine-in']).toBe(rupeesToPaisa(972))
  })

  it('falls back to recomputation without a snapshot', () => {
    const state = stateWith({
      orders: [order({ lines: [line({ unitPricePaisa: rupeesToPaisa(1000) })] })],
      payments: [payment({ amountPaisa: rupeesToPaisa(1150) })],
    })
    const summary = daySummary(state, '2026-12-22')
    expect(summary.salesPaisa).toBe(rupeesToPaisa(1150))
    expect(summary.taxPaisa).toBe(rupeesToPaisa(150))
  })

  it('expected cash subtracts only cash-method expenses', () => {
    const oldExpense = expense({
      id: 'expense-old',
      amountPaisa: rupeesToPaisa(50),
      method: undefined as unknown as PaymentMethod,
    })
    const state = stateWith({
      orders: [order()],
      payments: [
        payment({ id: 'p-cash', method: 'cash', amountPaisa: rupeesToPaisa(1000) }),
        payment({ id: 'p-wallet', method: 'jazzcash', amountPaisa: rupeesToPaisa(500) }),
      ],
      expenses: [
        expense({ id: 'e-cash', method: 'cash', amountPaisa: rupeesToPaisa(150) }),
        expense({ id: 'e-wallet', method: 'jazzcash', amountPaisa: rupeesToPaisa(200) }),
        expense({ id: 'e-card', method: 'card', amountPaisa: rupeesToPaisa(300) }),
        oldExpense,
      ],
    })
    const summary = daySummary(state, '2026-12-22')
    expect(summary.expensesPaisa).toBe(rupeesToPaisa(700))
    expect(summary.expectedCashPaisa).toBe(rupeesToPaisa(1000 - 150 - 50))
    expect(summary.netCashPaisa).toBe(summary.expectedCashPaisa)
  })

  it('top items exclude cancelled lines and voids count by voidedAt', () => {
    const paidOrder = order({
      lines: [
        line({ id: 'l1', name: 'Chai', qty: 2 }),
        line({ id: 'l2', name: 'Cancelled Karahi', qty: 9, kitchenStatus: 'cancelled' }),
      ],
    })
    const voidedToday = order({
      id: 'void-1',
      status: 'void',
      createdAt: new Date(2026, 11, 21, 12, 0).toISOString(),
      billedAt: null,
      voidedAt: new Date(2026, 11, 22, 15, 0).toISOString(),
    })
    const voidedYesterday = order({
      id: 'void-2',
      status: 'void',
      createdAt: new Date(2026, 11, 22, 12, 0).toISOString(),
      billedAt: null,
      voidedAt: new Date(2026, 11, 21, 15, 0).toISOString(),
    })
    const legacyVoid = order({
      id: 'void-3',
      status: 'void',
      createdAt: new Date(2026, 11, 22, 16, 0).toISOString(),
      billedAt: null,
      voidedAt: null,
    })
    const state = stateWith({ orders: [paidOrder, voidedToday, voidedYesterday, legacyVoid] })
    const summary = daySummary(state, '2026-12-22')
    expect(summary.topItems).toEqual([{ name: 'Chai', qty: 2 }])
    expect(summary.voidCount).toBe(2)
  })

  it('day boundaries use the local calendar date', () => {
    const lateNight = new Date(2026, 11, 22, 23, 30).toISOString()
    expect(localDateKey(lateNight)).toBe('2026-12-22')
    expect(localDateKey('not-a-date')).toBe('')
    const state = stateWith({
      orders: [order({ billedAt: lateNight })],
      payments: [payment({ createdAt: lateNight, amountPaisa: rupeesToPaisa(100) })],
    })
    expect(daySummary(state, '2026-12-22').orderCount).toBe(1)
    expect(daySummary(state, '2026-12-22').byMethod.cash).toBe(rupeesToPaisa(100))
    expect(daySummary(state, '2026-12-23').orderCount).toBe(0)
  })
})

describe('extraction', () => {
  it('parses thousands separators, Rs forms, /- and decimal paisa', () => {
    const rows = parseBulkMenu(
      [
        'Family Deal 1,250',
        'Zinger Burger Rs.450',
        'Club Sandwich Rs 420',
        'Doodh Patti Chai 250/-',
        'Mint Margarita 250 /-',
        'Special Karahi 1,250.50',
        'Cold Drink, 100',
        'Masala Fries - 250',
        '- Chicken Roll: 320',
      ].join('\n'),
      'Menu',
    )
    expect(rows.map((r) => [r.name, r.priceRupees])).toEqual([
      ['Family Deal', 1250],
      ['Zinger Burger', 450],
      ['Club Sandwich', 420],
      ['Doodh Patti Chai', 250],
      ['Mint Margarita', 250],
      ['Special Karahi', 1250.5],
      ['Cold Drink', 100],
      ['Masala Fries', 250],
      ['Chicken Roll', 320],
    ])
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
  })

  it('keeps priceless lines at zero, drops price-only lines, cleans names', () => {
    const rows = parseBulkMenu('  Zinger   Burger  \nRs.450\n450\nBurger450\n', 'Burgers')
    expect(rows.map((r) => [r.name, r.priceRupees, r.category])).toEqual([
      ['Zinger Burger', 0, 'Burgers'],
      ['Burger450', 0, 'Burgers'],
    ])
    expect(rows[0].confidence).toBeLessThan(1)
  })

  it('normalizes provider rows safely', () => {
    const rows = normalizeExtractedRows([
      { name: '  Zinger   Burger ', category: 42, priceRupees: '1,250.50', confidence: Number.NaN },
      { name: 'Chai', category: ' Chai and Drinks ', priceRupees: 'Rs.120', confidence: 1.7 },
      { name: 'Roll', category: null, priceRupees: -50, confidence: -0.2 },
      { name: 123, category: 'Menu', priceRupees: 100, confidence: 0.9 },
      null,
      'junk',
      { name: '   ', priceRupees: 100 },
    ])
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({ name: 'Zinger Burger', category: 'Menu', priceRupees: 1250.5, confidence: 0.5 })
    expect(rows[1]).toMatchObject({ name: 'Chai', category: 'Chai and Drinks', priceRupees: 120, confidence: 1 })
    expect(rows[2]).toMatchObject({ name: 'Roll', category: 'Menu', priceRupees: 0, confidence: 0 })
    expect(new Set(rows.map((r) => r.id)).size).toBe(3)
    expect(normalizeExtractedRows('not-an-array')).toEqual([])
  })
})

describe('export', () => {
  it('orders CSV excludes cancelled lines from items and subtotal', () => {
    const state = stateWith({
      tables: [{ id: 'table-1', name: 'Table 1', billRequested: false, reserved: false }],
      orders: [
        order({
          lines: [
            line({ id: 'l1', name: 'Chai', qty: 2, unitPricePaisa: rupeesToPaisa(120) }),
            line({ id: 'l2', name: 'Karahi', qty: 1, unitPricePaisa: rupeesToPaisa(950), kitchenStatus: 'cancelled' }),
          ],
        }),
      ],
    })
    const csv = ordersCsvText(state)
    expect(csv).toContain('2 x Chai')
    expect(csv).not.toContain('Karahi')
    expect(csv.trimEnd().endsWith(',240')).toBe(true)
  })

  it('neutralises formula injection and quotes carriage returns', () => {
    expect(csvCell('=2+2')).toBe("'=2+2")
    expect(csvCell('+cmd')).toBe("'+cmd")
    expect(csvCell('-cmd')).toBe("'-cmd")
    expect(csvCell('@cmd')).toBe("'@cmd")
    expect(csvCell('\t=cmd')).toBe('"\'\t=cmd"')
    expect(csvCell('Ali\rAhmed')).toBe('"Ali\rAhmed"')
    expect(csvCell('Ali, Ahmed')).toBe('"Ali, Ahmed"')
    expect(csvCell(-500)).toBe('-500')
    const state = stateWith({
      payments: [payment({ customerName: '=HYPERLINK("x")' })],
    })
    expect(paymentsCsvText(state)).toContain("'=HYPERLINK")
  })

  it('JSON export strips PIN material including inside outbox payloads', () => {
    const state = stateWith({
      staff: [{ id: 's1', name: 'Owner', role: 'owner', pinSalt: 'salt-value', pinHash: 'hash-value', active: true }],
      outbox: [
        {
          id: 'o1',
          entity: 'staff',
          entityId: 's1',
          op: 'upsert',
          payload: { staff: [{ id: 's1', pinHash: 'hash-value', nested: { pinSalt: 'salt-value' } }] },
          at: new Date(2026, 11, 22).toISOString(),
          status: 'pending',
          attempts: 0,
        },
      ],
    })
    const json = exportJsonText(state)
    expect(json).not.toContain('pinHash')
    expect(json).not.toContain('pinSalt')
    expect(json).not.toContain('hash-value')
    expect(json).not.toContain('salt-value')
    expect(json).toContain('Owner')
  })
})

describe('printing and WhatsApp', () => {
  it('normalizes Pakistani mobile forms', () => {
    const expected = '923001234567'
    for (const input of [
      '0300 1234567',
      '03001234567',
      '+92 300 1234567',
      '+923001234567',
      '0092 300 1234567',
      '923001234567',
      '3001234567',
      '0300-1234567',
    ]) {
      expect(normalizeWhatsAppPhone(input)).toBe(expected)
    }
  })

  it('returns null for empty or unusable numbers', () => {
    for (const input of ['', '   ', null, undefined, '12345', '042 35712345', '0300 123', 'abcdefghij']) {
      expect(normalizeWhatsAppPhone(input)).toBeNull()
    }
    expect(whatsappReceiptLink('', 'hello')).toBeNull()
    expect(whatsappReceiptLink('0300 1234567', 'Total Rs 450')).toBe(
      'https://wa.me/923001234567?text=Total%20Rs%20450',
    )
  })

  it('wraps long receipt lines and keeps the price together', () => {
    const wrapped = wrapReceiptLine('2 x Extra Large Chicken Zinger Burger With Cheese  Rs 1,250', 32)
    expect(wrapped.length).toBeGreaterThan(1)
    for (const part of wrapped) expect(part.length).toBeLessThanOrEqual(32)
    expect(wrapped.some((part) => part.includes('Rs 1,250'))).toBe(true)
    expect(wrapped.join(' ')).toContain('Zinger')
    expect(wrapReceiptLine('-'.repeat(48), 32)).toEqual(['-'.repeat(32)])
    const bytes = receiptBytes(['2 x Extra Large Chicken Zinger Burger With Cheese  Rs 1,250'], 58)
    const text = new TextDecoder().decode(bytes)
    expect(text).toContain('Rs 1,250')
    for (const part of text.split('\n')) expect(part.length).toBeLessThanOrEqual(34)
  })
})
