import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppState, AuditEntry, Staff } from '../types'
import { loadState, saveState } from './db'
import { emptyState } from './seed'
import { enqueue, makeEntry, markSent, pendingEntries, pruneOutbox, recordAttempt } from './outbox'
import { createSyncAdapter } from './sync'
import { newId, nowIso } from '../lib/ids'

export interface OutboxInput {
  entity: string
  entityId: string
  op: 'upsert' | 'append'
  payload: unknown
}

interface Store {
  readonly state: AppState
  readonly ready: boolean
  readonly staff: Staff | null
  readonly online: boolean
  readonly syncMode: 'local' | 'supabase'
  readonly pendingCount: number
  /** True when the latest save to this device failed. Billing continues in memory. */
  readonly saveError: boolean
  /** True when saved data could not be loaded. Nothing is overwritten until the user acts. */
  readonly loadError: boolean
  setStaff: (staff: Staff | null) => void
  update: (mutator: (draft: AppState) => void, outbox?: OutboxInput) => void
  replaceState: (next: AppState) => void
  audit: (action: string, detail: string, reason?: string) => void
  syncNow: () => Promise<void>
}

const StoreContext = createContext<Store | null>(null)

/** Apply one mutation to a cloned draft, queueing its outbox entry if given. */
export function applyUpdate(
  current: AppState,
  mutator: (draft: AppState) => void,
  outbox?: OutboxInput,
): AppState {
  const draft: AppState = structuredClone(current)
  mutator(draft)
  if (outbox) {
    draft.outbox = pruneOutbox(enqueue(draft.outbox, makeEntry(outbox.entity, outbox.entityId, outbox.op, outbox.payload)))
  }
  return draft
}

/** Prepend an audit entry and queue it for sync, keeping the newest 1000. */
export function applyAudit(current: AppState, entry: AuditEntry): AppState {
  return applyUpdate(
    current,
    (draft) => {
      draft.audit = [entry, ...draft.audit].slice(0, 1000)
    },
    { entity: 'audit_entries', entityId: entry.id, op: 'append', payload: entry },
  )
}

export interface StateHolder {
  readonly current: AppState
  update: (mutator: (draft: AppState) => void, outbox?: OutboxInput) => AppState
  audit: (entry: AuditEntry) => AppState
  replace: (next: AppState) => AppState
}

/**
 * Synchronous holder for the current state. Every update advances `current`
 * immediately, before React re-renders, so two updates in the same tick
 * (add to order then audit, or the setup sequence of menu save, staff save,
 * step advance) each build on the previous one instead of clobbering it.
 */
export function createStateHolder(initial: AppState): StateHolder {
  let current = initial
  return {
    get current() {
      return current
    },
    update(mutator, outbox) {
      current = applyUpdate(current, mutator, outbox)
      return current
    },
    audit(entry) {
      current = applyAudit(current, entry)
      return current
    },
    replace(next) {
      current = next
      return current
    },
  }
}

