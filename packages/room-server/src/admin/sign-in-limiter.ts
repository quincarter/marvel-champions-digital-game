/**
 * Slows password guessing on the admin port: so many wrong passwords from one network address, then a wait. Kept in
 * memory, so a restart clears it. The address is the connection's own unless `ADMIN_TRUST_PROXY` is on, since anyone who
 * reaches the port directly could make `X-Forwarded-For` up; else everyone behind a proxy or in Docker shares one
 * allowance. A browser an admin has used before has its own (`known-device.ts`).
 */

import { countedAddress } from "../client-address.js";

export const SIGN_IN_TRIES = 10;
export const SIGN_IN_WINDOW_MS = 15 * 60_000;
/** Addresses remembered at once; past it the oldest are forgotten, so a flood of addresses cannot hold memory. */
const MAX_ADDRESSES = 10_000;

export class SignInLimiter {
  private readonly tries = new Map<string, { count: number; since: number }>();

  /** Counts a try and returns 0, or how long to wait when the address has none left. */
  take(from: string, now: number): number {
    const address = countedAddress(from);
    const held = this.tries.get(address);
    if (!held || now - held.since >= SIGN_IN_WINDOW_MS) {
      this.tries.delete(address);
      if (this.tries.size >= MAX_ADDRESSES) this.tries.delete(this.tries.keys().next().value!);
      this.tries.set(address, { count: 1, since: now });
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
  giveBack(from: string): void {
    const held = this.tries.get(countedAddress(from));
    if (held && held.count > 0) held.count -= 1;
  }
}
