import { openDB, type IDBPDatabase } from 'idb'
import type { AppState } from '../types'

const DB_NAME = 'meztap'
const STORE = 'kv'
const STATE_KEY = 'app-state-v1'

let dbPromise: Promise<IDBPDatabase> | null = null

function db(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, 1, {
      upgrade(database) {
        if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE)
      },
    })
  }
  return dbPromise
}

export async function loadState(): Promise<AppState | null> {
  try {
    const database = await db()
    const value = (await database.get(STORE, STATE_KEY)) as AppState | undefined
    return value ?? null
  } catch {
    return null
  }
}

export async function saveState(state: AppState): Promise<void> {
  try {
    const database = await db()
    await database.put(STORE, state, STATE_KEY)
  } catch {
    // Storage failure must never block billing. State stays in memory.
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
