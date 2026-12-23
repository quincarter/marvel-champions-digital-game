/**
 * What a backup of the rooms looks like on disk (GitHub issue #1454):
 *
 *   one line of JSON   `BackupHeader`: which server it is from, when, and how many rooms it holds
 *   gzip               every row of every room, one after another (`recordOf`)
 *   32 bytes           the SHA-256 of everything before it, which tells a damaged file
 *
 * Any room server can restore it, so nothing in it is trusted to be what a server wrote. The rows' values are JSON, and
 * never the store's own V8 format, which must not be read from a file that came from somewhere else.
 */
import { createHash } from "node:crypto";
import { serialize } from "node:v8";
import { createReadStream, createWriteStream, type WriteStream } from "node:fs";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setImmediate as nextTurn } from "node:timers/promises";
import { createGunzip, createGzip } from "node:zlib";
import { isRoomRow, type RoomRow, type RoomSnapshot, type StagedRooms, type StagedRow } from "../room-snapshot.js";
import { isNewer } from "../updates.js";

const KIND = "mc-room-backup";
/** Raised when an older server could no longer read what a newer one writes. */
const FORMAT = 1;
const SUM_BYTES = 32;
/** Far past the largest row a room writes: a length above it is not from a server, and is not waited for. */
export const MAX_ROW_BYTES = 32 * 1024 * 1024;
/** The first line is far shorter; a file without a line end in this much is something else. */
const MAX_HEADER_BYTES = 1024;
/** The last time a `Date` can hold. */
const LAST_DATE = 8.64e15;
/** Rows are read and written about this much at a time, with the server's other work in between. */
const BATCH_BYTES = 256 * 1024;

export interface BackupHeader {
  readonly kind: typeof KIND;
  readonly format: number;
  /** The id of the server it is from, which the owner is told when it is another one. */
  readonly server: string;
  readonly at: number;
  readonly version: string;
  readonly rooms: number;
}

/** Why a file can't be restored. */
export type BadBackup = "not-a-backup" | "newer-backup" | "damaged";

export class BackupUnreadable extends Error {
  constructor(readonly reason: BadBackup) {
    super(reason);
  }
}

/** A row: the lengths of its three parts, then the parts. */
function recordOf({ room, key, value: stored }: RoomRow): Buffer {
  const value = Buffer.from(JSON.stringify(stored));
  const names = [Buffer.from(room), Buffer.from(key)] as const;
  const lengths = Buffer.alloc(12);
  lengths.writeUInt32BE(names[0].length, 0);
  lengths.writeUInt32BE(names[1].length, 4);
  lengths.writeUInt32BE(value.length, 8);
  return Buffer.concat([lengths, ...names, value]);
}

async function* recordsOf(snapshot: RoomSnapshot): AsyncGenerator<Buffer> {
  let batch: Buffer[] = [];
  let size = 0;
  for (const row of snapshot.rows()) {
    const record = recordOf(row);
    batch.push(record);
    size += record.length;
    if (size < BATCH_BYTES) continue;
    yield Buffer.concat(batch);
    batch = [];
    size = 0;
    await nextTurn();
  }
  yield Buffer.concat(batch);
}

/** Until a file being written is closed, which may be after the pipeline to it failed: only then can it be removed. */
export async function closed(file: WriteStream): Promise<void> {
  if (!file.closed) await new Promise<void>((done) => file.once("close", () => done()));
}

/** Called with every piece before it is written; it throws once there is no room for it. */
export type DiskGuard = (bytes: number) => void;

/** Writes a backup to `file`, down to the disk. */
export async function writeBackup(
  file: string,
  snapshot: RoomSnapshot,
  about: Pick<BackupHeader, "server" | "at" | "version">,
  guard: DiskGuard,
  signal: AbortSignal,
): Promise<void> {
  const header: BackupHeader = { kind: KIND, format: FORMAT, ...about, rooms: snapshot.rooms };
  const sum = createHash("sha256");
  const written = createWriteStream(file, { mode: 0o600, flush: true });
  await pipeline(
    Readable.from(recordsOf(snapshot)),
    createGzip(),
    async function* (packed: AsyncIterable<Buffer>) {
      const line = Buffer.from(`${JSON.stringify(header)}\n`);
      sum.update(line);
      yield line;
      for await (const chunk of packed) {
        sum.update(chunk);
        guard(chunk.length);
        yield chunk;
      }
      yield sum.digest();
    },
    written,
    { signal },
  ).finally(() => closed(written));
}

