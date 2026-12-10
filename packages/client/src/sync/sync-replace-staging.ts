/**
 * A join's "replace" staged durably (issue #1159, Codex review of PR #1403): before the replace deletes this device's
 * records, the records it is about to delete, the keys the device held, the old space's code and its sync state are
 * written here, and they stay until the new space's first sync has pulled. A replace that fails puts them back in the
 * same session; one the app never finished (the tab closed, the app was killed) is put back at the next start
 * (`SyncService.start`).
 *
 * Kept in its own IndexedDB database, `mcsync-replace`, which (like `mcsync-state`) does not start with `mc-` and is not
 * in `SAVED_DATABASES`: it is neither exported nor synced. One store, one row (`id: "replace"`).
 */
import { committed, settle } from "../save-data/save-data.js";
import type { SyncedEntry, SyncMeta } from "./sync-types.js";

export const REPLACE_STAGING_DB = "mcsync-replace";
const DB_VERSION = 1;
const STORE = "staging";
const ROW = "replace";

/** What a replace in progress set aside, so it can be undone. */
export interface StagedReplace {
  /** The space this device was linked to before the join (null: none). */
  readonly previous: string | null;
  /** The space being joined. */
  readonly next: string;
  /** The records the replace deletes, as they were. */
  readonly records: readonly { readonly key: string; readonly value: unknown }[];
  /** Every key the device held before the replace: anything else found on undo came from the new space. */
  readonly before: readonly string[];
  /** The old space's sync state, put back with its link (null: none, or it could not be read). */
  readonly kept: { readonly meta: SyncMeta; readonly entries: readonly SyncedEntry[] } | null;
}

export interface ReplaceStagingStore {
  read(): Promise<StagedReplace | null>;
  write(staged: StagedReplace): Promise<void>;
  clear(): Promise<void>;
}

/** Not durable: for tests and for a service built without one. */
export class MemoryReplaceStaging implements ReplaceStagingStore {
  value: StagedReplace | null = null;
  async read() {
    return this.value;
  }
  async write(staged: StagedReplace) {
    this.value = staged;
  }
  async clear() {
    this.value = null;
  }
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
    const row = await settle(
      transaction.objectStore(STORE).get(ROW) as IDBRequest<(StagedReplace & { id: string }) | undefined>,
    );
    await done;
    if (!row) return null;
    const { id: _id, ...staged } = row;
    return staged;
  }

  async write(staged: StagedReplace): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    transaction.objectStore(STORE).put({ ...staged, id: ROW });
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
