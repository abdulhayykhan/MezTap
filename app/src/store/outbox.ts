import type { OutboxEntry } from '../types'
import { newId, nowIso } from '../lib/ids'

export function makeEntry(entity: string, entityId: string, op: 'upsert' | 'append', payload: unknown): OutboxEntry {
  return { id: newId(), entity, entityId, op, payload, at: nowIso(), status: 'pending', attempts: 0 }
}

/** Enqueue with idempotency: the same entry id never enters twice. */
export function enqueue(entries: OutboxEntry[], entry: OutboxEntry): OutboxEntry[] {
  if (entries.some((e) => e.id === entry.id)) return entries
  return [...entries, entry]
}

export function pendingEntries(entries: OutboxEntry[]): OutboxEntry[] {
  return entries.filter((e) => e.status === 'pending')
}

export function markSent(entries: OutboxEntry[], ids: string[]): OutboxEntry[] {
  const sent = new Set(ids)
  return entries.map((e) => (sent.has(e.id) ? { ...e, status: 'sent' as const, attempts: e.attempts + 1 } : e))
}

export function markLocal(entries: OutboxEntry[]): OutboxEntry[] {
  return entries.map((e) => (e.status === 'pending' ? { ...e, status: 'local' as const } : e))
}

export function recordAttempt(entries: OutboxEntry[], ids: string[]): OutboxEntry[] {
  const tried = new Set(ids)
  return entries.map((e) => (tried.has(e.id) ? { ...e, attempts: e.attempts + 1 } : e))
}

/** Keep the queue bounded: sent and local entries older than the newest 500 are dropped. */
export function pruneOutbox(entries: OutboxEntry[], keep = 500): OutboxEntry[] {
  const pending = entries.filter((e) => e.status === 'pending')
  const done = entries.filter((e) => e.status !== 'pending')
  return [...done.slice(-keep), ...pending]
}
