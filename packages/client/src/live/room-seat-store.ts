/**
 * Where a device remembers the seat tokens a room gave it (issue #880), so a reload or a dropped connection puts the
 * same person back in the same seats (`hello.seatTokens`). A seat token is a bearer secret: it lives only here, in this
 * device's IndexedDB (read by the room worker), is sent only to the room's own socket and is never logged or posted to
 * the main thread. Keyed by room id. A token is dropped when the room refuses it or ends (the session prunes seats the
 * lobby no longer says it holds), with a days-long local cap as a cleanup backstop. The cap is not the room's 12-hour
 * idle limit: host activity extends that deadline, so a game played for longer must still restore its seats.
 */

/** Local cleanup cap for a seat token record, far beyond any live room's life. */
export const SEAT_TOKEN_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

/** Seat id to token. */
export type SeatTokens = Readonly<Record<string, string>>;

export interface SeatTokenRecord {
  readonly roomId: string;
  readonly tokens: SeatTokens;
  readonly savedAt: number;
}

export interface SeatTokenStore {
  load(roomId: string): Promise<SeatTokenRecord | null>;
  /**
   * Saves a session's tokens as its changes to `had`, what it last loaded or saved, in one step: two tabs of a browser
   * share a room's record, and a tab letting its old token go must not take the one the other tab has just saved (#886).
   * A record left with no token is dropped.
   */
  save(record: SeatTokenRecord, had?: SeatTokens): Promise<void>;
  /**
   * The room's token under `key`, or `token` saved there when it has none, in one step: the one returned is the one kept,
   * so tabs of one browser asking at the same moment all get the same.
   */
  keep(roomId: string, key: string, token: string, now: number): Promise<string>;
  clear(roomId: string): Promise<void>;
  /** Drops every record that outlived the local cap (a room the player never came back to). */
  sweep?(now: number): Promise<void>;
}

export const seatTokensFresh = (record: SeatTokenRecord, now: number): boolean =>
  now - record.savedAt < SEAT_TOKEN_KEEP_MS;

/** What to keep of `stored` once a session that knew `had` has `tokens`: another session's newer token stays. */
export function mergedSeatTokens(stored: SeatTokens, tokens: SeatTokens, had: SeatTokens): SeatTokens {
  const merged: Record<string, string> = { ...stored };
  for (const [seat, token] of Object.entries(had))
    if (tokens[seat] === undefined && merged[seat] === token) delete merged[seat];
  for (const [seat, token] of Object.entries(tokens))
    if (merged[seat] === undefined || token !== had[seat]) merged[seat] = token;
  return merged;
}

export class MemorySeatTokenStore implements SeatTokenStore {
  readonly records = new Map<string, SeatTokenRecord>();
  async load(roomId: string): Promise<SeatTokenRecord | null> {
    return this.records.get(roomId) ?? null;
  }
  async save(record: SeatTokenRecord, had: SeatTokens = {}): Promise<void> {
    const tokens = mergedSeatTokens(this.records.get(record.roomId)?.tokens ?? {}, record.tokens, had);
    if (Object.keys(tokens).length === 0) this.records.delete(record.roomId);
    else this.records.set(record.roomId, { ...record, tokens });
  }
  async keep(roomId: string, key: string, token: string, now: number): Promise<string> {
    const kept = this.records.get(roomId)?.tokens[key];
    if (kept !== undefined) return kept;
    await this.save({ roomId, tokens: { [key]: token }, savedAt: now });
    return token;
  }
  async clear(roomId: string): Promise<void> {
    this.records.delete(roomId);
  }
  async sweep(now: number): Promise<void> {
    for (const record of [...this.records.values()])
      if (!seatTokensFresh(record, now)) this.records.delete(record.roomId);
  }
}

const DB_NAME = "mc-room-seats";
const STORE = "seats";
/**
 * A connection that has not opened by now, or a transaction that has not ended, is given up: browsers are known to leave
 * either waiting for ever. Shorter than the session's own limit on a save, so its next one finds the way free.
 */
const STALL_MS = 2_500;

export class IdbSeatTokenStore implements SeatTokenStore {
  #db: Promise<IDBDatabase> | null = null;

