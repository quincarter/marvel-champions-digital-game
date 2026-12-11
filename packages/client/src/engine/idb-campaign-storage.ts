/**
 * `CampaignStorage` on IndexedDB, in its own database (`mc-campaigns`) — see `campaign-storage.ts` for why that
 * separation from `mc-saves` and `mc-decks` matters. One object store, keyed by `CampaignRecord.id`: a campaign
 * log is small (a handful of fields and a short history, not a replayable game log), so unlike saved games
 * there's no reason to split it across stores the way `mc-saves` splits its ~68 KB baseline off the summary row.
 */
import type { CampaignStatus } from "@mc/engine";
import { notifySaveDataChanged } from "../sync/save-data-changed.js";
import { sameToken, stampedWrite, tokenOf, type CampaignToken } from "./campaign-token.js";
import type { CampaignStamp, OnlineCopyMark } from "../campaign/campaign-stamp.js";
import {
  MAX_ONLINE_COPIES,
  assertWritableRow,
  copyRowOf,
  advancedWrite,
  decideReplaceCopy,
  decideReplaceRun,
  decideStoreCopy,
  isCloudRunCopy,
  isOnlineCopy,
  markCarryingCloudRun,
  promotedRowOf,
  replacementRunRowOf,
  summaryOf,
  type CampaignRecord,
  type CampaignStorage,
  type CampaignSummary,
  type PromoteOutcome,
  type PutOutcome,
  type ReplaceCopyOutcome,
  type ReplaceRunOutcome,
  type StoreCopyOutcome,
  promoteStampMoved,
} from "./campaign-storage.js";

const DB_NAME = "mc-campaigns";
const DB_VERSION = 1;
const STORE = "campaigns";

function settle<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed"));
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted"));
  });
}

export class IdbCampaignStorage implements CampaignStorage {
  readonly #factory: IDBFactory;
  #db: Promise<IDBDatabase> | null = null;

  /** `factory` is injectable so a test can hand in a fresh fake database per case, as the other storages do. */
  constructor(factory: IDBFactory = indexedDB) {
    this.#factory = factory;
  }

