/** Money is always integer paisa. UI shows Rs with no decimals. */
export const rupeesToPaisa = (rupees: number): number => Math.round(rupees * 100)
export const paisaToRupees = (paisa: number): number => paisa / 100

export function formatRs(paisa: number): string {
  const sign = paisa < 0 ? '-' : ''
  const rupees = Math.round(Math.abs(paisa) / 100)
  return `${sign}Rs ${rupees.toLocaleString('en-PK')}`
}

/** Basis points of an amount, rounded to the nearest paisa. */
export function bpsOf(amountPaisa: number, bps: number): number {
  return Math.round((amountPaisa * bps) / 10000)
}

export const percentToBps = (percent: number): number => Math.round(percent * 100)
export const bpsToPercent = (bps: number): number => bps / 100
