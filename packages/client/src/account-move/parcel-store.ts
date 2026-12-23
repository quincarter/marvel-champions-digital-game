/**
 * The move parcel on this device (issue #1159), in its own IndexedDB database, `mcsync-move`. The name does not start
 * with `mc-` and it is not in `SAVED_DATABASES`, so sync, export, import and "replace" never touch it. Each write is one
 * transaction on one row: a parcel is there whole or not at all.
 */
import { committed, settle } from "../save-data/save-data.js";
import type { ItemDelivery, MoveKind, RemovalReport } from "./account-move.types.js";

export const MOVE_DB = "mcsync-move";
const STORE = "rows";

export interface MoveAccount {
  readonly accountId: string;
  readonly spaceId: string;
}

export interface ParcelRecord {
  readonly key: string;
  readonly value: unknown;
  /** `hashValue(value)` as it was in A when the parcel was made. */
  readonly hash: string;
}

export interface ParcelItem {
  readonly kind: MoveKind;
  readonly id: string;
  readonly broughtBy: string | null;
  readonly delivery: ItemDelivery;
  readonly records: readonly ParcelRecord[];
}

export type Parcel =
  | {
      readonly phase: "waiting" | "delivered";
      readonly madeAt: number;
      readonly source: MoveAccount;
      readonly target: MoveAccount | null;
      readonly items: readonly ParcelItem[];
      /** A's announced achievements (`mc-achievements-seen`), so B is not greeted with all of them at once. */
      readonly achievementsSeen: readonly string[];
      /** When B was read back and first showed the delivered items. */
      readonly confirmedAt?: number;
      /** Spaces of accounts the player deleted here while this parcel was pending: nothing can be asked of them. */
      readonly gone?: readonly string[];
      /** What a removal did that kept the parcel (something in it is nowhere else for certain). */
      readonly report?: RemovalReport;
    }
  | { readonly phase: "finished"; readonly report: RemovalReport };

/** What was proven to be in a space when this device stopped syncing it: logical key to hash. */
export interface LeftNote {
  readonly spaceId: string;
  readonly hashes: readonly (readonly [string, string])[];
  /** Also kept in `localStorage`: a note whose stamp is gone from there is void, deleted or not (`move-guard.ts`). */
  readonly stamp: string;
}

export interface ParcelStore {
  parcel(): Promise<Parcel | null>;
  putParcel(parcel: Parcel): Promise<void>;
  note(): Promise<LeftNote | null>;
  putNote(note: LeftNote | null): Promise<void>;
  /** Drops the parcel and the note. */
  clear(): Promise<void>;
}

export class MemoryParcelStore implements ParcelStore {
  #parcel: Parcel | null = null;
  #note: LeftNote | null = null;
  async parcel() {
    return structuredClone(this.#parcel);
  }
  async putParcel(parcel: Parcel) {
    this.#parcel = structuredClone(parcel);
  }
  async note() {
    return structuredClone(this.#note);
  }
  async putNote(note: LeftNote | null) {
    this.#note = structuredClone(note);
  }
  async clear() {
    this.#parcel = null;
    this.#note = null;
  }
}

export class IdbParcelStore implements ParcelStore {
  readonly #factory: IDBFactory;

  constructor(factory: IDBFactory = indexedDB) {
    this.#factory = factory;
  }

  parcel(): Promise<Parcel | null> {
    return this.#read<Parcel>("parcel");
  }

  putParcel(parcel: Parcel): Promise<void> {
    return this.#write((store) => store.put({ id: "parcel", value: parcel }));
  }

  note(): Promise<LeftNote | null> {
    return this.#read<LeftNote>("left");
  }

  putNote(note: LeftNote | null): Promise<void> {
    return this.#write((store) => (note ? store.put({ id: "left", value: note }) : store.delete("left")));
  }

  clear(): Promise<void> {
    return this.#write((store) => store.clear());
  }

  async #read<T>(id: string): Promise<T | null> {
    const db = await this.#open();
    try {
      const transaction = db.transaction(STORE, "readonly");
      const done = committed(transaction);
      const row = await settle(transaction.objectStore(STORE).get(id) as IDBRequest<{ value: T } | undefined>);
      await done;
      return row?.value ?? null;
    } finally {
      db.close();
    }
  }

  async #write(change: (store: IDBObjectStore) => void): Promise<void> {
    const db = await this.#open();
    try {
      const transaction = db.transaction(STORE, "readwrite");
      const done = committed(transaction);
      change(transaction.objectStore(STORE));
      await done;
    } finally {
      db.close();
    }
  }

  #open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = this.#factory.open(MOVE_DB, 1);
      request.onupgradeneeded = () => void request.result.createObjectStore(STORE, { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("could not open the move database"));
    });
  }
}
