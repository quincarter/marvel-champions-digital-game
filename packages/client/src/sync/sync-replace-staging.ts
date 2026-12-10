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
   * "replace" deletes records and waits for the first sync; "merge" (staged only when leaving a linked space) deletes
   * nothing, so only its old link and sync state are kept. A row without one (written before this field) is a replace.
   */
  readonly mode?: "merge" | "replace";
  /** The space this device was linked to before the join (null: none). */
  readonly previous: string | null;
  /** The space being joined. */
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
  /** Stages a join, forgetting any writes recorded for an earlier one. */
  write(staged: StagedReplace): Promise<void>;
  /** Adds what the replacement sync is about to write (a later write of a key replaces its hash). */
  recordWrites(writes: readonly StagedWrite[]): Promise<void>;
  /** Marks the staged join committed (`StagedReplace.committed`); a later `write` forgets the mark. */
  commit(): Promise<void>;
  clear(): Promise<void>;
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
    const { writes: _writes, committed: _committed, ...rest } = staged;
    this.value = rest;
  }
  async recordWrites(writes: readonly StagedWrite[]) {
    if (this.value) this.value = { ...this.value, writes: mergeWrites(this.value.writes ?? [], writes) };
  }
  async commit() {
    if (this.value) this.value = { ...this.value, committed: true };
  }
  async clear() {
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
      settle(store.get(ROW) as IDBRequest<(StagedReplace & { id: string }) | undefined>),
      settle(store.get(WRITES_ROW) as IDBRequest<WritesRow | undefined>),
      settle(store.get(COMMIT_ROW) as IDBRequest<CommitRow | undefined>),
    ]);
    await done;
    if (!row) return null;
    const { id: _id, writes: _writes, committed: _committed, ...rest } = row;
    const staged: StagedReplace = marker?.next === rest.next ? { ...rest, committed: true } : rest;
    return written && written.writes.length > 0 ? { ...staged, writes: written.writes } : staged;
  }

  async write(staged: StagedReplace): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const { writes: _writes, committed: _committed, ...rest } = staged;
    const store = transaction.objectStore(STORE);
    store.put({ ...rest, id: ROW });
    store.delete(WRITES_ROW);
    store.delete(COMMIT_ROW);
    await done;
  }

  async recordWrites(writes: readonly StagedWrite[]): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const row = await settle(store.get(WRITES_ROW) as IDBRequest<WritesRow | undefined>);
    store.put({ id: WRITES_ROW, writes: mergeWrites(row?.writes ?? [], writes) } satisfies WritesRow);
    await done;
  }

  async commit(): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const row = await settle(store.get(ROW) as IDBRequest<StagedReplace | undefined>);
    if (row) store.put({ id: COMMIT_ROW, next: row.next } satisfies CommitRow);
    await done;
  }

  async clear(): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    transaction.objectStore(STORE).clear();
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