export function StoreProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [holder] = useState<StateHolder>(() => createStateHolder(emptyState()))
  const [state, setState] = useState<AppState>(() => holder.current)
  const [ready, setReady] = useState(false)
  const [staff, setStaff] = useState<Staff | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [saveError, setSaveError] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const adapter = useMemo(() => createSyncAdapter(), [])

  const loadSettledRef = useRef(false)
  const persistBlockedRef = useRef(true)
  const userActedRef = useRef(false)
  const saveSeqRef = useRef(0)
  const syncingRef = useRef(false)
  const syncQueuedRef = useRef(false)
  const syncTimerRef = useRef<number | null>(null)
  const syncNowRef = useRef<(() => Promise<void>) | null>(null)

  const persist = useCallback((next: AppState) => {
    if (persistBlockedRef.current) return
    saveSeqRef.current += 1
    const seq = saveSeqRef.current
    saveState(next)
      .then((ok) => {
        if (seq === saveSeqRef.current) setSaveError(!ok)
      })
      .catch(() => {
        if (seq === saveSeqRef.current) setSaveError(true)
      })
  }, [])

  const commit = useCallback(
    (next: AppState, userAction: boolean) => {
      setState(next)
      if (userAction) {
        userActedRef.current = true
        // After a load failure, the first real user action is what allows
        // saving again. Internal sync bookkeeping never unblocks it, so a
        // failed load cannot overwrite the saved state on its own.
        if (loadSettledRef.current) persistBlockedRef.current = false
      }
      persist(next)
    },
    [persist],
  )

  const scheduleSync = useCallback(() => {
    if (adapter.mode !== 'supabase' || !navigator.onLine) return
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current)
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null
      void syncNowRef.current?.()
    }, 250)
  }, [adapter.mode])

  const update = useCallback<Store['update']>(
    (mutator, outbox) => {
      commit(holder.update(mutator, outbox), true)
      scheduleSync()
    },
    [holder, commit, scheduleSync],
  )

  const internalUpdate = useCallback(
    (mutator: (draft: AppState) => void) => {
      commit(holder.update(mutator), false)
    },
    [holder, commit],
  )

  const replaceState = useCallback(
    (next: AppState) => {
      setStaff(null)
      commit(holder.replace(next), true)
      scheduleSync()
    },
    [holder, commit, scheduleSync],
  )

  const audit = useCallback<Store['audit']>(
    (action, detail, reason = '') => {
      const entry: AuditEntry = {
        id: newId(),
        at: nowIso(),
        byStaffId: staff?.id ?? 'system',
        action,
        detail,
        reason,
      }
      commit(holder.audit(entry), true)
      scheduleSync()
    },
    [holder, commit, scheduleSync, staff],
  )

  const syncNow = useCallback(async () => {
    // Local mode: entries stay pending and lastSyncAt stays untouched, so
    // configuring Supabase later sends the whole backlog. Nothing is
    // marked local and no sync time is claimed.
    if (adapter.mode === 'local' || !navigator.onLine) return
    if (syncingRef.current) {
      syncQueuedRef.current = true
      return
    }
    const pending = pendingEntries(holder.current.outbox)
    if (pending.length === 0) return
    syncingRef.current = true
    try {
      const result = await adapter.push(pending)
      if (result.sentIds.length > 0) {
        internalUpdate((draft) => {
          draft.outbox = pruneOutbox(markSent(draft.outbox, result.sentIds))
          draft.lastSyncAt = nowIso()
        })
      }
    } catch {
      internalUpdate((draft) => {
        draft.outbox = recordAttempt(draft.outbox, pending.map((e) => e.id))
      })
    } finally {
      syncingRef.current = false
      if (syncQueuedRef.current) {
        syncQueuedRef.current = false
        void syncNowRef.current?.()
      }
    }
  }, [adapter, holder, internalUpdate])

  useEffect(() => {
    syncNowRef.current = syncNow
  }, [syncNow])

  useEffect(() => {
    let cancelled = false
    loadState()
      .then((saved) => {
        if (cancelled) return
        loadSettledRef.current = true
        persistBlockedRef.current = false
        if (saved && !userActedRef.current) {
          setState(holder.replace(saved))
        } else if (userActedRef.current) {
          persist(holder.current)
        }
        // Staff is never restored from storage. Every load starts signed
        // out and needs a PIN, so a shared counter phone cannot reopen
        // under the previous person.
        setReady(true)
      })
      .catch(() => {
        if (cancelled) return
        loadSettledRef.current = true
        setLoadError(true)
        setReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [holder, persist])

  useEffect(() => {
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (online && ready) void syncNow()
  }, [online, ready, syncNow])

  useEffect(
    () => () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current)
    },
    [],
  )

  const value = useMemo<Store>(
    () => ({
      state,
      ready,
      staff,
      online,
      syncMode: adapter.mode,
      pendingCount: pendingEntries(state.outbox).length,
      saveError,
      loadError,
      setStaff,
      update,
      replaceState,
      audit,
      syncNow,
    }),
    [state, ready, staff, online, adapter.mode, saveError, loadError, update, replaceState, audit, syncNow],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
