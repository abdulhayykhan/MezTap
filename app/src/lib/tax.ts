import type { Outlet, PaymentMethod } from '../types'

export interface TaxPreset {
  city: string
  province: string
  taxCashBps: number
  taxDigitalBps: number
  note: string
}

/**
 * Presets checked December 2026. Rates must be re-verified with SRB and PRA
 * sources at launch and stay configurable per outlet, never hard-coded.
 */
export const TAX_PRESETS: TaxPreset[] = [
  { city: 'Karachi', province: 'Sindh', taxCashBps: 1500, taxDigitalBps: 800, note: 'Sindh: 15 percent cash, 8 percent digital. Re-verify with SRB at launch.' },
  { city: 'Hyderabad', province: 'Sindh', taxCashBps: 1500, taxDigitalBps: 800, note: 'Sindh: 15 percent cash, 8 percent digital. Re-verify with SRB at launch.' },
  { city: 'Lahore', province: 'Punjab', taxCashBps: 1600, taxDigitalBps: 800, note: 'Punjab: 16 percent cash, 8 percent digital. Re-verify with PRA at launch.' },
  { city: 'Islamabad', province: 'Federal', taxCashBps: 0, taxDigitalBps: 0, note: 'Set the rate your outlet actually charges. Zero is allowed.' },
  { city: 'Other', province: 'Custom', taxCashBps: 0, taxDigitalBps: 0, note: 'Set cash and digital rates manually. Zero is allowed.' },
]

export const DIGITAL_METHODS: PaymentMethod[] = ['card', 'jazzcash', 'easypaisa', 'raast']

/** Outlet tax rates are clamped to 0 to 100 percent (0 to 10000 bps). */
export function clampTaxBps(bps: number): number {
  if (!Number.isFinite(bps)) return 0
  return Math.min(10000, Math.max(0, Math.round(bps)))
}

/**
 * Tax rate for one payment method.
 * Digital methods use the digital rate. Cash and udhaar use the cash rate:
 * udhaar is credit settled later, usually in cash, so it is taxed at the
 * cash rate at bill time rather than guessed as digital.
 */
export function taxBpsForMethod(outlet: Outlet, method: PaymentMethod): number {
  if (!outlet.taxEnabled) return 0
  return clampTaxBps(DIGITAL_METHODS.includes(method) ? outlet.taxDigitalBps : outlet.taxCashBps)
}

/**
 * Blended tax rate for split payments, weighted by the amount paid
 * through digital methods versus cash-like methods.
 *
 * Approximation note: the parts are amounts actually paid, which already
 * include tax, while the exact weight would be each part's pre-tax share.
 * Weighting by post-tax amounts is circular, but the error is small
 * because both parts share the same pre-tax base. Callers that need an
 * exact split should solve per part instead of using this blended rate.
 * Negative part amounts are ignored.
 */
export function blendedTaxBps(outlet: Outlet, parts: { method: PaymentMethod; amountPaisa: number }[]): number {
  if (!outlet.taxEnabled) return 0
  const usable = parts.filter((p) => Number.isFinite(p.amountPaisa) && p.amountPaisa > 0)
  const total = usable.reduce((sum, p) => sum + p.amountPaisa, 0)
  if (total <= 0) return clampTaxBps(outlet.taxCashBps)
  const weighted = usable.reduce((sum, p) => sum + taxBpsForMethod(outlet, p.method) * p.amountPaisa, 0)
  return clampTaxBps(weighted / total)
}
