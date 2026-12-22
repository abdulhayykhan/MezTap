/** Staff PINs are stored only as salted SHA-256 hashes, never in plain text. */
export function newSalt(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function verifyPin(pin: string, salt: string, expectedHash: string): Promise<boolean> {
  return (await hashPin(pin, salt)) === expectedHash
}

const LIMITER_STORAGE_KEY = 'meztap-pin-limiter'
const MAX_FAILURES = 5
const LOCK_MS = 60000

interface LimiterSnapshot {
  failures: number
  lockedUntil: number
}

function readSnapshot(): LimiterSnapshot | null {
  try {
    if (typeof localStorage === 'undefined') return null
    const raw = localStorage.getItem(LIMITER_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<LimiterSnapshot>
    const failures = typeof parsed.failures === 'number' && Number.isFinite(parsed.failures) ? parsed.failures : 0
    const lockedUntil =
      typeof parsed.lockedUntil === 'number' && Number.isFinite(parsed.lockedUntil) ? parsed.lockedUntil : 0
    return { failures: Math.max(0, failures), lockedUntil: Math.max(0, lockedUntil) }
  } catch {
    return null
  }
}

/**
 * PIN rate limit: 5 wrong tries locks PIN entry for 60 seconds.
 * Failures and the lock persist in localStorage, so a page reload or a
 * second limiter instance (sign-in screen, manager sheet) cannot reset
 * the count. Every operation re-reads storage first, which keeps separate
 * instances in step. Storage failures fall back to memory only.
 */
export class PinRateLimiter {
  private failures = 0
  private lockedUntil = 0
  private storageBroken = false

  constructor() {
    this.reload()
  }

  private reload(): void {
    if (this.storageBroken) return
    const snapshot = readSnapshot()
    if (!snapshot) return
    this.failures = snapshot.failures
    this.lockedUntil = snapshot.lockedUntil
  }

  private persist(): void {
    try {
      if (typeof localStorage === 'undefined') return
      const snapshot: LimiterSnapshot = { failures: this.failures, lockedUntil: this.lockedUntil }
      localStorage.setItem(LIMITER_STORAGE_KEY, JSON.stringify(snapshot))
    } catch {
      // Private mode or full storage: keep limiting from memory and stop
      // re-reading, so a stale stored value cannot undo newer failures.
      this.storageBroken = true
    }
  }

  get locked(): boolean {
    this.reload()
    return Date.now() < this.lockedUntil
  }

  get failureCount(): number {
    this.reload()
    return this.failures
  }

  get lockedUntilMs(): number {
    this.reload()
    return this.lockedUntil
  }

  recordFailure(): void {
    this.reload()
    this.failures += 1
    if (this.failures >= MAX_FAILURES) {
      this.lockedUntil = Date.now() + LOCK_MS
      this.failures = 0
    }
    this.persist()
  }

  recordSuccess(): void {
    this.failures = 0
    this.lockedUntil = 0
    this.persist()
  }
}

let sharedLimiter: PinRateLimiter | null = null

/** One shared limiter for sign-in and the manager PIN sheet. */
export function getPinLimiter(): PinRateLimiter {
  sharedLimiter ??= new PinRateLimiter()
  return sharedLimiter
}
