export function newId(): string {
  const cryptoApi: Crypto | undefined = typeof crypto === 'undefined' ? undefined : crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  if (!cryptoApi) throw new Error('Secure random source is not available')
  const bytes = new Uint8Array(16)
  cryptoApi.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export const nowIso = (): string => new Date().toISOString()

function pad2(value: number): string {
  return String(value).padStart(2, '0')
}

/**
 * Local calendar date key (YYYY-MM-DD) for a Date, in the device timezone.
 * A cafe day ends at local midnight, so this must never use UTC: at 00:30
 * in Karachi the UTC date is still yesterday.
 */
export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** Local calendar date key for an ISO timestamp. Empty string if invalid. */
export function dateKey(iso: string | Date): string {
  const date = iso instanceof Date ? iso : new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return todayKey(date)
}

export function isToday(iso: string, now: Date = new Date()): boolean {
  const key = dateKey(iso)
  return key !== '' && key === todayKey(now)
}

export function elapsedMinutes(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000))
}
