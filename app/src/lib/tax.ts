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

export function taxBpsForMethod(outlet: Outlet, method: PaymentMethod): number {
  if (!outlet.taxEnabled) return 0
  return DIGITAL_METHODS.includes(method) ? outlet.taxDigitalBps : outlet.taxCashBps
}

/**
 * Blended tax rate for split payments, weighted by the amount paid
 * through digital methods versus cash-like methods.
 */
export function blendedTaxBps(outlet: Outlet, parts: { method: PaymentMethod; amountPaisa: number }[]): number {
  if (!outlet.taxEnabled) return 0
  const total = parts.reduce((sum, p) => sum + p.amountPaisa, 0)
  if (total <= 0) return outlet.taxCashBps
  const weighted = parts.reduce((sum, p) => sum + taxBpsForMethod(outlet, p.method) * p.amountPaisa, 0)
  return Math.round(weighted / total)
}
