export function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const nowIso = (): string => new Date().toISOString()
export const todayKey = (d = new Date()): string => d.toISOString().slice(0, 10)
export const isToday = (iso: string): boolean => iso.slice(0, 10) === todayKey()

export function elapsedMinutes(iso: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000))
}