  async create(record: CampaignRecord): Promise<CampaignRecord> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    assertWritableRow(null, record);
    const done = committed(transaction);
    const stored = advancedWrite(record, null);
    // `add`, not `put`: rejects a duplicate id rather than silently overwriting an existing campaign's whole log.
    transaction.objectStore(STORE).add(stored);
    await done;
    notifySaveDataChanged("campaign");
    return stored;
  }

  async put(record: CampaignRecord): Promise<CampaignRecord> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // Read the revision and write the next one inside the same transaction: two writers can never both advance from one value.
    const current = await settle(store.get(record.id) as IDBRequest<CampaignRecord | undefined>);
    await this.#guard(transaction, done, current, record);
    const stored = advancedWrite(record, current);
    store.put(stored);
    await done;
    notifySaveDataChanged("campaign");
    return stored;
  }

  async putIfRevision(record: CampaignRecord, expected: CampaignToken): Promise<PutOutcome> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // The comparison and the write are one `readwrite` transaction: IndexedDB runs overlapping ones one after the other, so a
    // writer that commits between a caller's earlier read and this write makes the revisions differ, and nothing is written.
    const current = await settle(store.get(record.id) as IDBRequest<CampaignRecord | undefined>);
    await this.#guard(transaction, done, current, record);
    if (!current || !sameToken(tokenOf(current), expected)) {
      await done;
      return { status: "conflict", current: current ?? null };
    }
    const stored = advancedWrite(record, current);
    store.put(stored);
    await done;
    notifySaveDataChanged("campaign");
    return { status: "ok", record: stored };
  }

  async load(id: string): Promise<CampaignRecord | null> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readonly");
    const done = committed(transaction);
    const found = await settle(transaction.objectStore(STORE).get(id) as IDBRequest<CampaignRecord | undefined>);
    await done;
    return found ?? null;
  }

  async list(): Promise<readonly CampaignSummary[]> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readonly");
    const done = committed(transaction);
    const all = await settle(transaction.objectStore(STORE).getAll() as IDBRequest<CampaignRecord[]>);
    await done;
    return all.sort((a, b) => b.updatedAt - a.updatedAt).map(summaryOf);
  }

  async setStatus(id: string, status: CampaignStatus): Promise<void> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const record = await settle(store.get(id) as IDBRequest<CampaignRecord | undefined>);
    if (record) await this.#guard(transaction, done, record, record);
    if (record) store.put(advancedWrite({ ...record, status }, record));
    await done;
    notifySaveDataChanged("campaign");
  }

  /** The read-only guard inside a transaction: a refused write aborts it, so nothing is written. */
  async #guard(
    transaction: IDBTransaction,
    done: Promise<void>,
    current: CampaignRecord | undefined,
    incoming: CampaignRecord,
  ): Promise<void> {
    try {
      assertWritableRow(current, incoming);
    } catch (cause) {
      transaction.abort();
      await done.catch(() => undefined);
      throw cause;
    }
  }

  async storeCopy(record: CampaignRecord, mark: OnlineCopyMark, cap = MAX_ONLINE_COPIES): Promise<StoreCopyOutcome> {
    copyRowOf(record, mark); // a mark for another run is a bug, whatever the verdict
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const existing = await settle(store.get(record.id) as IDBRequest<CampaignRecord | undefined>);
    // The count only matters for a new run id at the cap, so it is not read otherwise.
    const copies = existing ? 0 : await countCopies(store, cap);
    const verdict = decideStoreCopy(existing, mark, copies, cap);
    if (verdict !== "store") {
      await done;
      return verdict === "cap" ? { status: "cap" } : { status: "kept", reason: verdict };
    }
    // A copy that replaces one sync kept against the cloud's run is looked at again by the next sync (`markCarryingCloudRun`).
    const stored = stampedWrite(copyRowOf(record, markCarryingCloudRun(mark, existing)), existing);
    store.put(stored);
    await done;
    notifySaveDataChanged("campaign");
    return { status: "stored", record: stored };
  }

  async replaceCopy(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceCopyOutcome> {
    if (record.id !== runId) throw new Error(`replacement is run ${record.id}, not ${runId}`);
    copyRowOf(record, mark); // a mark for another run is a bug, whatever the verdict
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // The comparison and the replacement are one transaction: a row that changed since the caller read it is not replaced,
    // and there is never a moment with the old row gone and the new one not stored.
    const existing = await settle(store.get(runId) as IDBRequest<CampaignRecord | undefined>);
    const verdict = decideReplaceCopy(existing, expected);
    if (verdict !== "replace") {
      await done;
      return { status: "kept", reason: verdict };
    }
    const stored = stampedWrite(copyRowOf(record, markCarryingCloudRun(mark, existing)), existing);
    try {
      store.put(stored);
    } catch (cause) {
      transaction.abort();
      await done.catch(() => undefined);
      throw cause;
    }
    // Success only once the transaction has committed: a quota error aborts it and rejects here, the old row untouched.
    await done;
    notifySaveDataChanged("campaign");
    return { status: "replaced", record: stored };
  }

  async replaceRun(
    runId: string,
    expected: CampaignStamp,
    record: CampaignRecord,
    mark: OnlineCopyMark,
  ): Promise<ReplaceRunOutcome> {
    if (record.id !== runId) throw new Error(`replacement is run ${record.id}, not ${runId}`);
    const row = replacementRunRowOf(record, mark); // a mark for another run is a bug, whatever the verdict
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    // The checks and the replacement are one transaction: a run that changed since the offer is not replaced.
    const existing = await settle(store.get(runId) as IDBRequest<CampaignRecord | undefined>);
    const verdict = decideReplaceRun(existing, expected, mark.stamp);
    if (verdict !== "replace") {
      await done;
      return { status: "kept", reason: verdict };
    }
    const stored = stampedWrite(row, existing);
    try {
      store.put(stored);
    } catch (cause) {
      transaction.abort();
      await done.catch(() => undefined);
      throw cause;
    }
    await done;
    notifySaveDataChanged("campaign");
    return { status: "replaced", record: stored };
  }

  async promoteCopy(id: string, branch?: string, expected?: CampaignStamp): Promise<PromoteOutcome> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const current = await settle(store.get(id) as IDBRequest<CampaignRecord | undefined>);
    if (current?.online?.role !== "copy" || current.status !== "active") {
      await done;
      return { status: "not-a-copy", current: current ?? null };
    }
    if (isCloudRunCopy(current)) {
      await done;
      return { status: "cloud-run" };
    }
    if (promoteStampMoved(current, expected)) {
      await done;
      return { status: "changed", current };
    }
    const stored = stampedWrite(promotedRowOf(current, branch), current);
    store.put(stored);
    await done;
    notifySaveDataChanged("campaign");
    return { status: "ok", record: stored };
  }

  async deleteCopy(id: string): Promise<boolean> {
    const db = await this.#open();
    const transaction = db.transaction(STORE, "readwrite");
    const done = committed(transaction);
    const store = transaction.objectStore(STORE);
    const current = await settle(store.get(id) as IDBRequest<CampaignRecord | undefined>);
    const remove = isOnlineCopy(current);
    if (remove) store.delete(id);
    await done;
    if (remove) notifySaveDataChanged("campaign");
    return remove;
  }

  #open(): Promise<IDBDatabase> {
    this.#db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.#factory.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("could not open the campaigns database"));
    });
    return this.#db;
  }
}

/** How many online copies the store holds, counted with a cursor and stopped at `limit` (the cap only asks "at least this many"). */
function countCopies(store: IDBObjectStore, limit: number): Promise<number> {
  return new Promise((resolve, reject) => {
    let count = 0;
    const request = store.openCursor();
    request.onerror = () => reject(request.error ?? new Error("could not count the online copies"));
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return resolve(count);
      if (isOnlineCopy(cursor.value as CampaignRecord) && ++count >= limit) return resolve(count);
      cursor.continue();
    };
  });
}
