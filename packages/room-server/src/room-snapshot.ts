/**
 * Every open room's rows, read out and put back whole (GitHub issue #1454), for backups (`backups/`). Only the rooms
 * themselves: their codes and the Live now list are made again from them, and the limits' counts and the admins' blocks,
 * which hold players' network addresses, are left out.
 */
import { DatabaseSync } from "node:sqlite";
import { setImmediate as nextTurn } from "node:timers/promises";
import { deserialize, serialize } from "node:v8";
import { ROOM_CODE_MARGIN_MS, ROOM_END_GRACE_MS, ROOM_ID_PATTERN, ROOM_IDLE_MS } from "@mc/sync-worker/room-protocol";
import type { SqliteStore } from "./sqlite-store.js";

/** The kinds of object a restore replaces. */
const ROOMS = "GAME_ROOM";
const CODES = "ROOM_CODE";
const LIST = "ROOM_DIRECTORY";

/** A room's `meta` row, as much of it as matters here; `GameRoomLogic` owns the rest. */
interface Meta {
  readonly code?: string;
  readonly ended?: boolean;
  readonly endedAt?: number;
  readonly roomEndedAt?: number;
  readonly lastHostAt?: number;
  readonly createdAt?: number;
}

/** The people a room's host kept out (`GameRoomLogic`'s `BLOCKED_KEY`), and the one field of theirs a backup is without. */
const KEPT_OUT = "blocked";

/**
 * A room's row as a backup holds it: without the hash of the address of anyone its host kept out. The salt is in the same
 * room, and there are few enough addresses to try them all. Their other keys still keep them out. Null: no row is left.
 */
function withoutAddresses(value: unknown): unknown {
  const people = (value as { readonly ip?: string }[]).map(({ ip: _ip, ...keys }) => keys);
  const known = people.filter((keys) => Object.keys(keys).length > 0);
  return known.length > 0 ? known : null;
}

/** A room's `meta` without the key that signs its door tickets, which opens a locked room; the room makes a new one. */
function withoutTicketKey(value: unknown): unknown {
  const { ticketKey: _key, ...meta } = value as { readonly ticketKey?: string };
  return meta;
}

/** A row as a backup holds it; null when nothing of it is left. */
function kept(key: string, value: unknown): unknown {
  if (key === KEPT_OUT) return withoutAddresses(value);
  return key === "meta" ? withoutTicketKey(value) : value;
}

/** One stored row of a room. */
export interface RoomRow {
  readonly room: string;
  readonly key: string;
  /** Plain JSON data (`assertPlain`). */
  readonly value: unknown;
}

/** The same row as the store keeps it: its value in V8's own format, made here and never read from a backup. */
export interface StagedRow extends Omit<RoomRow, "value"> {
  readonly value: Uint8Array;
}

/**
 * Throws for a value that would not come out of JSON as it went in: a Map, bytes, a date. Rooms store none, and a backup
 * must not quietly change one that is added some day. A field that is undefined may go: the rooms read it as missing.
 */
function assertPlain(value: unknown): void {
  if (value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)) return;
  if (Array.isArray(value)) return void value.forEach(assertPlain);
  if (typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new Error(`a stored value is not plain data: ${Object.prototype.toString.call(value)}`);
  }
  for (const field of Object.values(value)) if (field !== undefined) assertPlain(field);
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isObjects = (value: unknown): boolean => Array.isArray(value) && value.every(isObject);
const isText = (value: unknown): boolean => typeof value === "string";
/** As many as `hashPassword` uses, at most: each guess at the door takes that long. */
const inRange = (iterations: number): boolean => iterations > 0 && iterations <= 100_000;
const isPassword = (value: unknown): boolean =>
  isObject(value) &&
  isText(value.salt) &&
  isText(value.hash) &&
  Number.isInteger(value.iterations) &&
  inRange(value.iterations as number);
const isMaybe = (value: unknown, is: (value: unknown) => boolean): boolean => value === undefined || is(value);

/** The keys of a table's `commands` (`chunkKey` and `tailKey` in `GameRoomLogic`). */
const COMMANDS = /:(c:\d+|tail)$/;

/**
 * The longest a row's JSON may be, far past what a room stores with the limits as they come. It is read in one go, while
 * players wait. A room with a longer one is left out of a backup, and a file with one is refused.
 */
