/**
 * This device's save data as sync's logical records (`sync-types.ts` has the key scheme), and the way back: records
 * another device changed are written into the right store, and deletions removed.
 *
 * It reads and writes the same databases an export does (`SAVED_DATABASES`, plus the `mc-*` `localStorage` entries
 * except the per-device ones, `save-data/device-keys.ts`), generically: a store added to the spec list is picked up with
 * no change here, as one record per row under `db:<database>:<store>:<key>`. Only `mc-saves` is special, because a
 * game is too big for one record and its parts change at different rates: per game a `meta` record (the summary row
 * plus `logHash`, so two devices can compare logs without reading them), a `baseline`, and the command log in chunks
 * of `LOG_CHUNK` by seq, so a turn usually rewrites one chunk.
 *
 * A snapshot is cheap when little changed: per game it keeps the baseline and chunk records of the last read, keyed by
 * the meta's (updatedAt, commandCount, status), and re-reads a game's baseline and log only when that changed. The
 * cache lives in the instance (one session) and a game this instance wrote is dropped from it.
 *
 * Apply never writes the game being played (`openGameId`): its session holds the log in memory and would append over
 * it. The sync engine filters those out; asking for one here is a bug, so it throws rather than skipping. Apply is
 * atomic per database (a failed request aborts that database's transaction), not across databases.
 *
 * A store or database this build doesn't know (written by a newer build) is neither read nor written: records for it
 * are ignored on apply. The spec list, the factory and `localStorage` are injectable so tests run on `fake-indexeddb`.
 */
import { PACK_SETTINGS_KEY, notePackSettingsWritten } from "../packs/pack-settings-store.js";
import {
  compareStamps,
  isOnlineCopy,
  stampOf as campaignStampOf,
  type StampSource,
} from "../campaign/campaign-stamp.js";
import { withoutCloudRun } from "../engine/campaign-storage.js";
import { isCampaignRows, stampedWrite, withoutLocalToken } from "../engine/campaign-token.js";
import {
  SAVED_DATABASES,
  SAVED_LOCAL_STORAGE_PREFIX,
  type DatabaseSpec,
  type StoreSpec,
} from "../save-data/databases.js";
import { isSyncExcludedKey } from "../save-data/device-keys.js";
import { committed, open, savedKeys, settle, type KeyValueStorage } from "../save-data/save-data.js";
import { LOG_CHUNK, type ApplyResult, type LogicalRecord, type ReplaceableLocalSaveData } from "./sync-types.js";

export interface LocalSaveDataDeps {
  readonly indexedDB: IDBFactory;
  /** `null` where `localStorage` is missing: only the databases sync. */
  readonly localStorage: KeyValueStorage | null;
  readonly openGameId: () => string | null;
  /** The databases to map; defaults to `SAVED_DATABASES`. */
  readonly databases?: readonly DatabaseSpec[];
  /** Ids for `copyGame`; defaults to `crypto.randomUUID`. */
  readonly newId?: () => string;
}

const SAVES_DB = "mc-saves";
const GAME_STORES = new Set(["games", "baselines", "commands"]);

interface GameMeta {
  readonly id: string;
  readonly status?: string;
  readonly updatedAt?: number;
  readonly commandCount?: number;
  readonly campaignId?: string | null;
  readonly [field: string]: unknown;
}

interface CommandRow {
  readonly gameId: string;
  readonly seq: number;
  readonly command: unknown;
}

/** JSON with object keys sorted at every level, so equal values always serialize the same. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return Object.fromEntries(
        Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      );
    }
    return v;
  });
}

function base64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** SHA-256 of the canonical JSON of `value`, in unpadded base64url. */
export async function hashValue(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(value) ?? "null");
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
}

function pathValue(row: unknown, path: string): unknown {
  let at: unknown = row;
  for (const part of path.split(".")) {
    if (at === null || typeof at !== "object") return undefined;
    at = (at as Record<string, unknown>)[part];
  }
  return at;
}

/**
 * One key part as text, losslessly: a number is `#123`, and in a string "%" "/" and a leading "#" are percent-escaped,
 * so "/" can join a compound key's parts and a number never reads as a string (or the reverse).
 */