  #open(): Promise<IDBDatabase> {
    if (this.#db) return this.#db;
    // A claim on a seat waits for its save (#886), so a connection that failed or never opened, or that the browser closed
    // under the page (site data cleared, storage taken back), is not kept: the next save opens a new one.
    const opening: Promise<IDBDatabase> = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      let stalled = false;
      const timer = setTimeout(() => {
        stalled = true;
        reject(new Error("the seat token store did not open"));
      }, STALL_MS);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "roomId" });
      request.onsuccess = () => {
        clearTimeout(timer);
        const db = request.result;
        // Too late: what waited for it has failed already, so nothing old is written through it.
        if (stalled) return db.close();
        db.onclose = drop;
        db.onversionchange = () => {
          drop();
          db.close();
        };
        resolve(db);
      };
      request.onerror = () => {
        clearTimeout(timer);
        reject(request.error ?? new Error("could not open the seat token store"));
      };
    });
    const drop = () => {
      if (this.#db === opening) this.#db = null;
    };
    this.#db = opening;
    opening.catch(drop);
    return opening;
  }

  async #run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const opening = this.#open();
    const db = await opening;
    return new Promise((resolve, reject) => {
      // A request succeeding does not make the write durable: the transaction can still abort (quota, shutdown), so
      // resolve only when it completes, as sweep() does, and reject on an abort or an error.
      const drop = () => {
        if (this.#db === opening) this.#db = null;
        db.close();
      };
      let tx: IDBTransaction;
      try {
        tx = db.transaction(STORE, mode);
      } catch (error) {
        // Lost without a word from the browser.
        drop();
        throw error;
      }
      const request = work(tx.objectStore(STORE));
      const fail = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };
      // Aborted, so it neither holds up the transactions after it nor writes something old after them; and the next one
      // gets a new connection, should it be this one that is stuck.
      const timer = setTimeout(() => {
        fail(new Error("the seat token store did not answer"));
        try {
          tx.abort();
        } catch {
          // It has just ended.
        }
        drop();
      }, STALL_MS);
      request.onerror = () => fail(request.error ?? new Error("seat token store request failed"));
      tx.onabort = () => fail(tx.error ?? request.error ?? new Error("seat token store transaction aborted"));
      tx.onerror = () => fail(tx.error ?? request.error ?? new Error("seat token store transaction failed"));
      tx.oncomplete = () => {
        clearTimeout(timer);
        resolve(request.result);
      };
    });
  }

  async load(roomId: string): Promise<SeatTokenRecord | null> {
    return ((await this.#run("readonly", (s) => s.get(roomId))) as SeatTokenRecord | undefined) ?? null;
  }
  async save(record: SeatTokenRecord, had: SeatTokens = {}): Promise<void> {
    // Read and written in one transaction, so no other tab's save comes between.
    await this.#run("readwrite", (s) => {
      const read = s.get(record.roomId) as IDBRequest<SeatTokenRecord | undefined>;
      read.onsuccess = () => {
        const tokens = mergedSeatTokens(read.result?.tokens ?? {}, record.tokens, had);
        if (Object.keys(tokens).length === 0) s.delete(record.roomId);
        else s.put({ ...record, tokens });
      };
      return read;
    });
  }
  async keep(roomId: string, key: string, token: string, now: number): Promise<string> {
    let kept = token;
    await this.#run("readwrite", (s) => {
      const read = s.get(roomId) as IDBRequest<SeatTokenRecord | undefined>;
      read.onsuccess = () => {
        const tokens = read.result?.tokens ?? {};
        if (tokens[key] !== undefined) kept = tokens[key];
        else s.put({ roomId, tokens: { ...tokens, [key]: token }, savedAt: now });
      };
      return read;
    });
    return kept;
  }
  async clear(roomId: string): Promise<void> {
    await this.#run("readwrite", (s) => s.delete(roomId));
  }
  async sweep(now: number): Promise<void> {
    await this.#run("readwrite", (s) => {
      const request = s.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (!seatTokensFresh(cursor.value as SeatTokenRecord, now)) cursor.delete();
        cursor.continue();
      };
      return request;
    });
  }
}
