/**
 * Whether Clerk may still hold a session in this browser from adding a sign-in method (issue #1159). Left there, the
 * next person to press Discord here gets `session_exists` and is signed in as that player, so it is remembered until a
 * sign-out has worked: across reloads, tabs and being offline, with no Clerk loaded.
 *
 * Under `mcsync.*`, not `mc-*`, so it is never exported or synced. It says nothing about who: each mark is a fresh
 * random value, so a sign-out that began before a newer mark leaves that one alone.
 */
import type { CodeStorage } from "../sync-credentials.js";
import type { ClerkPort } from "./clerk-port.js";

export const CLERK_SIGN_OUT_STORAGE_KEY = "mcsync.clerk-sign-out";
/** Past this a hung Clerk call is given up on; the mark stays for the next try. */
export const CLERK_WAIT_MS = 5000;

/** `work`, or `fallback` once `CLERK_WAIT_MS` has passed. */
export async function withinClerkWait<T>(work: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => (timer = setTimeout(() => resolve(fallback), CLERK_WAIT_MS)));
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

export class ClerkLeftover {
  constructor(private readonly storage: CodeStorage) {}

  marked(): boolean {
    return this.#value() !== null;
  }

  #value(): string | null {
    try {
      return this.storage.getItem(CLERK_SIGN_OUT_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  /** Before anything that can leave a session; false when it can't be remembered, so it must not be started. */
  mark(): boolean {
    try {
      this.storage.setItem(CLERK_SIGN_OUT_STORAGE_KEY, `${Date.now()}.${Math.random()}`);
      return true;
    } catch {
      return false;
    }
  }

  /** Signs Clerk out; the mark goes only when that worked, and only if nothing has marked again meanwhile. */
  async signOut(clerk: ClerkPort): Promise<boolean> {
    const before = this.#value();
    const done = await withinClerkWait(
      clerk.signOut().then(
        () => true,
        () => false,
      ),
      false,
    );
    if (done && this.#value() === before) {
      try {
        this.storage.removeItem(CLERK_SIGN_OUT_STORAGE_KEY);
      } catch {
        // Left set, it costs one more sign-out.
      }
    }
    return done;
  }
}