export const MAX_ROW_BYTES = 32 * 1024 * 1024;
/** One stored byte is at most this many in JSON, where a control character is written as \u0000. */
const JSON_GROWTH = 6;

/**
 * Whether a row can be a room's. Looks at what the room logic reads without a check of its own: with a `lobby` of another
 * shape, a room could be neither entered nor closed.
 */
export function isRoomRow({ room, key, value }: RoomRow): boolean {
  if (!ROOM_ID_PATTERN.test(room)) return false;
  switch (key) {
    case "meta":
      return isObject(value) && isMaybe(value.code, isText) && isMaybe(value.password, isPassword);
    case "lobby":
      return (
        isObject(value) &&
        isObject(value.settings) &&
        isObjects(value.seats) &&
        isMaybe(value.tables, isObjects) &&
        isMaybe(value.pods, isObjects)
      );
    case "chat":
    case KEPT_OUT:
      return isObjects(value);
    default:
      // A table's log, in chunks and a tail.
      return !COMMANDS.test(key) || (isObject(value) && Array.isArray(value.commands));
  }
}

export interface RoomSnapshot {
  /** How many rooms it holds. */
  readonly rooms: number;
  /** The rooms left out because their data is damaged. */
  readonly damaged: readonly string[];
  /** Their rows, as they all were at the same moment, whatever is written meanwhile. */
  rows(): Generator<RoomRow>;
  close(): void;
}

/** How much of the rooms is looked through before players get a turn. */
const CHECK_BYTES = 1024 * 1024;

