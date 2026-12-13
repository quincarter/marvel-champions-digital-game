/**
 * Test doubles: an in-memory storage, and a fake Durable Object namespace whose stubs call the class's `fetch`
 * directly (one instance per name, like the real thing). Not part of the Worker bundle.
 */

import {
  Account,
  AccountDirectory,
  AppGrant,
  GameRoom,
  GlobalStats,
  RateLimiter,
  ReplayQuota,
  RoomCode,
  RoomDirectory,
  SyncSpace,
  TransferRoom,
} from "./durable-objects.js";
import type {
  DurableObjectNamespaceLike,
  Env,
  KeyValueStorage,
  R2BucketLike,
  R2ObjectBodyLike,
  R2PutOptionsLike,
} from "./env.js";

/**
 * A test run may back every `MemoryStorage` with another store: the self-hosted room server (`@mc/room-server`) runs
 * these room tests over SQLite by setting this hook in its Vitest setup file. The store it returns must offer the same
 * test-facing fields (`map`, `alarm`, `alarmsSet`, `rowsWritten`).
 */
export const TEST_STORAGE_HOOK = "__mcTestStorage";

/** Like the real storage, rows are structured-cloned on write and on read: a stored object is never the live one. */
export class MemoryStorage implements KeyValueStorage {
  constructor() {
    const make = (globalThis as Record<string, unknown>)[TEST_STORAGE_HOOK] as (() => MemoryStorage) | undefined;
    if (make) return make();
  }

  readonly map = new Map<string, unknown>();
  alarm: number | null = null;
  /** Calls to `setAlarm`; each is a row written on the real storage. */
  alarmsSet = 0;
  /** Rows written so far: one per key put or deleted, the way the free plan counts them. */
  rowsWritten = 0;

  get<T>(key: string): Promise<T | undefined>;
  get<T>(keys: string[]): Promise<Map<string, T>>;
  async get<T>(key: string | string[]): Promise<T | undefined | Map<string, T>> {
    if (typeof key !== "string") {
      if (key.length > 128) throw new Error("get: more than 128 keys");
      const found = new Map<string, T>();
      for (const k of key) if (this.map.has(k)) found.set(k, structuredClone(this.map.get(k)) as T);
      return found;
    }
    return structuredClone(this.map.get(key)) as T | undefined;
  }
  put(key: string, value: unknown): Promise<void>;
  put(entries: Record<string, unknown>): Promise<void>;
  async put(key: string | Record<string, unknown>, value?: unknown): Promise<void> {
    if (typeof key !== "string") {
      const entries = Object.entries(key);
      if (entries.length > 128) throw new Error("put: more than 128 keys");
      for (const [k, v] of entries) this.map.set(k, structuredClone(v));
      this.rowsWritten += entries.length;
      return;
    }
    this.map.set(key, structuredClone(value));
    this.rowsWritten += 1;
  }
  delete(key: string): Promise<boolean>;
  delete(keys: string[]): Promise<number>;
  async delete(key: string | string[]): Promise<boolean | number> {
    if (typeof key !== "string") {
      if (key.length > 128) throw new Error("delete: more than 128 keys");
      let count = 0;
      for (const k of key) if (this.map.delete(k)) count += 1;
      this.rowsWritten += count;
      return count;
    }
    const existed = this.map.delete(key);
    if (existed) this.rowsWritten += 1;
    return existed;
  }
  async list<T>(options: { prefix?: string; start?: string; limit?: number }): Promise<Map<string, T>> {
    const keys = [...this.map.keys()]
      .filter((k) => k.startsWith(options.prefix ?? "") && (options.start === undefined || k >= options.start))
      .sort();
    return new Map(keys.slice(0, options.limit).map((k) => [k, this.map.get(k) as T]));
  }
  async deleteAll(): Promise<void> {
    this.map.clear();
  }
  async getAlarm(): Promise<number | null> {
    return this.alarm;
  }
  async setAlarm(scheduledTime: number): Promise<void> {
    this.alarm = scheduledTime;
    this.alarmsSet += 1;
  }
  async deleteAlarm(): Promise<void> {
    this.alarm = null;
  }
}

/** An in-memory R2 bucket: honors `onlyIf: { etagDoesNotMatch: "*" }` the way R2 does (null when the key is taken). */
export class MemoryR2 implements R2BucketLike {
  readonly objects = new Map<string, { text: string; options: R2PutOptionsLike }>();
  puts = 0;
  gets = 0;

