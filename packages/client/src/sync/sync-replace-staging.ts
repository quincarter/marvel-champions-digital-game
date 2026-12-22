/**
 * A join staged durably (issue #1159, Codex reviews of PR #1403): before a join leaves the old space (its code and sync
 * state cleared) or a replace deletes anything, what it is about to change is written here: the old space's code and
 * sync state and, for a replace, the records it deletes and the keys the device held. A replace's row stays until
 * the new space's first sync has pulled; a merge's until the new code is saved. A join that fails puts them back in
 * the same session; one the app never finished (the tab closed, the app was killed) is put back at the next start
 * (`SyncService.start`).
 *
 * While a replace's first sync runs, every record it writes or deletes is added here (`recordWrites`) before it is
 * written, with the hash of what was written (`DELETED_HASH` for a delete): undoing the replace deletes only those
 * records, and only while they still hold what the
 * sync wrote, so a record the player made or changed meanwhile (in another tab, or after a restart) is never taken for
 * one of the new space's (Codex review, PR #1403). Each staged record keeps the hash of the value it held when staged:
 * undoing puts a record back only where its key is gone, or still holds exactly what the replacement sync wrote there,
 * so a value changed since (another tab, or before a restart's recovery) is never overwritten by the older snapshot
 * (Codex review, PR #1403). A protected record (kept by the replace, not deleted) is put back only where the sync wrote
 * or deleted it and nothing changed it since.
 *
 * A replace is committed (`commit`) only once the service has checked its first sync's result (the space it showed,
 * every record read): the marker, not the new space's sync state (which the engine writes before that check), is what
 * lets the next start drop a staging left behind rather than undo it (Codex review, PR #1403).
 *
 * Each staging belongs to one join (`StagedReplace.operation`, a random id made when it is staged), and the commit
 * marker names it too. Only one join is staged at a time per device: `write` refuses while another join's staging is
 * there (it is settled by recovery first), and `recordWrites`, `commit` and `clear` given an operation act only on that
 * join's staging, so a tab never records into, commits or drops a journal it did not stage. Every change that touches
 * the staging runs under a lock shared by the app's tabs (`SyncService`, `LinkLocks`), so a tab's startup recovery
 * never settles a journal a live tab still owns (Codex P1, PR #1403).
 *
 * Kept in its own IndexedDB database, `mcsync-replace`, which (like `mcsync-state`) does not start with `mc-` and is
 * not
 * in `SAVED_DATABASES`: it is neither exported nor synced. One store: the staged join (`id: "replace"`), the first
 * sync's writes (`id: "writes"`), apart so recording a write never rewrites the staged records, and the commit marker
 * (`id: "commit"`, naming the space joined).
 */
import { committed, settle } from "../save-data/save-data.js";
import type { SyncedEntry, SyncMeta } from "./sync-types.js";

export const REPLACE_STAGING_DB = "mcsync-replace";
const DB_VERSION = 1;
const STORE = "staging";
const ROW = "replace";
const WRITES_ROW = "writes";
const COMMIT_ROW = "commit";

/**
 * A record the replacement sync wrote, and the hash (`hashValue`) of the value it wrote; `DELETED_HASH` when the sync
 * deleted it.
 */
export interface StagedWrite {
  readonly key: string;
  readonly hash: string;
}

/** A `StagedWrite`'s hash for a record the replacement sync deleted (no value hashes to it). */
export const DELETED_HASH = "";

/**
 * A record a replace deletes, or (`protected`) one it keeps that its first sync may still overwrite or delete: the
 * open game's campaign runs and its seats' decks (`keysToReplace`), as they were when staged (Codex review, PR #1403).
 * `hash` (`hashValue` of `value`) is missing only in a row staged before it was recorded.
 */
export interface StagedRecord {
  readonly key: string;
  readonly value: unknown;
  readonly hash?: string;
  /** Kept, not deleted: undoing puts it back only where the replacement sync wrote or deleted it. */
  readonly protected?: true;
}

