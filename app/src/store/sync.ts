import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { OutboxEntry } from '../types'

export interface SyncResult {
  sentIds: string[]
  mode: 'local' | 'supabase'
}

export interface SyncAdapter {
  readonly mode: 'local' | 'supabase'
  push(entries: OutboxEntry[]): Promise<SyncResult>
}

/**
 * Local-only mode: everything stays on this device, billing never waits.
 * Push reports nothing sent, so callers must leave entries pending and
 * must not stamp a sync time. The backlog goes out once Supabase is
 * configured.
 */
export class LocalOnlyAdapter implements SyncAdapter {
  readonly mode = 'local' as const
  async push(_entries: OutboxEntry[] = []): Promise<SyncResult> {
    return { sentIds: [], mode: 'local' }
  }
}

/**
 * Supabase adapter, ready to configure by environment variables.
 * It writes outbox entries into sync_events with the client UUID as the
 * primary key, so a retry can never create a duplicate.
 * No project is created by this code and no secret lives in the repo.
 */
export class SupabaseAdapter implements SyncAdapter {
  readonly mode = 'supabase' as const
  private readonly client: SupabaseClient
  private readonly outletId: string

  constructor(url: string, anonKey: string, outletId: string) {
    this.client = createClient(url, anonKey)
    this.outletId = outletId
  }

  async push(entries: OutboxEntry[]): Promise<SyncResult> {
    if (entries.length === 0) return { sentIds: [], mode: 'supabase' }
    const rows = entries.map((e) => ({
      id: e.id,
      outlet_id: this.outletId,
      entity: e.entity,
      entity_id: e.entityId,
      op: e.op,
      payload: e.payload as Record<string, unknown>,
      client_at: e.at,
    }))
    const { error } = await this.client.from('sync_events').upsert(rows, { onConflict: 'id', ignoreDuplicates: true })
    if (error) throw new Error(error.message)
    return { sentIds: entries.map((e) => e.id), mode: 'supabase' }
  }
}

function cleanEnv(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed === '' ? undefined : trimmed
}

export function createSyncAdapter(): SyncAdapter {
  const url = cleanEnv(import.meta.env.VITE_SUPABASE_URL) ?? cleanEnv(import.meta.env.NEXT_PUBLIC_SUPABASE_URL)
  const anonKey =
    cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY) ?? cleanEnv(import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const outletId = cleanEnv(import.meta.env.VITE_OUTLET_ID)
  if (url && anonKey && outletId) return new SupabaseAdapter(url, anonKey, outletId)
  return new LocalOnlyAdapter()
}
