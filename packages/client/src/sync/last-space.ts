/**
 * Which account's space this device's saves were last synced with (issue #1159, "Move to another account"): a later
 * sign-in to a different account must never pour them into it unasked. Only an account link is recorded. It holds for
 * this machine alone and names nobody (a space id is a random number), and like the session it is under `mcsync.`, not
 * `mc-`, so no save file carries it and sync never sends it.
 */
import type { CodeStorage } from "./sync-credentials.js";

export const LAST_SPACE_STORAGE_KEY = "mcsync.lastSpace";

export function lastSpaceOf(storage: CodeStorage): string | null {
  try {
    return storage.getItem(LAST_SPACE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function rememberSpace(storage: CodeStorage, spaceId: string): void {
  try {
    if (storage.getItem(LAST_SPACE_STORAGE_KEY) !== spaceId) storage.setItem(LAST_SPACE_STORAGE_KEY, spaceId);
  } catch {
    // Storage refused it: the next sign-in asks no more than it did before this was recorded.
  }
}

/** Drops the record if it names `spaceId`: the player deleted that account, so the next one is nobody's "other". */
export function forgetSpace(storage: CodeStorage, spaceId: string): void {
  try {
    if (storage.getItem(LAST_SPACE_STORAGE_KEY) === spaceId) storage.removeItem(LAST_SPACE_STORAGE_KEY);
  } catch {
    // As above.
  }
}
