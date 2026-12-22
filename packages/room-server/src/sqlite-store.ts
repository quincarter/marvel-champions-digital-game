/**
 * The room server's storage: one SQLite file holding every object's rows, in place of Cloudflare's per-object storage.
 * An object is named by its kind (`ns`, such as "GAME_ROOM") and its name (a room id, a code, "live"), the way a
 * Durable Object is named inside its namespace. Each object sees only its own rows through `SqliteStorage`, which is
 * the `KeyValueStorage` slice the room logic in `@mc/sync-worker` already runs over.
 *
 * Values are written with the V8 serializer, which is the structured clone the real storage uses: a stored object is
 * never the live one, and Maps and byte arrays come back as they went in. `node:sqlite` is synchronous, so every call
 * finishes before it returns and a batch of puts or deletes runs in one transaction.
 */

import { DatabaseSync, type StatementSync } from "node:sqlite";
import { deserialize, serialize } from "node:v8";
import type { KeyValueStorage } from "@mc/sync-worker/env";

/** The batch limit the real storage puts on `get`, `put` and `delete` with many keys; kept so code stays portable. */
const MAX_BATCH = 128;

export interface AlarmRow {
  readonly ns: string;
  readonly name: string;
  readonly at: number;
}

export class SqliteStore {
  readonly db: DatabaseSync;
  private readonly sql: {
    get: StatementSync;
    put: StatementSync;
    del: StatementSync;
    list: StatementSync;
    clear: StatementSync;
    alarm: StatementSync;
    setAlarm: StatementSync;
    delAlarm: StatementSync;
    alarms: StatementSync;
    startRun: StatementSync;
    endRun: StatementSync;
    run: StatementSync;
    count: StatementSync;
    objects: StatementSync;
  };

