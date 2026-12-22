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

/** Local-only mode: everything stays on this device, billing never waits. */
export class LocalOnlyAdapter implements SyncAdapter {
  readonly mode = 'local' as const
  async push(): Promise<SyncResult> {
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

export function createSyncAdapter(): SyncAdapter {
  const url = (import.meta.env.VITE_SUPABASE_URL ?? import.meta.env.NEXT_PUBLIC_SUPABASE_URL) as string | undefined
  const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) as
    | string
    | undefined
  const outletId = import.meta.env.VITE_OUTLET_ID as string | undefined
  if (url && anonKey && outletId) return new SupabaseAdapter(url, anonKey, outletId)
  return new LocalOnlyAdapter()
}