/** What a join in progress set aside, so it can be undone. */
export interface StagedReplace {
  /**
   * The join that staged this (a random id made when it was staged): only it records writes into, commits or drops the
   * staging, and a recovery under the cross-tab lock. Missing only in a row staged before it was recorded.
   */
  readonly operation?: string;
  /**
   * "replace" deletes records and waits for the first sync; "merge" (staged only when leaving a linked space) deletes
   * nothing, so only its old link and sync state are kept. A row without one (written before this field) is a replace.
   */
  readonly mode?: "merge" | "replace";
  /** The space this device was linked to before the join (null: none). */
  readonly previous: string | null;
  /** The link being made: a recovery code, or an account session's link key (`account:<token>:<space>`). */
  readonly next: string;
  /** The records the replace deletes and the protected ones it keeps, as they were (none for a merge). */
  readonly records: readonly StagedRecord[];
  /**
   * Every key the device held before the replace: undo never deletes one of these (none for a merge).
   */
  readonly before: readonly string[];
  /**
   * What the new space's first sync wrote, each key once with the hash of its latest write (`recordWrites`); undo
   * deletes those not in `before` that still hold it. Missing: nothing written.
   */
  readonly writes?: readonly StagedWrite[];
  /** The old space's sync state, put back with its link (null: none, or it could not be read). */
  readonly kept: { readonly meta: SyncMeta; readonly entries: readonly SyncedEntry[] } | null;
  /**
   * The replace's first sync was checked and accepted (`commit`): nothing is left to undo, and a staging left behind is
   * only dropped. Missing: not committed (never set by `write`).
   */
  readonly committed?: true;
}

export interface ReplaceStagingStore {
  /** The staged join with the writes recorded for it; throws when the store can't be read. */
  read(): Promise<StagedReplace | null>;
  /**
   * Stages a join, forgetting any writes recorded for an earlier staging of the same operation. Throws
   * (`StagingBusyError`) while another operation's join is staged: that one is settled (recovered) first, never
   * overwritten.
   */
  write(staged: StagedReplace): Promise<void>;
  /**
   * Adds what the replacement sync is about to write (a later write of a key replaces its hash). Given an operation,
   * throws (`StagingBusyError`) unless that operation's join is the one staged.
   */
  recordWrites(writes: readonly StagedWrite[], operation?: string): Promise<void>;
  /**
   * Marks the staged join committed (`StagedReplace.committed`); a later `write` forgets the mark. Given an operation,
   * marks only that operation's join.
   */
  commit(operation?: string): Promise<void>;
  /** Drops the staging; given an operation, only while that operation's join is the one staged (or none is). */
  clear(operation?: string): Promise<void>;
}

/** Another join's staging is in the way: it must be settled (recovered) before a new one is staged or recorded. */
export class StagingBusyError extends Error {
  constructor() {
    super("another join is staged on this device");
    this.name = "StagingBusyError";
  }
}

/** Whether a staging of `operation` may overwrite (or record into) `current`: none there, or the same operation's. */
function sameOperation(current: { readonly operation?: string } | null | undefined, operation?: string): boolean {
  return !current || current.operation === operation;
}

function mergeWrites(earlier: readonly StagedWrite[], later: readonly StagedWrite[]): StagedWrite[] {
  const byKey = new Map(earlier.map((write) => [write.key, write.hash]));
  for (const write of later) byKey.set(write.key, write.hash);
  return [...byKey].map(([key, hash]) => ({ key, hash }));
}

/** Not durable: for tests and for a service built without one. */
export class MemoryReplaceStaging implements ReplaceStagingStore {
  value: StagedReplace | null = null;
  async read() {
    return this.value;
  }
  async write(staged: StagedReplace) {
    if (!sameOperation(this.value, staged.operation)) throw new StagingBusyError();
    const { writes: _writes, committed: _committed, ...rest } = staged;
    this.value = rest;
  }
  async recordWrites(writes: readonly StagedWrite[], operation?: string) {
    if (operation !== undefined && this.value?.operation !== operation) throw new StagingBusyError();
    if (this.value) this.value = { ...this.value, writes: mergeWrites(this.value.writes ?? [], writes) };
  }
  async commit(operation?: string) {
    if (operation !== undefined && this.value?.operation !== operation) return;
    if (this.value) this.value = { ...this.value, committed: true };
  }
  async clear(operation?: string) {
    if (operation !== undefined && !sameOperation(this.value, operation)) return;
    this.value = null;
  }
}

