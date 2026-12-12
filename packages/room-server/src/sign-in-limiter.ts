/**
 * Slows password guessing, on the players' port and the admin one: so many wrong passwords from one key, then a wait.
 * Kept in memory, so a restart clears it. The key is the caller's: an address as the limits count it
 * (`client-address.ts`), or on the admin port a browser an admin has used before (`admin/known-device.ts`).
 */

export const SIGN_IN_TRIES = 10;
export const SIGN_IN_WINDOW_MS = 15 * 60_000;
/** Keys remembered at once; past it the oldest are forgotten, so a flood of addresses cannot hold memory. */
const MAX_KEYS = 10_000;

export class SignInLimiter {
  private readonly tries = new Map<string, { count: number; since: number }>();

  /** Counts a try and returns 0, or how long to wait when the key has none left. */
  take(key: string, now: number): number {
    const held = this.tries.get(key);
    if (!held || now - held.since >= SIGN_IN_WINDOW_MS) {
      this.tries.delete(key);
      if (this.tries.size >= MAX_KEYS) this.tries.delete(this.tries.keys().next().value!);
      this.tries.set(key, { count: 1, since: now });
      return 0;
    }
    if (held.count >= SIGN_IN_TRIES) return held.since + SIGN_IN_WINDOW_MS - now;
    held.count += 1;
    return 0;
  }

  /**
   * Gives back one try that was not a wrong password. Only that one: if a good sign-in cleared the rest, anyone with an
   * account could guess at someone else's for ever by signing in as themselves now and then.
   */
  giveBack(key: string): void {
    const held = this.tries.get(key);
    if (held && held.count > 0) held.count -= 1;
  }
}
