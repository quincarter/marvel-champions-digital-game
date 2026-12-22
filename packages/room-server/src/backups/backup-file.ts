/**
 * What a backup of the rooms looks like on disk (GitHub issue #1454):
 *
 *   one line of JSON   `BackupHeader`: which server it is from, when, and how many rooms it holds
 *   gzip               every row of every room, one after another (`recordOf`)
 *   32 bytes           an HMAC-SHA256 of everything before it, with a key only this server has
 *
 * The rows are in V8's own format, which must never be read from somewhere unknown, and a changed file could put anything
 * into a room. So a file is read past its first line only once the HMAC says that this server wrote every byte of it.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { createReadStream, createWriteStream, type WriteStream } from "node:fs";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { setImmediate as nextTurn } from "node:timers/promises";
import { createGunzip, createGzip } from "node:zlib";
import type { RoomRow, RoomSnapshot, StagedRooms } from "../room-snapshot.js";

const KIND = "mc-room-backup";
/** Raised when an older server could no longer read what a newer one writes. */
const FORMAT = 1;
const MAC_BYTES = 32;
/** The first line is far shorter; a file without a line end in this much is something else. */
const MAX_HEADER_BYTES = 1024;
/** Rows are read and written about this much at a time, with the server's other work in between. */
const BATCH_BYTES = 256 * 1024;

export interface BackupHeader {
  readonly kind: typeof KIND;
  readonly format: number;
  /** The id of the server it is from. */
  readonly server: string;
  readonly at: number;
  readonly version: string;
  readonly rooms: number;
}

/** Why a file can't be restored. */
export type BadBackup = "not-a-backup" | "newer-backup" | "other-server" | "damaged";

export class BackupUnreadable extends Error {
  constructor(readonly reason: BadBackup) {
    super(reason);
  }
}

/** A row: the lengths of its three parts, then the parts. */
function recordOf({ room, key, value }: RoomRow): Buffer {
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
  key: Buffer,
  guard: DiskGuard,
  signal: AbortSignal,
): Promise<void> {
  const header: BackupHeader = { kind: KIND, format: FORMAT, ...about, rooms: snapshot.rooms };
  const mac = createHmac("sha256", key);
  const written = createWriteStream(file, { mode: 0o600, flush: true });
  await pipeline(
    Readable.from(recordsOf(snapshot)),
    createGzip(),
    async function* (packed: AsyncIterable<Buffer>) {
      const line = Buffer.from(`${JSON.stringify(header)}\n`);
      mac.update(line);
      yield line;
      for await (const chunk of packed) {
        mac.update(chunk);
        guard(chunk.length);
        yield chunk;
      }
      yield mac.digest();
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
  return { header: header as BackupHeader, length: end + 1 };
}

/**
 * Reads a backup signed with `key` and gathers its rooms in `into`. Throws `BackupUnreadable`, before anything of the
 * rooms is read, when the file is not one this server wrote. The signature alone decides that: `server` only tells a
 * backup from elsewhere from a damaged one, as a server that lost its settings has a new id and still its key.
 */
export async function readBackup(
  file: string,
  server: string,
  key: Buffer,
  into: StagedRooms,
  guard: DiskGuard,
  signal: AbortSignal,
): Promise<BackupHeader> {
  const handle = await open(file);
  let size: number;
  let found: ReturnType<typeof headerIn>;
  const mac = Buffer.alloc(MAC_BYTES);
  try {
    ({ size } = await handle.stat());
    const start = Buffer.alloc(MAX_HEADER_BYTES);
    const { bytesRead } = await handle.read(start, 0, start.length, 0);
    found = headerIn(start.subarray(0, bytesRead));
    const { header, length } = found;
    if (header.format > FORMAT) throw new BackupUnreadable("newer-backup");
    if (size < length + MAC_BYTES) throw new BackupUnreadable("damaged");
    await handle.read(mac, 0, MAC_BYTES, size - MAC_BYTES);
  } finally {
    await handle.close();
  }

  const signed = createHmac("sha256", key);
  await pipeline(
    createReadStream(file, { end: size - MAC_BYTES - 1 }),
    async (bytes: AsyncIterable<Buffer>) => {
      for await (const chunk of bytes) signed.update(chunk);
    },
    { signal },
  );
  if (!timingSafeEqual(signed.digest(), mac)) {
    throw new BackupUnreadable(found.header.server === server ? "damaged" : "other-server");
  }

  await pipeline(
    createReadStream(file, { start: found.length, end: size - MAC_BYTES - 1 }),
    createGunzip({ chunkSize: BATCH_BYTES }),
    async (unpacked: AsyncIterable<Buffer>) => {
      let left: Buffer = Buffer.alloc(0);
      for await (const chunk of unpacked) {
        guard(chunk.length);
        left = Buffer.concat([left, chunk]);
        const rows: RoomRow[] = [];
        let at = 0;
        while (left.length - at >= 12) {
          const [room, name, value] = [0, 4, 8].map((n) => left.readUInt32BE(at + n)) as [number, number, number];
          const from = at + 12;
          const end = from + room + name + value;
          if (end > left.length) break;
          rows.push({
            room: left.toString("utf8", from, from + room),
            key: left.toString("utf8", from + room, from + room + name),
            value: left.subarray(from + room + name, end),
          });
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
  return found.header;
}