interface WritesRow {
  readonly id: typeof WRITES_ROW;
  readonly writes: readonly StagedWrite[];
}

interface CommitRow {
  readonly id: typeof COMMIT_ROW;
  /** The space the committed join linked (`StagedReplace.next`): a marker for another join counts for nothing. */
  readonly next: string;
  /** The committed join's operation (`StagedReplace.operation`); missing for a row staged without one. */
  readonly operation?: string;
}

type StagedRow = StagedReplace & { readonly id: typeof ROW };

/** Whether `marker` commits `row`: the same operation, or (a row staged without one) the same space. */
function commits(marker: CommitRow | undefined, row: StagedReplace): boolean {
  if (!marker) return false;
  return row.operation !== undefined ? marker.operation === row.operation : marker.next === row.next;
}

export class IdbReplaceStaging implements ReplaceStagingStore {
  readonly #factory: IDBFactory;
  #db: Promise<IDBDatabase> | null = null;

  constructor(factory: IDBFactory = indexedDB) {
    this.#factory = factory;
  }

  async read(): Promise<StagedReplace | null> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readonly");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const [row, written, marker] = await Promise.all([
      settle(store.get(ROW) as IDBRequest<StagedRow | undefined>),
      settle(store.get(WRITES_ROW) as IDBRequest<WritesRow | undefined>),
      settle(store.get(COMMIT_ROW) as IDBRequest<CommitRow | undefined>),
    ]);
    await done;
    if (!row) return null;
    const { id: _id, writes: _writes, committed: _committed, ...rest } = row;
    const staged: StagedReplace = commits(marker, rest) ? { ...rest, committed: true } : rest;
    return written && written.writes.length > 0 ? { ...staged, writes: written.writes } : staged;
  }

  async write(staged: StagedReplace): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const { writes: _writes, committed: _committed, ...rest } = staged;
    const store = transaction.objectStore(STORE);
    // Checked and written in one transaction, so two tabs can't both find the store free.
    const current = await settle(store.get(ROW) as IDBRequest<StagedRow | undefined>);
    if (!sameOperation(current, staged.operation)) {
      transaction.abort();
      await done.catch(() => undefined);
      throw new StagingBusyError();
    }
    store.put({ ...rest, id: ROW });
    store.delete(WRITES_ROW);
    store.delete(COMMIT_ROW);
    await done;
  }

  async recordWrites(writes: readonly StagedWrite[], operation?: string): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    if (operation !== undefined) {
      const staged = await settle(store.get(ROW) as IDBRequest<StagedRow | undefined>);
      if (staged?.operation !== operation) {
        transaction.abort();
        await done.catch(() => undefined);
        throw new StagingBusyError();
      }
    }
    const row = await settle(store.get(WRITES_ROW) as IDBRequest<WritesRow | undefined>);
    store.put({ id: WRITES_ROW, writes: mergeWrites(row?.writes ?? [], writes) } satisfies WritesRow);
    await done;
  }

  async commit(operation?: string): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const row = await settle(store.get(ROW) as IDBRequest<StagedRow | undefined>);
    if (row && (operation === undefined || row.operation === operation)) {
      const marker: CommitRow = { id: COMMIT_ROW, next: row.next };
      store.put(row.operation === undefined ? marker : { ...marker, operation: row.operation });
    }
    await done;
  }

  async clear(operation?: string): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    if (operation !== undefined) {
      const row = await settle(store.get(ROW) as IDBRequest<StagedRow | undefined>);
      // Another join's staging: not this caller's to drop.
      if (!sameOperation(row, operation)) {
        await done;
        return;
      }
    }
    store.clear();
    await done;
  }

  #open(): Promise<IDBDatabase> {
    this.#db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.#factory.open(REPLACE_STAGING_DB, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("could not open the replace staging database"));
    });
    return this.#db;
  }
}