  async get(key: string): Promise<R2ObjectBodyLike | null> {
    this.gets += 1;
    const object = this.objects.get(key);
    if (!object) return null;
    return { body: new Response(object.text).body!, text: async () => object.text };
  }

  async put(key: string, value: string, options: R2PutOptionsLike = {}): Promise<object | null> {
    this.puts += 1;
    if (options.onlyIf?.etagDoesNotMatch === "*" && this.objects.has(key)) return null;
    this.objects.set(key, { text: value, options });
    return { key };
  }
}

export interface FakeNamespace<T> extends DurableObjectNamespaceLike {
  readonly instances: Map<string, { object: T; storage: MemoryStorage }>;
}

export function fakeNamespace<T extends { fetch(request: Request): Promise<Response> }>(
  make: (storage: MemoryStorage) => T,
): FakeNamespace<T> {
  const instances = new Map<string, { object: T; storage: MemoryStorage }>();
  // A real Durable Object runs one request at a time across its storage awaits (the input gate); queue to match.
  const queues = new Map<string, Promise<unknown>>();
  return {
    instances,
    idFromName: (name) => ({ name }),
    get(id) {
      const name = (id as { name: string }).name;
      let entry = instances.get(name);
      if (!entry) {
        const storage = new MemoryStorage();
        entry = { object: make(storage), storage };
        instances.set(name, entry);
      }
      const target = entry;
      return {
        fetch(request: Request) {
          const run = (queues.get(name) ?? Promise.resolve()).then(() => target.object.fetch(request));
          queues.set(
            name,
            run.catch(() => undefined),
          );
          return run;
        },
      };
    },
  };
}

export interface TestEnv extends Env {
  TRANSFER_ROOM: FakeNamespace<TransferRoom>;
  RATE_LIMITER: FakeNamespace<RateLimiter>;
  SYNC_SPACE: FakeNamespace<SyncSpace>;
  GLOBAL_STATS: FakeNamespace<GlobalStats>;
  REPLAYS: MemoryR2;
  REPLAY_QUOTA: FakeNamespace<ReplayQuota>;
  GAME_ROOM: FakeNamespace<GameRoom>;
  ROOM_CODE: FakeNamespace<RoomCode>;
  ROOM_DIRECTORY: FakeNamespace<RoomDirectory>;
  ACCOUNT: FakeNamespace<Account>;
  ACCOUNT_DIRECTORY: FakeNamespace<AccountDirectory>;
  APP_GRANT: FakeNamespace<AppGrant>;
}

export function makeEnv(overrides: Partial<Env> = {}): TestEnv {
  const env = {
    TRANSFER_ROOM: fakeNamespace((storage) => new TransferRoom({ storage })),
    RATE_LIMITER: fakeNamespace((storage) => new RateLimiter({ storage })),
    SYNC_SPACE: fakeNamespace((storage) => new SyncSpace({ storage })),
    GLOBAL_STATS: fakeNamespace((storage) => new GlobalStats({ storage })),
    // The room gets the env itself, so it reaches the ROOM_CODE binding the way the deployed one does.
    GAME_ROOM: fakeNamespace(
      (storage) => new GameRoom({ storage, acceptWebSocket() {}, getWebSockets: () => [] }, env),
    ),
    ROOM_CODE: fakeNamespace((storage) => new RoomCode({ storage })),
    ROOM_DIRECTORY: fakeNamespace((storage) => new RoomDirectory({ storage })),
    // The account object reads ACCOUNT_KEY_SECRET from the env itself, as the deployed one does.
    ACCOUNT: fakeNamespace((storage) => new Account({ storage }, env)),
    ACCOUNT_DIRECTORY: fakeNamespace((storage) => new AccountDirectory({ storage })),
    APP_GRANT: fakeNamespace((storage) => new AppGrant({ storage })),
    REPLAYS: new MemoryR2(),
    REPLAY_QUOTA: fakeNamespace((storage) => new ReplayQuota({ storage })),
    TRANSFERS_ENABLED: "true",
    REPLAYS_ENABLED: "true",
    ROOMS_ENABLED: "true",
    MAX_REPLAY_BYTES: "1000",
    SYNC_ENABLED: "true",
    GLOBAL_STATS_ENABLED: "true",
    MAX_UPLOAD_BYTES: "1000",
    ALLOWED_ORIGINS:
      "https://marvel-champions-digital-game.netlify.app,https://*--marvel-champions-digital-game.netlify.app,http://localhost:*",
    ...overrides,
  } as TestEnv;
  return env;
}

export const PROOF = "A".repeat(43);
export const OTHER_PROOF = "B".repeat(43);
