import { describe, expect, it } from 'vitest'
import { calculateBill, discountNeedsManagerPin, splitEqually, subtotalPaisa } from '../lib/billing'
import { formatRs, rupeesToPaisa } from '../lib/money'
import { blendedTaxBps, taxBpsForMethod } from '../lib/tax'
import { emptyOutlet } from '../store/seed'
import type { OrderLine } from '../types'

function line(priceRupees: number, qty = 1): OrderLine {
  return {
    id: `line-${priceRupees}-${qty}`,
    itemId: 'item',
    name: 'Item',
    variantName: '',
    unitPricePaisa: rupeesToPaisa(priceRupees),
    qty,
    modifiers: [{ name: 'Extra cheese', priceDeltaPaisa: rupeesToPaisa(80) }],
    note: '',
    station: 'kitchen',
    kitchenStatus: 'new',
    sentAt: null,
    round: 1,
  }
}

describe('money', () => {
  it('stores rupees as integer paisa and formats whole rupees without decimals', () => {
    expect(rupeesToPaisa(450)).toBe(45000)
    expect(formatRs(45000)).toBe('Rs 450')
    expect(formatRs(125000)).toBe('Rs 1,250')
    expect(formatRs(1050)).toBe('Rs 10.50')
  })
})

describe('billing', () => {
  it('adds modifiers and quantity into the subtotal', () => {
    expect(subtotalPaisa([line(450, 2)])).toBe(rupeesToPaisa(1060))
  })

  it('applies discount, then service charge, then tax', () => {
    const totals = calculateBill({
      lines: [line(920)],
      discount: { type: 'percent', value: 10, byStaffId: 's', reason: '' },
      serviceChargeBps: 500,
      serviceChargeOn: true,
      taxBps: 1500,
    })
    // subtotal 1000, discount 100, service 45, tax 15 percent of 945 = 141.75
    expect(totals.subtotalPaisa).toBe(100000)
    expect(totals.discountPaisa).toBe(10000)
    expect(totals.serviceChargePaisa).toBe(4500)
    expect(totals.taxPaisa).toBe(14175)
    expect(totals.totalPaisa).toBe(108675)
  })

  it('zero tax outlet bills with no tax', () => {
    const outlet = { ...emptyOutlet(), taxEnabled: false }
    expect(taxBpsForMethod(outlet, 'cash')).toBe(0)
    const totals = calculateBill({ lines: [line(420)], discount: null, serviceChargeBps: 0, serviceChargeOn: false, taxBps: 0 })
    expect(totals.taxPaisa).toBe(0)
    expect(totals.totalPaisa).toBe(rupeesToPaisa(500))
  })

  it('discount above the counter limit needs a manager PIN', () => {
    const subtotal = rupeesToPaisa(1000)
    expect(discountNeedsManagerPin({ type: 'percent', value: 10, byStaffId: '', reason: '' }, subtotal, 1000)).toBe(false)
    expect(discountNeedsManagerPin({ type: 'percent', value: 11, byStaffId: '', reason: '' }, subtotal, 1000)).toBe(true)
    expect(discountNeedsManagerPin({ type: 'amount', value: rupeesToPaisa(150), byStaffId: '', reason: '' }, subtotal, 1000)).toBe(true)
  })

  it('equal split always sums back to the total', () => {
    const shares = splitEqually(100001, 3)
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100001)
    expect(shares).toHaveLength(3)
  })
})

describe('tax by payment method', () => {
  it('Sindh preset: cash 15 percent, digital 8 percent', () => {
    const outlet = emptyOutlet()
    expect(taxBpsForMethod(outlet, 'cash')).toBe(1500)
    expect(taxBpsForMethod(outlet, 'jazzcash')).toBe(800)
    expect(taxBpsForMethod(outlet, 'card')).toBe(800)
  })

  it('blended rate weights split payments', () => {
    const outlet = emptyOutlet()
    const blended = blendedTaxBps(outlet, [
      { method: 'cash', amountPaisa: rupeesToPaisa(500) },
      { method: 'jazzcash', amountPaisa: rupeesToPaisa(500) },
    ])
    expect(blended).toBe(1150)
  })
})
