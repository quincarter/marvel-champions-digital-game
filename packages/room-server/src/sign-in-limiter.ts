/**
 * Slows password guessing, on the players' port and the admin one: so many wrong passwords from one key, then a wait.
 * Kept in memory, so a restart clears it. The key is the caller's: an address as the limits count it (`clientKey` in
 * `@mc/sync-worker`), or on the admin port a browser an admin has used before (`admin/known-device.ts`).
 *
 * One IPv6 user can be given a whole /48, which is 65,536 of the /64 networks a key stands for. So each /48 has a wider
 * allowance too, or such a user would have no limit at all.
 */

export const SIGN_IN_TRIES = 10;
export const SIGN_IN_TRIES_PER_BLOCK = 100;
export const SIGN_IN_WINDOW_MS = 15 * 60_000;
/** Keys remembered at once; past it the oldest are forgotten, so a flood of addresses cannot hold memory. */
const MAX_KEYS = 10_000;

class Allowance {
  readonly #tries = new Map<string, { count: number; since: number }>();
  readonly #most: number;

  constructor(most: number) {
    this.#most = most;
  }

  /** How long until `key` has a try again; 0 when it has one now. */
  wait(key: string, now: number): number {
    const held = this.#tries.get(key);
    return held && held.count >= this.#most ? Math.max(0, held.since + SIGN_IN_WINDOW_MS - now) : 0;
  }

  count(key: string, now: number): void {
    const held = this.#tries.get(key);
    if (held && now - held.since < SIGN_IN_WINDOW_MS) {
      held.count += 1;
      return;
    }
    this.#tries.delete(key);
    if (this.#tries.size >= MAX_KEYS) this.#tries.delete(this.#tries.keys().next().value!);
    this.#tries.set(key, { count: 1, since: now });
  }

  giveBack(key: string): void {
    const held = this.#tries.get(key);
    if (held && held.count > 0) held.count -= 1;
  }
}

/** The /48 of an IPv6 key (`v6:` and four groups), or null for any other. */
const blockOf = (key: string): string | null => /^(v6:[^:]+:[^:]+:[^:]+):[^:]+$/.exec(key)?.[1] ?? null;

export class SignInLimiter {
  readonly #keys = new Allowance(SIGN_IN_TRIES);
  readonly #blocks = new Allowance(SIGN_IN_TRIES_PER_BLOCK);

  /** Counts a try and returns 0, or how long to wait when the key or its block has none left. */
  take(key: string, now: number): number {
    const block = blockOf(key);
    const wait = Math.max(this.#keys.wait(key, now), block ? this.#blocks.wait(block, now) : 0);
    if (wait > 0) return wait;
    this.#keys.count(key, now);
    if (block) this.#blocks.count(block, now);
    return 0;
  }

  /**
   * Gives back one try that was not a wrong password. Only that one: if a good sign-in cleared the rest, anyone with an
   * account could guess at someone else's for ever by signing in as themselves now and then.
   */
  giveBack(key: string): void {
    const block = blockOf(key);
    this.#keys.giveBack(key);
    if (block) this.#blocks.giveBack(block);
  }
}
