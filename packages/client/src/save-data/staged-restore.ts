/**
 * The save file a restore carries over the reload that comes before it. The page the player pressed Replace in is full of
 * writers (its engine worker, a live room's, the campaign room's copies, sync), so it replaces nothing itself: it puts the
 * file here, leaves a mark in its own `sessionStorage` and reloads, and the new page replaces everything before it opens
 * a store or starts a worker (`session-start.ts`, `restore-run.ts`).
 *
 * Until the import has begun, the file is good for `STAGED_MS` only: the player may have played on since, in another tab.
 * From then on (`beginRestore`) what this device has is in part the file's, so any launch finishes it, however late: the
 * row says so, and `localStorage` too, so that an ordinary launch opens no database to find out there is nothing to do.
 *
 * The file is in a database of its own, whose name (like `mcsync-state`'s) does not start with `mc-`: it is neither
 * exported nor synced.
 */
import type { SaveFile } from "./save-file.js";

const DB_NAME = "mcrestore";
const STORE = "files";
const MARK = "mcrestore.staged";
const BEGUN = "mcrestore.begun";
/** A file whose import has not begun by then is not imported any more. */
export const STAGED_MS = 10 * 60_000;

export interface StagedFile {
  readonly id: string;
  readonly at: number;
  readonly file: SaveFile;
  /** Its import has begun, in this many pages so far. */
  readonly begun?: number;
}

/** Too old to import, or from a clock set back since. */
export const isStale = (staged: StagedFile): boolean => !staged.begun && Math.abs(Date.now() - staged.at) > STAGED_MS;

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
  await inStore(factory, "readwrite", (store) => {
    const rows = store.getAll() as IDBRequest<StagedFile[]>;
    rows.onsuccess = () => {
      for (const row of rows.result) if (isStale(row)) store.delete(row.id);
    };
    return store.put({ id, at: Date.now(), file } satisfies StagedFile);
  });
}

export async function stagedFile(id: string, factory: IDBFactory = indexedDB): Promise<StagedFile | null> {
  return (await inStore(factory, "readonly", (store) => store.get(id) as IDBRequest<StagedFile | undefined>)) ?? null;
}

/**
 * Notes that the import of `id` begins: how many pages have begun it, or null where its file is gone (imported by now).
 * Rejects, with nothing noted, where the device does not keep the note: other pages go by it (`session-gate.ts`).
 */
export async function beginRestore(
  id: string,
  local: MarkStorage | null = deviceStorage(),
  factory: IDBFactory = indexedDB,
): Promise<number | null> {
  const count = async (by: 1 | -1): Promise<number | null> => {
    let begun = null as number | null;
    await inStore(factory, "readwrite", (store) => {
      const row = store.get(id) as IDBRequest<StagedFile | undefined>;
      row.onsuccess = () => {
        if (!row.result) return;
        const { begun: before = 0, ...rest } = row.result;
        begun = before + by;
        store.put((begun > 0 ? { ...rest, begun } : rest) satisfies StagedFile);
      };
      return row;
    });
    return begun;
  };
  const begun = await count(1);
  if (begun === null) return null;
  noteBegunRestore(id, local);
  if (begunRestore(local) === id) return begun;
  await count(-1);
  throw new Error("the restore could not be noted");
}

/** Notes that the import of `id` has begun, as far as the device lets it. */
export function noteBegunRestore(id: string, local: MarkStorage | null = deviceStorage()): void {
  try {
    local?.setItem(BEGUN, id);
  } catch {
    // `beginRestore` looks.
  }
}

/** The import that has begun on this device and not ended, or null. */
export function begunRestore(local: MarkStorage | null = deviceStorage()): string | null {
  try {
    return local?.getItem(BEGUN) ?? null;
  } catch {
    return null;
  }
}

export function clearBegunRestore(local: MarkStorage | null = deviceStorage()): void {
  try {
    local?.removeItem(BEGUN);
  } catch {
    // It went with the storage.
  }
}

export async function dropStagedFile(id: string, factory: IDBFactory = indexedDB): Promise<void> {
  await inStore(factory, "readwrite", (store) => store.delete(id));
}

/** What the reloading page leaves for the new one. */
export interface StagedMark {
  readonly id: string;
}

export type MarkStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function tabStorage(): MarkStorage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function deviceStorage(): MarkStorage | null {
  try {
    return globalThis.localStorage ?? null;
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