/** The rooms in `file` as they are now, through a connection of its own, so players' rooms are never kept waiting. */
export async function openSnapshot(file: string): Promise<RoomSnapshot> {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    // From its first read on, a transaction sees the file as it was then.
    db.exec("BEGIN");
    const names = db.prepare("SELECT name FROM kv WHERE ns = ? AND key = 'meta'").all(ROOMS) as { name: string }[];
    // Those whose game is over too: the next scenario of a campaign, or a rematch, is played in the same room.
    const open: string[] = [];
    const damaged: string[] = [];
    const rowsOf = db.prepare("SELECT key, value FROM kv WHERE ns = ? AND name = ?");
    let looked = 0;
    for (const { name } of names) {
      try {
        // Any row of it: a room that can't be opened never closes, and would fill the daily backups all by itself.
        for (const row of rowsOf.iterate(ROOMS, name)) {
          const value = row.value as Uint8Array;
          const data: unknown = deserialize(value);
          assertPlain(data);
          if (!isRoomRow({ room: name, key: row.key as string, value: data })) throw new Error("not a room's row");
          if (
            value.length * JSON_GROWTH > MAX_ROW_BYTES &&
            Buffer.byteLength(JSON.stringify(data)) > MAX_ROW_BYTES - 1024
          ) {
            throw new Error("too long for a backup");
          }
          looked += value.length;
          if (looked < CHECK_BYTES) continue;
          looked = 0;
          await nextTurn();
        }
        open.push(name);
      } catch {
        // One room that can't be read must not keep the others from being backed up.
        damaged.push(name);
      }
    }
    return {
      rooms: open.length,
      damaged,
      *rows() {
        for (const name of open) {
          for (const row of rowsOf.iterate(ROOMS, name)) {
            const value = kept(row.key as string, deserialize(row.value as Uint8Array));
            if (value !== null) yield { room: name, key: row.key as string, value };
          }
        }
      },
      close: () => db.close(),
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

/** A file of its own the rooms of a backup are gathered in, before any of them replaces one that is there. */
export class StagedRooms {
  readonly #db: DatabaseSync;
  readonly #put;

  constructor(readonly file: string) {
    this.#db = new DatabaseSync(file);
    // Lost with the process, whatever happens: it is never picked up again.
    this.#db.exec(`
      PRAGMA journal_mode = OFF;
      PRAGMA synchronous = OFF;
      CREATE TABLE kv (name TEXT NOT NULL, key TEXT NOT NULL, value BLOB NOT NULL, PRIMARY KEY (name, key)) WITHOUT ROWID;
    `);
    this.#put = this.#db.prepare("INSERT INTO kv (name, key, value) VALUES (?, ?, ?)");
  }

  add(rows: readonly StagedRow[]): void {
    this.#db.exec("BEGIN");
    for (const { room, key, value } of rows) this.#put.run(room, key, value);
    this.#db.exec("COMMIT");
  }

  /** Whether it holds this many rooms, each with its `meta`: one without could be neither opened nor closed. */
  whole(rooms: number): boolean {
    const { all, known } = this.#db
      .prepare("SELECT COUNT(DISTINCT name) AS \"all\", COUNT(*) FILTER (WHERE key = 'meta') AS known FROM kv")
      .get() as { all: number; known: number };
    return all === rooms && known === rooms;
  }

  close(): void {
    this.#db.close();
  }
}

/**
 * Puts the staged rooms in place of every room there is, in one transaction: all of it happens or, when anything throws,
 * none. Each room starts its idle time anew, or one from yesterday's backup would close at once, and is woken
 * (its alarm is due) to settle whatever else was waiting. Nothing else runs in this process until it returns. It never
 * throws once the rooms are replaced.
 */
export function replaceRooms(store: SqliteStore, staged: string, now: number): void {
  const { db } = store;
  const detach = (): void => {
    try {
      db.exec("DETACH DATABASE staged");
    } catch {
      // Not attached, or let go of by the next restore.
    }
  };
  detach();
  db.prepare("ATTACH DATABASE ? AS staged").run(staged);
  try {
    db.exec("BEGIN IMMEDIATE");
    try {
      for (const table of ["kv", "alarms", "alarm_runs"]) {
        db.prepare(`DELETE FROM ${table} WHERE ns IN (?, ?, ?)`).run(ROOMS, CODES, LIST);
      }
      db.prepare("INSERT INTO kv (ns, name, key, value) SELECT ?, name, key, value FROM staged.kv").run(ROOMS);
      const put = db.prepare("INSERT OR REPLACE INTO kv (ns, name, key, value) VALUES (?, ?, ?, ?)");
      const alarm = db.prepare("INSERT OR REPLACE INTO alarms (ns, name, at) VALUES (?, ?, ?)");
      const metas = db.prepare("SELECT name, value FROM staged.kv WHERE key = 'meta'").all() as {
        name: string;
        value: Uint8Array;
      }[];
      // A code can run out before its room and go to one made later: the newest room, which is put last, has it.
      const rooms = metas
        .map(({ name, value }) => ({ name, was: deserialize(value) as Meta }))
        .sort((a, b) => (a.was.createdAt ?? 0) - (b.was.createdAt ?? 0));
      for (const { name, was } of rooms) {
        if (!ROOM_ID_PATTERN.test(name)) throw new Error("a staged room has no proper id");
        const meta: Meta = {
          ...was,
          lastHostAt: now,
          // The time a room stays open after its game starts anew too, for whoever was between two games.
          ...(was.endedAt === undefined ? {} : { endedAt: now }),
          ...(was.roomEndedAt === undefined ? {} : { roomEndedAt: now }),
        };
        put.run(ROOMS, name, "meta", serialize(meta));
        // One between two games is woken only to close: sooner, it would cut its code's time down to the few minutes left,
        // and a next game doesn't give that back.
        const over = was.ended || was.roomEndedAt !== undefined;
        alarm.run(ROOMS, name, over ? now + ROOM_END_GRACE_MS : now);
        if (meta.code === undefined) continue;
        // As `RoomCodeLogic.claim` writes it.
        const expiresAt = now + ROOM_IDLE_MS + ROOM_CODE_MARGIN_MS;
        put.run(CODES, meta.code, "code", serialize({ roomId: name, expiresAt }));
        alarm.run(CODES, meta.code, expiresAt);
      }
      db.exec("COMMIT");
    } catch (error) {
      // SQLite has already rolled some back itself: a full disk, say.
      if (db.isTransaction) db.exec("ROLLBACK");
      throw error;
    }
  } finally {
    detach();
  }
}

/** The bytes each room takes up in the store. */
export function roomSizes(store: SqliteStore): Map<string, number> {
  const rows = store.db
    .prepare("SELECT name, SUM(length(CAST(key AS BLOB)) + length(value)) AS size FROM kv WHERE ns = ? GROUP BY name")
    .all(ROOMS) as { name: string; size: number }[];
  return new Map(rows.map(({ name, size }) => [name, Number(size)]));
}
