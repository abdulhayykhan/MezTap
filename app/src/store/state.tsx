import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppState, AuditEntry, Staff } from '../types'
import { loadState, saveState } from './db'
import { emptyState } from './seed'
import { enqueue, makeEntry, markLocal, markSent, pendingEntries, pruneOutbox, recordAttempt } from './outbox'
import { createSyncAdapter } from './sync'
import { newId, nowIso } from '../lib/ids'

interface Store {
  state: AppState
  ready: boolean
  staff: Staff | null
  online: boolean
  syncMode: 'local' | 'supabase'
  pendingCount: number
  setStaff: (staff: Staff | null) => void
  update: (mutator: (draft: AppState) => void, outbox?: { entity: string; entityId: string; op: 'upsert' | 'append'; payload: unknown }) => void
  replaceState: (next: AppState) => void
  audit: (action: string, detail: string, reason?: string) => void
  syncNow: () => Promise<void>
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [state, setState] = useState<AppState>(() => emptyState())
  const [ready, setReady] = useState(false)
  const [staff, setStaff] = useState<Staff | null>(null)
  const [online, setOnline] = useState(() => navigator.onLine)
  const adapter = useMemo(() => createSyncAdapter(), [])
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  useEffect(() => {
    void loadState()
      .then((saved) => {
        if (saved) {
          setState(saved)
          const staffId = sessionStorage.getItem('meztap-staff-id')
          const found = saved.staff.find((s) => s.id === staffId && s.active)
          if (found) setStaff(found)
        }
        setReady(true)
      })
      .catch(() => {
        setReady(true)
      })
  }, [])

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

  const persist = useCallback((next: AppState) => {
    setState(next)
    void saveState(next)
  }, [])

  const update = useCallback<Store['update']>(
    (mutator, outbox) => {
      const draft: AppState = structuredClone(stateRef.current)
      mutator(draft)
      if (outbox) draft.outbox = pruneOutbox(enqueue(draft.outbox, makeEntry(outbox.entity, outbox.entityId, outbox.op, outbox.payload)))
      persist(draft)
    },
    [persist],
  )

  const replaceState = useCallback(
    (next: AppState) => {
      setStaff(null)
      sessionStorage.removeItem('meztap-staff-id')
      persist(next)
    },
    [persist],
  )

  const setStaffWithSession = useCallback((next: Staff | null) => {
    setStaff(next)
    if (next) sessionStorage.setItem('meztap-staff-id', next.id)
    else sessionStorage.removeItem('meztap-staff-id')
  }, [])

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
      update((draft) => {
        draft.audit = [entry, ...draft.audit].slice(0, 1000)
      }, { entity: 'audit_entries', entityId: entry.id, op: 'append', payload: entry })
    },
    [staff, update],
  )

  const syncNow = useCallback(async () => {
    const pending = pendingEntries(stateRef.current.outbox)
    if (adapter.mode === 'local') {
      if (pending.length > 0) {
        update((draft) => {
          draft.outbox = markLocal(draft.outbox)
          draft.lastSyncAt = nowIso()
        })
      }
      return
    }
    if (pending.length === 0 || !navigator.onLine) return
    try {
      const result = await adapter.push(pending)
      update((draft) => {
        draft.outbox = pruneOutbox(markSent(draft.outbox, result.sentIds))
        draft.lastSyncAt = nowIso()
      })
    } catch {
      update((draft) => {
        draft.outbox = recordAttempt(draft.outbox, pending.map((e) => e.id))
      })
    }
  }, [adapter, update])

  useEffect(() => {
    if (online && ready) void syncNow()
  }, [online, ready, syncNow])

  const value = useMemo<Store>(
    () => ({
      state,
      ready,
      staff,
      online,
      syncMode: adapter.mode,
      pendingCount: pendingEntries(state.outbox).length,
      setStaff: setStaffWithSession,
      update,
      replaceState,
      audit,
      syncNow,
    }),
    [state, ready, staff, online, adapter.mode, setStaffWithSession, update, replaceState, audit, syncNow],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
