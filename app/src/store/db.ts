import { openDB, type IDBPDatabase } from 'idb'
import type { AppState, Expense, Order, Outlet, PaymentMethod } from '../types'
import { emptyOutlet } from './seed'

const DB_NAME = 'meztap'
const STORE = 'kv'
const STATE_KEY = 'app-state-v1'

const ARRAY_KEYS = [
  'staff',
  'categories',
  'items',
  'tables',
  'orders',
  'payments',
  'expenses',
  'audit',
  'dayCloses',
  'outbox',
] as const

const PAYMENT_METHODS: PaymentMethod[] = ['cash', 'card', 'jazzcash', 'easypaisa', 'raast', 'udhaar']

let dbPromise: Promise<IDBPDatabase> | null = null

function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE)
      },
    })
    // A failed open must not poison every later save. Clear the cached
    // promise so the next call retries.
    dbPromise.catch(() => {
      dbPromise = null
    })
  }
  return dbPromise
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeOutlet(value: Record<string, unknown>): Outlet {
  const outlet = { ...emptyOutlet(), ...(value as Partial<Outlet>) }
  if (!Array.isArray(outlet.paymentMethods)) outlet.paymentMethods = [...emptyOutlet().paymentMethods]
  return outlet
}

function normalizeOrder(value: unknown): Order | null {
  if (!isRecord(value)) return null
  const order = value as Partial<Order>
  return {
    ...(order as Order),
    lines: Array.isArray(order.lines) ? order.lines : [],
    mergedFromTableIds: Array.isArray(order.mergedFromTableIds) ? order.mergedFromTableIds : [],
    billedTotals: order.billedTotals ?? null,
    voidedAt: order.voidedAt ?? null,
  }
}

function normalizeExpense(value: unknown): Expense | null {
  if (!isRecord(value)) return null
  const expense = value as Partial<Expense>
  const method = expense.method && PAYMENT_METHODS.includes(expense.method) ? expense.method : 'cash'
  return { ...(expense as Expense), method }
}

function compact<T>(values: (T | null)[]): T[] {
  return values.filter((value): value is T => value !== null)
}

/**
 * Validate a saved state minimally and migrate fields added after it was
 * written. Returns null when the shape is unusable (not an object, outlet
 * missing, setupComplete of the wrong type, or a collection that is not an
 * array), so the caller can surface a load error instead of crashing or
 * silently replacing real data with an empty state.
 */
export function normalizeLoadedState(value: unknown): AppState | null {
  if (!isRecord(value)) return null
  if (!isRecord(value.outlet)) return null
  if (value.setupComplete !== undefined && typeof value.setupComplete !== 'boolean') return null
  for (const key of ARRAY_KEYS) {
    if (value[key] !== undefined && !Array.isArray(value[key])) return null
  }

  const raw = value as Partial<AppState>
  const orders = compact((raw.orders ?? []).map(normalizeOrder))
  const expenses = compact((raw.expenses ?? []).map(normalizeExpense))
  const nextOrderNumber = Math.max(1, Math.floor(numberOr(raw.nextOrderNumber, orders.length + 1)))

  return {
    ...(raw as AppState),
    isDemo: typeof raw.isDemo === 'boolean' ? raw.isDemo : false,
    setupComplete: raw.setupComplete ?? false,
    setupStep: Math.max(0, Math.floor(numberOr(raw.setupStep, 0))),
    outlet: normalizeOutlet(value.outlet),
    staff: raw.staff ?? [],
    categories: raw.categories ?? [],
    items: raw.items ?? [],
    tables: raw.tables ?? [],
    orders,
    payments: raw.payments ?? [],
    expenses,
    audit: raw.audit ?? [],
    dayCloses: raw.dayCloses ?? [],
    outbox: raw.outbox ?? [],
    nextOrderNumber,
    menuVersion: Math.max(1, Math.floor(numberOr(raw.menuVersion, 1))),
    lastSyncAt: typeof raw.lastSyncAt === 'string' ? raw.lastSyncAt : null,
  }
}

/**
 * Load the saved state. Returns null only when nothing was ever saved.
 * Storage failures and damaged data throw, so the store can tell "first
 * run" apart from "real data could not be read" and avoid overwriting it.
 */
export async function loadState(): Promise<AppState | null> {
  const database = await db()
  const value: unknown = await database.get(STORE, STATE_KEY)
  if (value === undefined || value === null) return null
  const normalized = normalizeLoadedState(value)
  if (!normalized) throw new Error('Saved MezTap data could not be read')
  return normalized
}

/** Save the state. Resolves false on failure; billing continues in memory. */
export async function saveState(state: AppState): Promise<boolean> {
  try {
    const database = await db()
    await database.put(STORE, state, STATE_KEY)
    return true
  } catch {
    return false
  }
}

export async function clearState(): Promise<void> {
  try {
    const database = await db()
    await database.delete(STORE, STATE_KEY)
  } catch {
    // Nothing to clear.
  }
}
