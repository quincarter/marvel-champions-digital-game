/**
 * A signal that remembers its value across visits: `persistentSignal(storage, key, initial)` starts at `initial`, replaces
 * it with the stored value once the read answers (unless something wrote first), and writes every later `set` back.
 *
 * Storage is a small async key-value interface with an IndexedDB implementation (`IdbKeyValue`, its own database, so it
 * never touches the saves) and an in-memory one for tests and for a context with no IndexedDB. A storage that fails is
 * not an error to the page: the signal keeps working in memory, and `ready` resolves either way.
 */
import { computed, state, type Signal } from "./signals.js";

export interface KeyValueStorage {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export class MemoryKeyValue implements KeyValueStorage {
  readonly values = new Map<string, unknown>();
  async get(key: string): Promise<unknown> {
    return this.values.get(key);
  }
  async set(key: string, value: unknown): Promise<void> {
    this.values.set(key, value);
  }
}

const DB_NAME = "mc-ui-state";
const STORE = "kv";

export class IdbKeyValue implements KeyValueStorage {
  #db: Promise<IDBDatabase> | null = null;

  #open(): Promise<IDBDatabase> {
    this.#db ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("could not open the UI state store"));
    });
    return this.#db;
  }

  async get(key: string): Promise<unknown> {
    const db = await this.#open();
    return new Promise((resolve, reject) => {
      const request = db.transaction(STORE, "readonly").objectStore(STORE).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async set(key: string, value: unknown): Promise<void> {
    const db = await this.#open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.objectStore(STORE).put(value, key);
      // Durable only when the transaction completes, not when the request succeeds.
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error ?? new Error("the UI state write was aborted"));
    });
  }
}

export interface PersistentSignal<T> {
  /** What a page reads: read-only, so every write goes through `set` and is written back. */
  readonly signal: Signal.Computed<T>;
  /** Resolves once the stored value has been read (or the read failed): the signal then holds what the page should show. */
  readonly ready: Promise<void>;
  get(): T;
  /** Sets the value and writes it back. */
  set(value: T): void;
}

/** `validate` turns whatever is stored into a `T`, or undefined for a value this version does not understand. */
export function persistentSignal<T>(
  storage: KeyValueStorage,
  key: string,
  initial: T,
  validate: (stored: unknown) => T | undefined = (stored) => stored as T | undefined,
): PersistentSignal<T> {
  const signal = state(initial);
  let written = false;
  const ready = storage.get(key).then(
    (stored) => {
      let value: T | undefined;
      try {
        value = validate(stored);
      } catch {
        // A validator that throws on what is stored: a value this version does not understand, as if none were stored.
        value = undefined;
      }
      // Something already wrote: the player's choice wins over what the read brought in late.
      if (!written && value !== undefined) signal.set(value);
    },
    () => undefined,
  );
  // Writes to one key run one at a time, in order: storage promises settle in no promised order, so a second write waits for
  // the first. Writes that pile up while one is in flight coalesce to the latest value, and a failed write is dropped (the
  // signal keeps working in memory) so the next one still goes out.
  let writing = false;
  let pending: { readonly value: T } | null = null;
  const queue = (value: T): void => {
    pending = { value };
    if (writing) return;
    writing = true;
    void (async () => {
      while (pending) {
        const next = pending.value;
        pending = null;
        try {
          await storage.set(key, next);
        } catch {
          // Not an error to the page.
        }
      }
      writing = false;
    })();
  };
  return {
    signal: computed(() => signal.get()),
    ready,
    get: () => signal.get(),
    set: (value) => {
      written = true;
      signal.set(value);
      queue(value);
    },
  };
}
