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
export const todayKey = (d = new Date()): string => d.toISOString().slice(0, 10)
export const isToday = (iso: string): boolean => iso.slice(0, 10) === todayKey()

export function elapsedMinutes(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000))
}
