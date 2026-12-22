/** Money is always integer paisa. UI shows Rs, with paisa only when non-zero. */

/**
 * Convert rupees to integer paisa, decimal safe.
 * Binary floats store 1.005 as slightly less than 1.005, so a plain
 * Math.round(1.005 * 100) gives 100. A tiny signed epsilon restores the
 * half-up result a person typing 1.005 expects: 101 paisa.
 */
export function rupeesToPaisa(rupees: number): number {
  if (!Number.isFinite(rupees)) return 0
  const paisa = rupees * 100
  const epsilon = paisa >= 0 ? 1e-9 : -1e-9
  const rounded = Math.round(paisa + epsilon)
  return rounded === 0 ? 0 : rounded
}

export const paisaToRupees = (paisa: number): number => (Number.isFinite(paisa) ? paisa / 100 : 0)

/**
 * Format integer paisa as Rs. Whole rupees show no decimals (Rs 450).
 * Non-zero paisa shows two decimals (Rs 10.50, Rs 10.05).
 * Negative zero is impossible: -0 and sub-paisa negatives show Rs 0.
 */
export function formatRs(paisa: number): string {
  const safe = Number.isFinite(paisa) ? Math.round(paisa) : 0
  if (safe === 0) return 'Rs 0'
  const sign = safe < 0 ? '-' : ''
  const absolute = Math.abs(safe)
  const rupees = Math.floor(absolute / 100)
  const remainder = absolute % 100
  const rupeesText = rupees.toLocaleString('en-PK')
  if (remainder === 0) return `${sign}Rs ${rupeesText}`
  return `${sign}Rs ${rupeesText}.${String(remainder).padStart(2, '0')}`
}

/**
 * Basis points of an amount, rounded to the nearest paisa.
 * Tax and service charge are never negative, so a negative rate or a
 * negative base clamps to zero instead of producing a negative charge.
 */
export function bpsOf(amountPaisa: number, bps: number): number {
  if (!Number.isFinite(amountPaisa) || !Number.isFinite(bps)) return 0
  const base = Math.max(0, amountPaisa)
  const rate = Math.max(0, bps)
  return Math.round((base * rate) / 10000)
}

export const percentToBps = (percent: number): number =>
  Number.isFinite(percent) ? Math.round(percent * 100) : 0

export const bpsToPercent = (bps: number): number => (Number.isFinite(bps) ? bps / 100 : 0)
