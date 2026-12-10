/**
 * The Worker's room tests over SQLite (issue #1393's "the existing room tests run against both"). The Worker's tests
 * build every store with `new MemoryStorage()` from its `test-support.ts` and read a few of its fields: `map` (the
 * rows), `alarm`, `alarmsSet` and `rowsWritten`. This store keeps its rows in SQLite through the same `SqliteStorage`
 * the server runs on, and offers those fields as views of the table, so the tests check the real store. Each instance
 * is its own object in one in-memory database. Not part of the server.
 */

import { serialize, deserialize } from "node:v8";
import { SqliteStorage, SqliteStore } from "./sqlite-store.js";

let shared: SqliteStore | null = null;
let made = 0;

/** A `Map`-like view of one object's rows: what the tests read, and the odd row they set or delete by hand. */
class RowsView {
  constructor(private readonly storage: SqliteTestStorage) {}

  private rows(): Map<string, unknown> {
    return this.storage.rows();
  }
  get size(): number {
    return this.rows().size;
  }
  get(key: string): unknown {
    return this.rows().get(key);
  }
  has(key: string): boolean {
    return this.rows().has(key);
  }
  set(key: string, value: unknown): this {
    this.storage.setRow(key, value);
    return this;
  }
  delete(key: string): boolean {
    return this.storage.deleteRow(key);
  }
  clear(): void {
    this.storage.clearRows();
  }
  keys(): MapIterator<string> {
    return this.rows().keys();
  }
  values(): MapIterator<unknown> {
    return this.rows().values();
  }
  entries(): MapIterator<[string, unknown]> {
    return this.rows().entries();
  }
  forEach(fn: (value: unknown, key: string) => void): void {
    this.rows().forEach(fn);
  }
  [Symbol.iterator](): MapIterator<[string, unknown]> {
    return this.entries();
  }
}

export class SqliteTestStorage extends SqliteStorage {
  /** Calls to `setAlarm`; each is a row written on the real storage. */
  alarmsSet = 0;
  /** Rows written so far: one per key put or deleted, the way the free plan counts them. */
  rowsWritten = 0;
  readonly map = new RowsView(this);

  constructor() {
    shared ??= new SqliteStore(":memory:");
    made += 1;
    super(shared, "TEST", `t${made}`);
  }

  get alarm(): number | null {
    return this.store.getAlarm(this.ns, this.name);
  }
  set alarm(at: number | null) {
    if (at === null) this.store.deleteAlarm(this.ns, this.name);
    else this.store.setAlarm(this.ns, this.name, at);
  }

  rows(): Map<string, unknown> {
    return this.store.list(this.ns, this.name, {});
  }
  setRow(key: string, value: unknown): void {
    this.store.put(this.ns, this.name, [[key, deserialize(serialize(value))]]);
  }
  deleteRow(key: string): boolean {
    return this.store.delete(this.ns, this.name, [key]) > 0;
  }
  clearRows(): void {
    this.store.clear(this.ns, this.name);
  }

  protected override wrote(rows: number): void {
    this.rowsWritten += rows;
  }
  protected override alarmSet(): void {
    this.alarmsSet += 1;
  }
}