function headerIn(start: Buffer): { readonly header: BackupHeader; readonly length: number } {
  const end = start.indexOf("\n");
  let header: Partial<BackupHeader> | null = null;
  try {
    header = JSON.parse(start.toString("utf8", 0, Math.max(end, 0))) as Partial<BackupHeader> | null;
  } catch {
    // Not one of ours.
  }
  if (header?.kind !== KIND || typeof header.format !== "number") throw new BackupUnreadable("not-a-backup");
  if (header.format > FORMAT) throw new BackupUnreadable("newer-backup");
  const { server, at, version, rooms } = header;
  const whole =
    typeof server === "string" &&
    typeof version === "string" &&
    Number.isInteger(rooms) &&
    Number.isInteger(at) &&
    Math.abs(at!) <= LAST_DATE;
  if (!whole) throw new BackupUnreadable("damaged");
  return { header: header as BackupHeader, length: end + 1 };
}

/** The release a version was built from: "1.11.0" for "1.11.0-dev", which may be a little newer. */
const releaseOf = (version: string): string => version.replace(/-.*$/, "");

/** A row as the store keeps it. Throws "damaged" for one that no room could have. */
function rowOf(room: string, key: string, json: string): StagedRow {
  try {
    const value: unknown = JSON.parse(json);
    if (isRoomRow({ room, key, value })) return { room, key, value: serialize(value) };
  } catch {
    // Not JSON, or nested too deep to be a room's.
  }
  throw new BackupUnreadable("damaged");
}

/** What unpacking the rows throws when they are not what the header says: the file, and not this server, is at fault. */
const isDamage = (error: unknown): boolean => {
  const { code, errcode } = error as { code?: unknown; errcode?: unknown };
  // From zlib; and SQLite's "constraint failed", for a row that is there twice.
  return (
    (typeof code === "string" && code.startsWith("Z_")) || (typeof errcode === "number" && (errcode & 0xff) === 19)
  );
};

/**
 * Reads a backup, from this server or another, and gathers its rooms in `into`. Throws `BackupUnreadable` when it is not
 * one, is not whole, or is from a newer version than `version`, whose rooms this one may not understand.
 */
export async function readBackup(
  file: string,
  version: string,
  into: StagedRooms,
  guard: DiskGuard,
  signal: AbortSignal,
): Promise<BackupHeader> {
  const handle = await open(file);
  let size: number;
  let found: ReturnType<typeof headerIn>;
  const sum = Buffer.alloc(SUM_BYTES);
  try {
    ({ size } = await handle.stat());
    const start = Buffer.alloc(MAX_HEADER_BYTES);
    const { bytesRead } = await handle.read(start, 0, start.length, 0);
    found = headerIn(start.subarray(0, bytesRead));
    if (isNewer(releaseOf(found.header.version), releaseOf(version))) throw new BackupUnreadable("newer-backup");
    if (size <= found.length + SUM_BYTES) throw new BackupUnreadable("damaged");
    await handle.read(sum, 0, SUM_BYTES, size - SUM_BYTES);
  } finally {
    await handle.close();
  }

  const read = createHash("sha256");
  await pipeline(
    createReadStream(file, { end: size - SUM_BYTES - 1 }),
    async (bytes: AsyncIterable<Buffer>) => {
      for await (const chunk of bytes) read.update(chunk);
    },
    { signal },
  );
  if (!read.digest().equals(sum)) throw new BackupUnreadable("damaged");

  try {
    await pipeline(
      createReadStream(file, { start: found.length, end: size - SUM_BYTES - 1 }),
      createGunzip({ chunkSize: BATCH_BYTES }),
      async (unpacked: AsyncIterable<Buffer>) => {
        let left: Buffer = Buffer.alloc(0);
        for await (const chunk of unpacked) {
          guard(chunk.length);
          left = Buffer.concat([left, chunk]);
          const rows: StagedRow[] = [];
          let at = 0;
          while (left.length - at >= 12) {
            const [room, name, value] = [0, 4, 8].map((n) => left.readUInt32BE(at + n)) as [number, number, number];
            if (room + name + value > MAX_ROW_BYTES) throw new BackupUnreadable("damaged");
            const from = at + 12;
            const end = from + room + name + value;
            if (end > left.length) break;
            rows.push(
              rowOf(
                left.toString("utf8", from, from + room),
                left.toString("utf8", from + room, from + room + name),
                left.toString("utf8", from + room + name, end),
              ),
            );
            at = end;
          }
          into.add(rows);
          left = left.subarray(at);
          await nextTurn();
        }
        if (left.length > 0) throw new BackupUnreadable("damaged");
      },
      { signal },
    );
  } catch (error) {
    throw isDamage(error) ? new BackupUnreadable("damaged") : error;
  }
  if (!into.whole(found.header.rooms)) throw new BackupUnreadable("damaged");
  return found.header;
}