function encodePart(part: unknown): string {
  if (typeof part === "number") return `#${part}`;
  return String(part).replace(/%/g, "%25").replace(/\//g, "%2F").replace(/^#/, "%23");
}

function decodePart(text: string): string | number {
  if (text.startsWith("#")) return Number(text.slice(1));
  return text.replace(/%2F/g, "/").replace(/%23/g, "#").replace(/%25/g, "%");
}

/** A row's logical key part: its key path value, a compound key's parts joined with "/". */
function rowKey(store: StoreSpec, row: unknown): string {
  const paths = typeof store.keyPath === "string" ? [store.keyPath] : store.keyPath;
  return paths.map((path) => encodePart(pathValue(row, path))).join("/");
}

/** The IndexedDB key a logical key part names. */
function storeKey(store: StoreSpec, key: string): IDBValidKey {
  const parts = key.split("/").map(decodePart);
  return typeof store.keyPath === "string" ? parts[0]! : parts;
}

type GameKey =
  | { readonly id: string; readonly part: "meta" }
  | { readonly id: string; readonly part: "baseline" }
  | { readonly id: string; readonly part: "log"; readonly n: number };

function parseGameKey(key: string): GameKey | null {
  const match = /^game:(.+):(meta|baseline|log:(\d+))$/.exec(key);
  if (!match) return null;
  const id = match[1]!;
  if (match[2] === "meta") return { id, part: "meta" };
  if (match[2] === "baseline") return { id, part: "baseline" };
  return { id, part: "log", n: Number(match[3]) };
}

/** A key's `db:<database>:<store>:<key>` parts; the key may itself contain ":". */
function parseDbKey(key: string): { database: string; store: string; key: string } | null {
  const match = /^db:([^:]+):([^:]+):(.*)$/s.exec(key);
  return match ? { database: match[1]!, store: match[2]!, key: match[3]! } : null;
}

const chunkRange = (id: string, n: number): IDBKeyRange =>
  IDBKeyRange.bound([id, n * LOG_CHUNK], [id, (n + 1) * LOG_CHUNK], false, true);

const wholeLog = (id: string): IDBKeyRange => IDBKeyRange.bound([id, 0], [id, Infinity]);

/** The game a logical key belongs to, if it is a game key. */
function gameIdOf(key: string): string | null {
  return parseGameKey(key)?.id ?? null;
}

/**
 * Whether a set of a game's records (as `copyGame` takes them) is a campaign game: "keep both" isn't offered for one.
 */
export function isCampaignGame(records: readonly { key: string; value: unknown }[]): boolean {
  const meta = records.find((record) => parseGameKey(record.key)?.part === "meta")?.value as GameMeta | undefined;
  return meta?.campaignId != null;
}

const isSavesSpec = (spec: DatabaseSpec): boolean =>
  spec.name === SAVES_DB && [...GAME_STORES].every((name) => spec.stores.some((s) => s.name === name));

interface GameCacheEntry {
  readonly sig: string;
  readonly logHash: string;
  readonly baseline: LogicalRecord | null;
  readonly chunks: readonly LogicalRecord[];
}

type Write = { readonly key: string; readonly value: unknown };

/** What the stamp reads of a campaign row a sync carries (the local token is stripped from it, so it reads as 0). */
const stampSourceOf = (row: object): StampSource => {
  const r = row as Partial<StampSource>;
  return {
    id: String(r.id),
    revision: r.revision ?? 0,
    writeId: r.writeId ?? "",
    ...(r.line ? { line: r.line } : {}),
    ...(r.online ? { online: r.online } : {}),
  };
};

/**
 * Whether an incoming row is kept out in favour of the row this device holds: an incoming online copy always is (copies
 * never sync), and an incoming own run is when the held row is an online copy the run is not equal to or ahead of (a copy
 * that is newer, or diverged from it, is never silently replaced; the player can still Replace or delete it).
 */
function keepsHeld(incoming: object, held: object | undefined): boolean {
  if (isOnlineCopy(incoming)) return true;
  if (!held || !isOnlineCopy(held)) return false;
  const order = compareStamps(campaignStampOf(stampSourceOf(incoming)), campaignStampOf(stampSourceOf(held)));
  return order !== "equal" && order !== "ahead";
}

export class IdbLocalSaveData implements ReplaceableLocalSaveData {
  readonly #deps: LocalSaveDataDeps;
  readonly #specs: readonly DatabaseSpec[];
  readonly #cache = new Map<string, GameCacheEntry>();

  constructor(deps: LocalSaveDataDeps) {
    this.#deps = deps;
    this.#specs = deps.databases ?? SAVED_DATABASES;
  }

  openGameId(): string | null {
    return this.#deps.openGameId();
  }

  async snapshot(): Promise<readonly LogicalRecord[]> {
    const records: LogicalRecord[] = [];
    for (const spec of this.#specs) {
      const saves = isSavesSpec(spec);
      if (saves) records.push(...(await this.#gameRecords(spec)));
      const rows = await this.#readDatabase(spec, saves ? GAME_STORES : new Set());
      for (const store of spec.stores) {
        if (saves && GAME_STORES.has(store.name)) continue;
        for (const value of rows.get(store.name) ?? []) {
          // An online copy stays on the device that received it (docs/online-campaigns.md 6.2): it is left out of the snapshot.
          // The engine reads a key missing here as a delete only when it has synced that key before, and no copy was ever
          // pushed, so a held copy is never mistaken for a deletion; and a remote delete never reaches it (see apply).
          if (isCampaignRows(spec.name, store.name) && isOnlineCopy(value as object)) continue;
          const stamp = rowStamp(value);
          // A campaign row's write token is local to this device's storage: it is in no synced value and no hash.
          const carried = isCampaignRows(spec.name, store.name) ? withoutLocalToken(value as object) : value;
          records.push({
            key: `db:${spec.name}:${store.name}:${rowKey(store, value)}`,
            value: carried,
            hash: await hashValue(carried),
            stamp,
          });
        }
      }
    }
    const storage = this.#deps.localStorage;
    if (storage) {
      for (const key of savedKeys(storage).sort()) {
        if (isSyncExcludedKey(key)) continue;
        const value = storage.getItem(key);
        if (value !== null) records.push({ key: `ls:${key}`, value, hash: await hashValue(value), stamp: 0 });
      }
    }
    return records;
  }

  /** Every row of `spec`'s stores except `skip`, in one read transaction. */
  async #readDatabase(spec: DatabaseSpec, skip: ReadonlySet<string>): Promise<Map<string, unknown[]>> {
    const names = spec.stores.map((store) => store.name).filter((name) => !skip.has(name));
    if (names.length === 0) return new Map();
    const db = await open(this.#deps.indexedDB, spec);
    try {
      const transaction = db.transaction(names, "readonly");
      const done = committed(transaction);
      const all = await Promise.all(names.map((name) => settle(transaction.objectStore(name).getAll())));
      await done;
      return new Map(names.map((name, i) => [name, all[i] as unknown[]]));
    } finally {
      db.close();
    }
  }

  async #gameRecords(spec: DatabaseSpec): Promise<LogicalRecord[]> {
    const db = await open(this.#deps.indexedDB, spec);
    try {
      const listing = db.transaction("games", "readonly");
      const listed = committed(listing);
      const metas = await settle(listing.objectStore("games").getAll() as IDBRequest<GameMeta[]>);
      await listed;
      const records: LogicalRecord[] = [];
      const seen = new Set<string>();
      for (const listedMeta of metas.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))) {
        const id = listedMeta.id;
        let meta = listedMeta;
        let entry = this.#cache.get(id);
        if (!entry || entry.sig !== sigOf(meta)) {
          // The meta is re-read with the log so the two agree even if a command landed since the listing.
          const reading = db.transaction(["games", "baselines", "commands"], "readonly");
          const read = committed(reading);
          const [fresh, baseline, rows] = await Promise.all([
            settle(reading.objectStore("games").get(id) as IDBRequest<GameMeta | undefined>),
            settle(reading.objectStore("baselines").get(id)),
            settle(reading.objectStore("commands").getAll(wholeLog(id)) as IDBRequest<CommandRow[]>),
          ]);
          await read;
          if (!fresh) continue;
          meta = fresh;
          entry = await buildEntry(meta, baseline, rows);
          this.#cache.set(id, entry);
        }
        seen.add(id);
        // "incompatible" is only this build's judgement that it can't read the game (its stamp is untouched, so it
        // could not win a merge either): sync sees the status the game had, so the device that can play it keeps it.
        const synced = meta.status === "incompatible" ? { ...meta, status: "active" } : meta;
        const value = { ...synced, logHash: entry.logHash };
        records.push({ key: `game:${id}:meta`, value, hash: await hashValue(value), stamp: stampOf(meta) });
        if (entry.baseline) records.push(entry.baseline);
        records.push(...entry.chunks);
      }
      for (const id of [...this.#cache.keys()]) if (!seen.has(id)) this.#cache.delete(id);
      return records;
    } finally {
      db.close();
    }
  }

  async copiesAt(keys: readonly string[]): Promise<readonly Write[]> {
    const found: Write[] = [];
    await this.#onCampaignRows(keys, "readonly", (rows, at, key) => {
      const read = rows.get(at) as IDBRequest<object | undefined>;
      read.onsuccess = () => {
        if (read.result && isOnlineCopy(read.result)) found.push({ key, value: read.result });
      };
    });
    return found;
  }

  async removeCopies(keys: readonly string[]): Promise<void> {
    await this.#onCampaignRows(keys, "readwrite", (rows, at) => {
      const read = rows.get(at) as IDBRequest<object | undefined>;
      read.onsuccess = () => {
        if (read.result && isOnlineCopy(read.result)) rows.delete(at);
      };
    });
  }

  async restoreCopies(copies: readonly Write[]): Promise<void> {
    const values = new Map(copies.map((copy) => [copy.key, copy.value]));
    await this.#onCampaignRows([...values.keys()], "readwrite", (rows, at, key) => {
      const read = rows.get(at) as IDBRequest<object | undefined>;
      read.onsuccess = () => {
        if (read.result === undefined) rows.put(values.get(key));
      };
    });
  }

  /** Runs `each` for every one of `keys` that names a campaign row, in one transaction per store. */
  async #onCampaignRows(
    keys: readonly string[],
    mode: IDBTransactionMode,
    each: (rows: IDBObjectStore, at: IDBValidKey, key: string) => void,
  ): Promise<void> {
    for (const spec of this.#specs) {
      for (const store of spec.stores) {
        if (!isCampaignRows(spec.name, store.name)) continue;
        const mine = keys.flatMap((key) => {
          const parsed = parseDbKey(key);
          return parsed?.database === spec.name && parsed.store === store.name ? [{ key, at: parsed.key }] : [];
        });
        if (mine.length === 0) continue;
        const db = await open(this.#deps.indexedDB, spec);
        try {
          const transaction = db.transaction(store.name, mode);
          const done = committed(transaction);
          const rows = transaction.objectStore(store.name);
          for (const { key, at } of mine) each(rows, storeKey(store, at), key);
          await done;
        } finally {
          db.close();
        }
      }
    }
  }

  async keptKeys(): Promise<ReadonlySet<string>> {
    const keys = new Set<string>();
    for (const spec of this.#specs) {
      const campaigns = spec.stores.filter((store) => isCampaignRows(spec.name, store.name));
      if (campaigns.length === 0) continue;
      const others = new Set(spec.stores.filter((store) => !campaigns.includes(store)).map((store) => store.name));
      const rows = await this.#readDatabase(spec, others);
      for (const store of campaigns) {
        for (const value of rows.get(store.name) ?? []) {
          if (
            (value as { online?: { cloudRun?: string } }).online?.cloudRun === "held" &&
            isOnlineCopy(value as object)
          )
            keys.add(`db:${spec.name}:${store.name}:${rowKey(store, value)}`);
        }
      }
    }
    return keys;
  }

  async settleCloudRuns(keep?: ReadonlySet<string>): Promise<void> {
    for (const spec of this.#specs) {
      const campaigns = spec.stores.filter((store) => isCampaignRows(spec.name, store.name));
      for (const store of campaigns) {
        const db = await open(this.#deps.indexedDB, spec);
        try {
          // One transaction per store: every copy's flag is read and cleared together, so nothing is half cleared.
          const transaction = db.transaction(store.name, "readwrite");
          const done = committed(transaction);
          const rows = transaction.objectStore(store.name);
          const read = rows.getAll() as IDBRequest<object[]>;
          read.onsuccess = () => {
            for (const row of read.result) {
              if (keep?.has(`db:${spec.name}:${store.name}:${rowKey(store, row)}`)) continue;
              // Only the mark changes: no new revision or line (the copy stays the same copy to a room and to a stamp).
              const plain = withoutCloudRun(row);
              if (plain !== row) rows.put(plain);
            }
          };
          await done;
        } finally {
          db.close();
        }
      }
    }
  }

  async apply(write: readonly Write[], deleted: readonly string[]): Promise<ApplyResult> {
    const playing = this.#deps.openGameId();
    if (playing !== null) {
      for (const key of [...write.map((w) => w.key), ...deleted]) {
        if (gameIdOf(key) === playing)
          throw new Error(`sync must not write the game being played (${playing}): ${key}`);
      }
    }
    this.#validate(write, deleted);
    for (const key of [...write.map((w) => w.key), ...deleted]) {
      const id = gameIdOf(key);
      if (id !== null) this.#cache.delete(id);
    }
    const kept: string[] = [];
    const ignored: string[] = [];
    for (const spec of this.#specs) {
      const done = await this.#writeDatabase(spec, write, deleted);
      kept.push(...done.kept);
      ignored.push(...done.ignored);
    }
    const storage = this.#deps.localStorage;
    if (storage) {
      for (const key of deleted) if (key.startsWith("ls:")) storage.removeItem(key.slice(3));
      for (const { key, value } of write) {
        if (key.startsWith("ls:") && typeof value === "string") storage.setItem(key.slice(3), value);
      }
      // The deck builder's lifts are read from these settings once per change (`packSettingsEpoch`).
      if ([...deleted, ...write.map((row) => row.key)].includes(`ls:${PACK_SETTINGS_KEY}`)) notePackSettingsWritten();
    }
    return { kept, ignored };
  }

  /**
   * A join's "replace" deletes with this (`ReplaceableLocalSaveData.deleteUnchanged`): each row is read, compared with
   * the staged value and deleted inside one transaction per database, so a save edited since the staging snapshot (in
   * another tab, or by this one) is left, not lost (Codex review, PR #1403). A game is compared by its meta row, as a
   * snapshot reads it, without the log hash: every command written moves the meta (`sigOf`), the same signal the
   * snapshot's cache trusts.
   */
  async deleteUnchanged(expected: readonly Write[]): Promise<readonly string[]> {
    const keys = expected.map((record) => record.key);
    const playing = this.#deps.openGameId();
    if (playing !== null) {
      for (const key of keys) {
        if (gameIdOf(key) === playing)
          throw new Error(`sync must not write the game being played (${playing}): ${key}`);
      }
    }
    this.#validate([], keys);
    for (const key of keys) {
      const id = gameIdOf(key);
      if (id !== null) this.#cache.delete(id);
    }
    const changed: string[] = [];
    for (const spec of this.#specs) changed.push(...(await this.#deleteUnchangedIn(spec, expected)));
    const storage = this.#deps.localStorage;
    if (storage) {
      for (const { key, value } of expected) {
        if (!key.startsWith("ls:")) continue;
        const now = storage.getItem(key.slice(3));
        if (now === null) continue;
        if (now === value) storage.removeItem(key.slice(3));
        else changed.push(key);
      }
    }
    return changed;
  }

  /** One database's share of `deleteUnchanged`, compared and deleted in one transaction; answers the keys it left. */
  async #deleteUnchangedIn(spec: DatabaseSpec, expected: readonly Write[]): Promise<string[]> {
    const saves = isSavesSpec(spec);
    const stores = new Map(spec.stores.map((store) => [store.name, store]));
    const rows: { key: string; store: StoreSpec; id: string; value: unknown }[] = [];
    const games = new Map<string, { meta: unknown; hasMeta: boolean; keys: string[] }>();
    for (const { key, value } of expected) {
      const parsed = parseDbKey(key);
      const store = parsed && parsed.database === spec.name ? stores.get(parsed.store) : undefined;
      if (parsed && store) rows.push({ key, store, id: parsed.key, value });
      const game = saves ? parseGameKey(key) : null;
      if (!game) continue;
      const entry = games.get(game.id) ?? { meta: undefined, hasMeta: false, keys: [] };
      entry.keys.push(key);
      if (game.part === "meta") {
        const { logHash: _logHash, ...meta } = (value ?? {}) as GameMeta & { logHash?: string };
        entry.meta = meta;
        entry.hasMeta = true;
      }
      games.set(game.id, entry);
    }
    const changed: string[] = [];
    for (const [id, game] of games) {
      if (!game.hasMeta) {
        changed.push(...game.keys);
        games.delete(id);
      }
    }
    if (rows.length === 0 && games.size === 0) return changed;
    const db = await open(this.#deps.indexedDB, spec);
    try {
      const playing = this.#deps.openGameId();
      if (saves && playing !== null && games.has(playing)) {
        throw new Error(`sync must not write the game being played (${playing})`);
      }
      const transaction = db.transaction(
        spec.stores.map((store) => store.name),
        "readwrite",
      );
      const done = committed(transaction);
      for (const { key, store, id, value } of rows) {
        const objects = transaction.objectStore(store.name);
        const at = storeKey(store, id);
        const read = objects.get(at);
        read.onsuccess = () => {
          const row = read.result as unknown;
          if (row === undefined) return;
          const carried = isCampaignRows(spec.name, store.name) ? withoutLocalToken(row as object) : row;
          if (canonicalJson(carried) === canonicalJson(value)) objects.delete(at);
          else changed.push(key);
        };
      }
      for (const [id, game] of games) {
        const metas = transaction.objectStore("games");
        const read = metas.get(id) as IDBRequest<GameMeta | undefined>;
        read.onsuccess = () => {
          const meta = read.result;
          if (meta === undefined) return;
          const synced = meta.status === "incompatible" ? { ...meta, status: "active" } : meta;
          if (canonicalJson(synced) !== canonicalJson(game.meta)) {
            changed.push(...game.keys);
            return;
          }
          metas.delete(id);
          transaction.objectStore("baselines").delete(id);
          transaction.objectStore("commands").delete(wholeLog(id));
        };
      }
      await done;
    } finally {
      db.close();
    }
    return changed;
  }

  /** Rejects records that are malformed or aimed at something sync must not write, before anything is written. */
  #validate(write: readonly Write[], deleted: readonly string[]): void {
    const lsName = (key: string): string | null => (key.startsWith("ls:") ? key.slice(3) : null);
    for (const key of [...write.map((w) => w.key), ...deleted]) {
      const name = lsName(key);
      if (name !== null && (!name.startsWith(SAVED_LOCAL_STORAGE_PREFIX) || isSyncExcludedKey(name))) {
        throw new Error(`sync does not carry the local setting ${name}`);
      }
      if (key.startsWith(`db:${SAVES_DB}:`)) throw new Error(`saved games sync as game records, not ${key}`);
    }
    for (const { key, value } of write) {
      const game = parseGameKey(key);
      if (!game) continue;
      const object = value as Record<string, unknown> | null;
      if (game.part === "meta" && object?.["id"] !== game.id) throw new Error(`${key}: the meta is for another game`);
      if (game.part === "baseline" && object?.["gameId"] !== game.id)
        throw new Error(`${key}: the baseline is for another game`);
      if (game.part === "log") {
        const commands = object?.["commands"];
        if (!Array.isArray(commands) || commands.length > LOG_CHUNK) throw new Error(`${key}: not a log chunk`);
      }
    }
  }

  /** One database's share of an apply, in one transaction. Records of stores this build doesn't have are ignored. */
  async #writeDatabase(
    spec: DatabaseSpec,
    write: readonly Write[],
    deleted: readonly string[],
  ): Promise<{ kept: string[]; ignored: string[] }> {
    const saves = isSavesSpec(spec);
    const stores = new Map(spec.stores.map((store) => [store.name, store]));
    const mine = (key: string): { store: StoreSpec; key: string } | null => {
      const parsed = parseDbKey(key);
      const store = parsed && parsed.database === spec.name ? stores.get(parsed.store) : undefined;
      return parsed && store ? { store, key: parsed.key } : null;
    };
    const gameDeletes = saves ? deleted.map((key) => parseGameKey(key)).filter((k): k is GameKey => k !== null) : [];
    const gameWrites = saves
      ? write.flatMap((w) => {
          const parsed = parseGameKey(w.key);
          return parsed ? [{ parsed, value: w.value }] : [];
        })
      : [];
    const dbDeletes = deleted.flatMap((key) => {
      const found = mine(key);
      return found ? [found] : [];
    });
    const dbWrites = write.flatMap((w) => {
      const found = mine(w.key);
      return found ? [{ ...found, value: w.value, logical: w.key }] : [];
    });
    /** Logical keys of incoming own runs this device kept its online copy over, see `keepsHeld`. */
    const kept: string[] = [];
    /** Logical keys of incoming online copies, which are never taken. */
    const ignored: string[] = [];
    if (!gameDeletes.length && !gameWrites.length && !dbDeletes.length && !dbWrites.length) return { kept, ignored };

    const db = await open(this.#deps.indexedDB, spec);
    try {
      // The game may have been opened while the database was opening: look again, right before the transaction.
      const playing = this.#deps.openGameId();
      if (saves && playing !== null) {
        const touched = [...gameDeletes, ...gameWrites.map((w) => w.parsed)].some((k) => k.id === playing);
        if (touched) throw new Error(`sync must not write the game being played (${playing})`);
      }
      const transaction = db.transaction(
        spec.stores.map((store) => store.name),
        "readwrite",
      );
      const done = committed(transaction);
      try {
        // Deletions first, so a game removed and written in one apply ends up written.
        for (const { store, key } of dbDeletes) {
          const rows = transaction.objectStore(store.name);
          if (!isCampaignRows(spec.name, store.name)) {
            rows.delete(storeKey(store, key));
            continue;
          }
          // A remote delete never removes an online copy: copies are this device's own (docs/online-campaigns.md 6.2).
          const read = rows.get(storeKey(store, key)) as IDBRequest<object | undefined>;
          read.onsuccess = () => {
            if (!isOnlineCopy(read.result)) return void rows.delete(storeKey(store, key));
            // The copy stays, but the cloud's run it was kept against is gone: it is a plain copy again (it can be promoted).
            const held = read.result as object;
            const plain = withoutCloudRun(held);
            if (plain !== held) rows.put(plain);
          };
        }
        await this.#writeGames(transaction, gameDeletes, gameWrites);
        for (const { store, value, logical } of dbWrites) {
          const rows = transaction.objectStore(store.name);
          if (!isCampaignRows(spec.name, store.name)) {
            rows.put(value);
            continue;
          }
          // A remote campaign row goes through the same write path as a local one: it replaces the row with this
          // device's next
          // revision and a fresh write id (inside this transaction), so any compensation holding the old token
          // conflicts.
          const key = (value as { id?: string }).id;
          const read = rows.get(key as IDBValidKey) as IDBRequest<object | undefined>;
          read.onsuccess = () => {
            const previous = read.result as Record<string, unknown> | undefined;
            // Copies never come through sync (docs/online-campaigns.md 6.2): an incoming copy is ignored, whatever this device
            // holds. An incoming own run replaces a local copy only when it is equal to or ahead of it; behind or diverged,
            // the copy stays (reported as kept, so the engine does not take the key as held and later delete it remotely).
            if (keepsHeld(value as object, previous)) {
              // An incoming copy row is only ignored (nothing waits on it); a run kept against a held copy is looked at again
              // once the copy is gone, so only that one is reported as kept.
              if (isOnlineCopy(value as object)) {
                ignored.push(logical);
                return;
              }
              kept.push(logical);
              // The copy remembers that the player's own run is in the cloud: it cannot be promoted over it (`isCloudRunCopy`).
              // Written as it is but for the mark: no new revision or line, so it stays the same copy to a room and to a stamp.
              // This write deliberately skips `stampedWrite`: a flag is sync's own bookkeeping on the copy, not an edit of the run.
              const mark = (previous as { online?: object } | undefined)?.online as { cloudRun?: string } | undefined;
              if (!isOnlineCopy(value as object) && mark && mark.cloudRun !== "held")
                rows.put({ ...previous, online: { ...mark, cloudRun: "held" } });
              return;
            }
            rows.put(stampedWrite(value as object, previous));
          };
        }
      } catch (cause) {
        // One bad record undoes the database's whole share, so a retry starts from where this began.
        transaction.abort();
        await done.catch(() => undefined);
        throw cause;
      }
      await done;
      return { kept, ignored };
    } finally {
      db.close();
    }
  }

  /** Game deletes and writes inside `transaction`. Several games can be in progress, so no status is changed. */
  async #writeGames(
    transaction: IDBTransaction,
    deletes: readonly GameKey[],
    writes: readonly { parsed: GameKey; value: unknown }[],
  ): Promise<void> {
    if (!deletes.length && !writes.length) return;
    const games = transaction.objectStore("games");
    const commands = transaction.objectStore("commands");
    for (const k of deletes) {
      if (k.part === "meta") {
        games.delete(k.id);
        transaction.objectStore("baselines").delete(k.id);
        commands.delete(wholeLog(k.id));
      } else if (k.part === "baseline") {
        transaction.objectStore("baselines").delete(k.id);
      } else {
        commands.delete(chunkRange(k.id, k.n));
      }
    }
    for (const { parsed, value } of writes) {
      if (parsed.part === "meta") {
        const { logHash: _logHash, ...meta } = value as GameMeta & { logHash?: string };
        games.put(meta);
      } else if (parsed.part === "baseline") {
        transaction.objectStore("baselines").put(value);
      } else {
        // The chunk is the whole range: rows past its end (a remote undo) go.
        commands.delete(chunkRange(parsed.id, parsed.n));
        (value as { commands: unknown[] }).commands.forEach((command, i) => {
          commands.put({ gameId: parsed.id, seq: parsed.n * LOG_CHUNK + i, command } satisfies CommandRow);
        });
      }
    }
  }

  async copyGame(records: readonly Write[], under?: string): Promise<string> {
    if (isCampaignGame(records)) throw new Error("a campaign game can't be kept as a second copy");
    const spec = this.#specs.find(isSavesSpec);
    if (!spec) throw new Error("no saved-games database to copy into");
    const id = under ?? (this.#deps.newId ?? (() => crypto.randomUUID()))();
    const db = await open(this.#deps.indexedDB, spec);
    try {
      const transaction = db.transaction(["games", "baselines", "commands"], "readwrite");
      const done = committed(transaction);
      try {
        // Already copied under this id, and maybe played since: left as it is.
        if (under !== undefined && (await settle(transaction.objectStore("games").get(under))) !== undefined) {
          await done;
          return under;
        }
        const renamed: { parsed: GameKey; value: unknown }[] = [];
        for (const { key, value } of records) {
          const parsed = parseGameKey(key);
          if (!parsed) continue;
          if (parsed.part === "meta") {
            const meta = value as GameMeta;
            renamed.push({ parsed: { id, part: "meta" }, value: { ...meta, id } });
          } else if (parsed.part === "baseline") {
            renamed.push({ parsed: { id, part: "baseline" }, value: { ...(value as object), gameId: id } });
          } else {
            renamed.push({ parsed: { id, part: "log", n: parsed.n }, value });
          }
        }
        if (!renamed.some((r) => r.parsed.part === "meta")) throw new Error("the records to copy have no game meta");
        await this.#writeGames(transaction, [], renamed);
      } catch (cause) {
        transaction.abort();
        await done.catch(() => undefined);
        throw cause;
      }
      await done;
    } finally {
      db.close();
    }
    return id;
  }
}

/**
 * A row's own last-change time for last-write-wins: its `updatedAt` as epoch milliseconds, whether stored as a number
 * or as an ISO date string (decks keep one); 0 when it has none or it can't be read.
 */
export function rowStamp(row: unknown): number {
  const at = (row as { updatedAt?: unknown } | null)?.updatedAt;
  if (typeof at === "number") return Number.isFinite(at) ? at : 0;
  if (typeof at === "string") {
    const parsed = Date.parse(at);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

const sigOf = (meta: GameMeta): string => `${meta.updatedAt}|${meta.commandCount}|${meta.status}`;
const stampOf = (meta: GameMeta): number => (typeof meta.updatedAt === "number" ? meta.updatedAt : 0);

/** The baseline and chunk records of a game read now, and the log hash derived from the chunk hashes. */
async function buildEntry(meta: GameMeta, baseline: unknown, rows: CommandRow[]): Promise<GameCacheEntry> {
  const id = meta.id;
  const stamp = stampOf(meta);
  const byChunk = new Map<number, unknown[]>();
  for (const row of rows.sort((a, b) => a.seq - b.seq)) {
    const n = Math.floor(row.seq / LOG_CHUNK);
    const chunk = byChunk.get(n) ?? [];
    chunk.push(row.command);
    byChunk.set(n, chunk);
  }
  const chunks: LogicalRecord[] = [];
  for (const [n, commands] of byChunk) {
    const value = { commands };
    chunks.push({ key: `game:${id}:log:${n}`, value, hash: await hashValue(value), stamp });
  }
  const logHash = await hashValue(chunks.map((chunk) => [chunk.key, chunk.hash]));
  const baselineRecord =
    baseline === undefined
      ? null
      : { key: `game:${id}:baseline`, value: baseline, hash: await hashValue(baseline), stamp };
  return { sig: sigOf(meta), logHash, baseline: baselineRecord, chunks };
}
