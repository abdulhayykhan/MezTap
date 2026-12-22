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

/** Simple in-memory rate limit: 5 wrong tries locks PIN entry for 60 seconds. */
export class PinRateLimiter {
  private failures = 0
  private lockedUntil = 0

  get locked(): boolean {
    return Date.now() < this.lockedUntil
  }

  recordFailure(): void {
    this.failures += 1
    if (this.failures >= 5) {
      this.lockedUntil = Date.now() + 60000
      this.failures = 0
    }
  }

  recordSuccess(): void {
    this.failures = 0
    this.lockedUntil = 0
  }
}