  /** `path` is a file, or ":memory:" for a store that lasts as long as the process (tests). */
  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS kv (
        ns TEXT NOT NULL, name TEXT NOT NULL, key TEXT NOT NULL, value BLOB NOT NULL,
        PRIMARY KEY (ns, name, key)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS alarms (
        ns TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL,
        PRIMARY KEY (ns, name)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS alarm_runs (
        ns TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL,
        PRIMARY KEY (ns, name)
      ) WITHOUT ROWID;
    `);
    this.sql = {
      get: this.db.prepare("SELECT value FROM kv WHERE ns = ? AND name = ? AND key = ?"),
      put: this.db.prepare("INSERT OR REPLACE INTO kv (ns, name, key, value) VALUES (?, ?, ?, ?)"),
      del: this.db.prepare("DELETE FROM kv WHERE ns = ? AND name = ? AND key = ?"),
      // Keys compare as binary UTF-8 here and as UTF-16 code units in JavaScript; the two orders agree for the ASCII
      // keys the room logic writes.
      list: this.db.prepare(
        "SELECT key, value FROM kv WHERE ns = ? AND name = ? AND substr(key, 1, length(?)) = ? AND key >= ? ORDER BY key LIMIT ?",
      ),
      clear: this.db.prepare("DELETE FROM kv WHERE ns = ? AND name = ?"),
      alarm: this.db.prepare("SELECT at FROM alarms WHERE ns = ? AND name = ?"),
      setAlarm: this.db.prepare("INSERT OR REPLACE INTO alarms (ns, name, at) VALUES (?, ?, ?)"),
      delAlarm: this.db.prepare("DELETE FROM alarms WHERE ns = ? AND name = ?"),
      // A run that never finished (the process died in the handler) counts as pending again, unless a new alarm was
      // set meanwhile.
      alarms: this.db.prepare(
        `SELECT ns, name, at FROM alarms UNION ALL
         SELECT ns, name, at FROM alarm_runs r WHERE NOT EXISTS (SELECT 1 FROM alarms a WHERE a.ns = r.ns AND a.name = r.name)
         ORDER BY at`,
      ),
      startRun: this.db.prepare("INSERT OR REPLACE INTO alarm_runs (ns, name, at) VALUES (?, ?, ?)"),
      endRun: this.db.prepare("DELETE FROM alarm_runs WHERE ns = ? AND name = ?"),
      run: this.db.prepare("SELECT at FROM alarm_runs WHERE ns = ? AND name = ?"),
      count: this.db.prepare("SELECT COUNT(DISTINCT name) AS n FROM kv WHERE ns = ?"),
      objects: this.db.prepare("SELECT DISTINCT name FROM kv WHERE ns = ?"),
    };
  }

  get(ns: string, name: string, key: string): unknown {
    const row = this.sql.get.get(ns, name, key) as { value: Uint8Array } | undefined;
    return row ? deserialize(row.value) : undefined;
  }

  has(ns: string, name: string, key: string): boolean {
    return this.sql.get.get(ns, name, key) !== undefined;
  }

  put(ns: string, name: string, entries: readonly (readonly [string, unknown])[]): void {
    this.transaction(() => {
      for (const [key, value] of entries) this.sql.put.run(ns, name, key, serialize(value));
    });
  }

  /** How many of the keys existed (and are now gone). */
  delete(ns: string, name: string, keys: readonly string[]): number {
    let gone = 0;
    this.transaction(() => {
      for (const key of keys) gone += Number(this.sql.del.run(ns, name, key).changes);
    });
    return gone;
  }

  list(ns: string, name: string, options: { prefix?: string; start?: string; limit?: number }): Map<string, unknown> {
    const prefix = options.prefix ?? "";
    const rows = this.sql.list.all(ns, name, prefix, prefix, options.start ?? "", options.limit ?? -1) as {
      key: string;
      value: Uint8Array;
    }[];
    return new Map(rows.map((row) => [row.key, deserialize(row.value)]));
  }

  /** Whether an object holds any row: a room that was never created (or has closed) holds none. */
  exists(ns: string, name: string): boolean {
    return this.list(ns, name, { limit: 1 }).size > 0;
  }

  clear(ns: string, name: string): void {
    this.sql.clear.run(ns, name);
  }

  getAlarm(ns: string, name: string): number | null {
    const row = this.sql.alarm.get(ns, name) as { at: number } | undefined;
    return row ? Number(row.at) : null;
  }

  setAlarm(ns: string, name: string, at: number): void {
    this.sql.setAlarm.run(ns, name, Math.round(at));
  }

  deleteAlarm(ns: string, name: string): void {
    this.sql.delAlarm.run(ns, name);
  }

  /**
   * An alarm about to run: its row is cleared (the handler sees no alarm, and may set a new one, as on the runtime)
   * and an in-flight row is kept, in one transaction, until `endAlarmRun`. A process that dies inside the handler
   * leaves the in-flight row, and the alarm runs again after a restart (`alarms`, `pendingAlarm`).
   */
  startAlarmRun(ns: string, name: string, at: number): void {
    this.transaction(() => {
      this.sql.delAlarm.run(ns, name);
      this.sql.startRun.run(ns, name, Math.round(at));
    });
  }

  endAlarmRun(ns: string, name: string): void {
    this.sql.endRun.run(ns, name);
  }

  /** The alarm an object should arm on load: its set alarm, else one whose run was cut short. */
  pendingAlarm(ns: string, name: string): number | null {
    const set = this.getAlarm(ns, name);
    if (set !== null) return set;
    const row = this.sql.run.get(ns, name) as { at: number } | undefined;
    return row ? Number(row.at) : null;
  }

  /** Every pending alarm, soonest first: what a restarted server schedules again. */
  alarms(): AlarmRow[] {
    return (this.sql.alarms.all() as { ns: string; name: string; at: number }[]).map((row) => ({
      ns: row.ns,
      name: row.name,
      at: Number(row.at),
    }));
  }

  /** How many objects of a kind hold at least one row (for a room kind: the rooms that exist). */
  countObjects(ns: string): number {
    return Number((this.sql.count.get(ns) as { n: number }).n);
  }

  objectNames(ns: string): string[] {
    return (this.sql.objects.all(ns) as { name: string }[]).map((row) => row.name);
  }

  close(): void {
    this.db.close();
  }

  private transaction(run: () => void): void {
    this.db.exec("BEGIN");
    try {
      run();
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}

/** Called when an object sets or deletes its alarm, so the host can (re)arm its timer. */
export type AlarmListener = (at: number | null) => void;

/** One object's view of the store: the `KeyValueStorage` the room logic runs over. */
export class SqliteStorage implements KeyValueStorage {
  /** The rows were replaced under its object (`ObjectNamespace.startOver`): nothing of it may be read or written now. */
  retired = false;

  constructor(
    private readonly kept: SqliteStore,
    readonly ns: string,
    readonly name: string,
    private readonly onAlarm?: AlarmListener,
  ) {}

  protected get store(): SqliteStore {
    if (this.retired) throw new Error("this object was replaced");
    return this.kept;
  }

  get<T>(key: string): Promise<T | undefined>;
  get<T>(keys: string[]): Promise<Map<string, T>>;
  async get<T>(key: string | string[]): Promise<T | undefined | Map<string, T>> {
    if (typeof key === "string") return this.store.get(this.ns, this.name, key) as T | undefined;
    if (key.length > MAX_BATCH) throw new Error(`get: more than ${MAX_BATCH} keys`);
    const found = new Map<string, T>();
    for (const k of key) {
      if (this.store.has(this.ns, this.name, k)) found.set(k, this.store.get(this.ns, this.name, k) as T);
    }
    return found;
  }

  put(key: string, value: unknown): Promise<void>;
  put(entries: Record<string, unknown>): Promise<void>;
  async put(key: string | Record<string, unknown>, value?: unknown): Promise<void> {
    const entries: [string, unknown][] = typeof key === "string" ? [[key, value]] : Object.entries(key);
    if (entries.length > MAX_BATCH) throw new Error(`put: more than ${MAX_BATCH} keys`);
    this.store.put(this.ns, this.name, entries);
    this.wrote(entries.length);
  }

  delete(key: string): Promise<boolean>;
  delete(keys: string[]): Promise<number>;
  async delete(key: string | string[]): Promise<boolean | number> {
    const keys = typeof key === "string" ? [key] : key;
    if (keys.length > MAX_BATCH) throw new Error(`delete: more than ${MAX_BATCH} keys`);
    const gone = this.store.delete(this.ns, this.name, keys);
    this.wrote(gone);
    return typeof key === "string" ? gone > 0 : gone;
  }

  async list<T>(options: { prefix?: string; start?: string; limit?: number }): Promise<Map<string, T>> {
    return this.store.list(this.ns, this.name, options) as Map<string, T>;
  }

  async deleteAll(): Promise<void> {
    this.store.clear(this.ns, this.name);
  }

  async getAlarm(): Promise<number | null> {
    return this.store.getAlarm(this.ns, this.name);
  }

  async setAlarm(scheduledTime: number): Promise<void> {
    this.store.setAlarm(this.ns, this.name, scheduledTime);
    this.alarmSet();
    this.onAlarm?.(scheduledTime);
  }

  async deleteAlarm(): Promise<void> {
    this.store.deleteAlarm(this.ns, this.name);
    this.onAlarm?.(null);
  }

  /** Hooks for the test variant, which counts rows the way the Worker tests' in-memory storage does. */
  protected wrote(_rows: number): void {}
  protected alarmSet(): void {}
}
