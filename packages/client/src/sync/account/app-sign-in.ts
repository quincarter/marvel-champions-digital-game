/**
 * The sign-in an installed app has under way (issue #1482): the secret half it keeps while the player signs in on the
 * website. It is stored, not held in memory, because the phone may close the app while the browser is in front, and
 * the link that brings the player back starts the page again (`platform/app-links.ts`).
 *
 * Under `mcsync.*` like the session itself (`account-session.ts`), so it never travels in a save file or a sync.
 */
import { APP_VERIFIER_PATTERN, appChallengeOf } from "@mc/sync-worker/account-protocol";
import type { CodeStorage } from "../sync-credentials.js";

export const APP_SIGN_IN_STORAGE_KEY = "mcsync.app-sign-in";

/** A little over the code's own ten minutes plus a slow email: past this the app stops waiting for a code. */
export const APP_SIGN_IN_WAIT_MS = 30 * 60 * 1000;

interface PendingAppSignIn {
  readonly verifier: string;
  readonly startedAt: number;
}

/** Starts (or starts over) a sign-in: the challenge for the website's address, or null when storage refused it. */
export async function beginAppSignIn(storage: CodeStorage, now: number): Promise<string | null> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const verifier = btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  try {
    storage.setItem(APP_SIGN_IN_STORAGE_KEY, JSON.stringify({ verifier, startedAt: now } satisfies PendingAppSignIn));
  } catch {
    return null;
  }
  return appChallengeOf(verifier);
}

/** The verifier of the sign-in under way, or null when there is none (or it is too old to still have a code). */
export function pendingAppVerifier(storage: CodeStorage, now: number): string | null {
  try {
    const { verifier, startedAt } = JSON.parse(
      storage.getItem(APP_SIGN_IN_STORAGE_KEY) ?? "null",
    ) as Partial<PendingAppSignIn>;
    if (typeof verifier !== "string" || !APP_VERIFIER_PATTERN.test(verifier) || typeof startedAt !== "number") {
      return null;
    }
    // A clock set back reads as just started.
    return now - startedAt < APP_SIGN_IN_WAIT_MS ? verifier : null;
  } catch {
    return null;
  }
}

export function endAppSignIn(storage: CodeStorage): void {
  try {
    storage.removeItem(APP_SIGN_IN_STORAGE_KEY);
  } catch {
    // Left behind, it runs out on its own.
  }
}
