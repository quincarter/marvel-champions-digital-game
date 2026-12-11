/**
 * The save file a restore carries over the reload that comes before it. The page the player pressed Replace in is full of
 * writers (its engine worker, a live room's, the campaign room's copies, sync), so it replaces nothing itself: it puts the
 * file here, leaves a mark in its own `sessionStorage` and reloads, and the new page replaces everything before it opens
 * a store or starts a worker (`session-start.ts`, `restore-run.ts`).
 *
 * The file is in a database of its own, whose name (like `mcsync-state`'s) does not start with `mc-`: it is neither
 * exported nor synced.
 */
import type { SaveFile } from "./save-file.js";

const DB_NAME = "mcrestore";
const STORE = "files";
const MARK = "mcrestore.staged";
/** A file left by a tab that never came back for it is dropped after this long. */
const STALE_MS = 60 * 60_000;

interface StagedRow {
  readonly id: string;
  readonly at: number;
  readonly file: SaveFile;
}

function open(factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => void request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("could not open the restore database"));
  });
}

async function inStore<T>(
  factory: IDBFactory,
  mode: IDBTransactionMode,
  use: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open(factory);
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = use(transaction.objectStore(STORE));
      const failed = (): void => reject(transaction.error ?? new Error("the restore file could not be kept"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = failed;
      transaction.onabort = failed;
    });
  } finally {
    db.close();
  }
}

/** Puts `file` away for the new page under `id`. */
export async function stageFile(id: string, file: SaveFile, factory: IDBFactory = indexedDB): Promise<void> {
  const now = Date.now();
  await inStore(factory, "readwrite", (store) => {
    const rows = store.getAll() as IDBRequest<StagedRow[]>;
    rows.onsuccess = () => {
      for (const row of rows.result) if (now - row.at > STALE_MS) store.delete(row.id);
    };
    return store.put({ id, at: now, file } satisfies StagedRow);
  });
}

export async function stagedFile(id: string, factory: IDBFactory = indexedDB): Promise<SaveFile | null> {
  const row = await inStore(factory, "readonly", (store) => store.get(id) as IDBRequest<StagedRow | undefined>);
  return row?.file ?? null;
}

export async function dropStagedFile(id: string, factory: IDBFactory = indexedDB): Promise<void> {
  await inStore(factory, "readwrite", (store) => store.delete(id));
}

/** What the reloading page leaves for the new one. */
export interface StagedMark {
  readonly id: string;
  /** Another session has no lock to wait on, so its answers are waited for too (`SessionGate.askOthers`). */
  readonly loose: boolean;
  /** Pages that have taken this up so far: one that is reloaded or dies half way is taken up again, not for ever. */
  readonly tries: number;
}

export type MarkStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function tabStorage(): MarkStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** Leaves the mark; false where this tab keeps none, and a reload would restore nothing. */
export function setStagedMark(mark: StagedMark, storage: MarkStorage | null = tabStorage()): boolean {
  try {
    storage?.setItem(MARK, JSON.stringify(mark));
    return storage?.getItem(MARK) != null;
  } catch {
    return false;
  }
}

export function stagedMark(storage: MarkStorage | null = tabStorage()): StagedMark | null {
  try {
    const raw = storage?.getItem(MARK);
    return raw ? (JSON.parse(raw) as StagedMark) : null;
  } catch {
    return null;
  }
}

export function clearStagedMark(storage: MarkStorage | null = tabStorage()): void {
  try {
    storage?.removeItem(MARK);
  } catch {
    // It went with the storage.
  }
}
