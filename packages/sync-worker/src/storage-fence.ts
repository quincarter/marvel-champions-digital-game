/**
 * Tombstones that must never be missing: the account, identity and sync space deletions write their tombstone row
 * first and only then remove the other rows, so a failure part-way (a storage error, an eviction) leaves the tombstone
 * and some old rows, never the old rows without it. Every reader checks the tombstone before anything else, and a
 * retry finishes the removal.
 */

import type { KeyValueStorage } from "./env.js";

/** Keys per `delete` call on the real storage. */
const KEY_LIMIT = 128;
/** Keys listed per page while clearing. */
const PAGE = 1024;

/** Deletes every row but `keep` (which the caller has already written). The alarm is left to the caller. */
export async function deleteAllExcept(storage: KeyValueStorage, keep: string): Promise<void> {
  for (;;) {
    const keys = [...(await storage.list<unknown>({ limit: PAGE })).keys()];
    const doomed = keys.filter((key) => key !== keep);
    for (let i = 0; i < doomed.length; i += KEY_LIMIT) await storage.delete(doomed.slice(i, i + KEY_LIMIT));
    if (keys.length < PAGE) return;
  }
}
