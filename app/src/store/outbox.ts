import type { OutboxEntry } from '../types'
import { newId, nowIso } from '../lib/ids'

export function makeEntry(entity: string, entityId: string, op: 'upsert' | 'append', payload: unknown): OutboxEntry {
  return { id: newId(), entity, entityId, op, payload, at: nowIso(), status: 'pending', attempts: 0 }
}

/** Stable JSON with sorted object keys, so key order cannot defeat dedupe. */
function stableJson(value: unknown): string | null {
  try {
    return JSON.stringify(value, (_key, nested: unknown) => {
      if (nested === null || typeof nested !== 'object' || Array.isArray(nested)) return nested
      const record = nested as Record<string, unknown>
      const sorted: Record<string, unknown> = {}
      for (const key of Object.keys(record).sort((a, b) => a.localeCompare(b))) sorted[key] = record[key]
      return sorted
    }) ?? 'undefined'
  } catch {
    return null
  }
}

function isLogicalDuplicate(existing: OutboxEntry, entry: OutboxEntry): boolean {
  if (existing.status !== 'pending') return false
  if (existing.entity !== entry.entity) return false
  if (existing.entityId !== entry.entityId) return false
  if (existing.op !== entry.op) return false
  const existingJson = stableJson(existing.payload)
  if (existingJson === null) return false
  return existingJson === stableJson(entry.payload)
}

/**
 * Enqueue with idempotency: the same entry id never enters twice, and a
 * pending entry with the same entity, entity id, op, and identical payload
 * is not queued again. A different payload for the same entity still queues,
 * so real edits are never dropped.
 */
export function enqueue(entries: OutboxEntry[], entry: OutboxEntry): OutboxEntry[] {
  if (entries.some((e) => e.id === entry.id)) return entries
  if (entries.some((e) => isLogicalDuplicate(e, entry))) return entries
  return [...entries, entry]
}

export function pendingEntries(entries: OutboxEntry[]): OutboxEntry[] {
  return entries.filter((e) => e.status === 'pending')
}

export function markSent(entries: OutboxEntry[], ids: string[]): OutboxEntry[] {
  const sent = new Set(ids)
  return entries.map((e) => (sent.has(e.id) ? { ...e, status: 'sent' as const, attempts: e.attempts + 1 } : e))
}

/**
 * Retained for compatibility. Local-only mode must not call this: entries
 * stay pending so a later Supabase configuration sends the full backlog.
 */
export function markLocal(entries: OutboxEntry[]): OutboxEntry[] {
  return entries.map((e) => (e.status === 'pending' ? { ...e, status: 'local' as const } : e))
}

export function recordAttempt(entries: OutboxEntry[], ids: string[]): OutboxEntry[] {
  const tried = new Set(ids)
  return entries.map((e) => (tried.has(e.id) ? { ...e, attempts: e.attempts + 1 } : e))
}

/**
 * Keep the queue bounded: every pending entry stays, plus the newest `keep`
 * finished entries. Original chronological order is preserved, and keep = 0
 * drops every finished entry.
 */
export function pruneOutbox(entries: OutboxEntry[], keep = 500): OutboxEntry[] {
  const limit = Math.max(0, Math.floor(keep))
  const doneIndexes = entries.flatMap((e, index) => (e.status === 'pending' ? [] : [index]))
  const keptDone = new Set(limit === 0 ? [] : doneIndexes.slice(-limit))
  return entries.filter((e, index) => e.status === 'pending' || keptDone.has(index))
}
