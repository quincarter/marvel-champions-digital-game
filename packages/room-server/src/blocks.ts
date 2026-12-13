/**
 * The network addresses an admin blocked (GitHub issue #1454), from the whole server or from one room. They are kept with
 * the rooms, in `rooms.sqlite`, so they count after a restart and without an admin port too.
 *
 * What is blocked is what every limit counts by (`clientKey`): an IPv4 address, or the /64 an IPv6 one is in. A room's
 * blocks go when it closes.
 */
import type { DatabaseSync } from "node:sqlite";
import type { AdminBlock } from "@mc/room-admin/api";
import { clientKey } from "@mc/sync-worker/client-key";
import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";

interface Row {
  id: number;
  address: string;
  room: string | null;
  code: string | null;
  name: string | null;
  by_user: string;
  at: number;
}

export class Blocks {
  /** The rows, read once: every call and socket is checked against them. */
  #rows: Row[];

  constructor(private readonly db: DatabaseSync) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT, address TEXT NOT NULL, room TEXT, code TEXT, name TEXT,
        by_user TEXT NOT NULL, at INTEGER NOT NULL
      ) STRICT;
    `);
    this.#rows = this.#read();
  }

  #read(): Row[] {
    return this.db.prepare("SELECT * FROM blocks ORDER BY id DESC").all() as unknown as Row[];
  }

  /** What keeps `ip` out of the server, or out of `room`; null when nothing does. */
  on(ip: string, room?: string): RoomBlockScope | null {
    if (this.#rows.length === 0) return null;
    const address = clientKey(ip);
    const found = this.#rows.filter((row) => row.address === address);
    if (found.some((row) => row.room === null)) return "server";
    return room !== undefined && found.some((row) => row.room === room) ? "room" : null;
  }

  /** Blocks an address, in place of an earlier block of the same thing. `room`: only from that one. */
  add(block: {
    readonly ip: string;
    readonly room: { readonly id: string; readonly code?: string } | null;
    readonly name?: string;
    readonly by: string;
    readonly at: number;
  }): void {
    const address = clientKey(block.ip);
    const room = block.room?.id ?? null;
    this.db.prepare("DELETE FROM blocks WHERE address = ? AND room IS ?").run(address, room);
    this.db
      .prepare("INSERT INTO blocks (address, room, code, name, by_user, at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(address, room, block.room?.code ?? null, block.name ?? null, block.by, block.at);
    this.#rows = this.#read();
  }

  /** Takes a block away; the one that was there, or null. */
  remove(id: number): AdminBlock | null {
    const row = this.#rows.find((each) => each.id === id);
    if (!row) return null;
    this.db.prepare("DELETE FROM blocks WHERE id = ?").run(id);
    this.#rows = this.#read();
    return blockOf(row);
  }

  /** Forgets the blocks of rooms that are gone. */
  prune(roomExists: (id: string) => boolean): void {
    const gone = new Set(this.#rows.flatMap(({ room }) => (room !== null && !roomExists(room) ? [room] : [])));
    if (gone.size === 0) return;
    for (const room of gone) this.db.prepare("DELETE FROM blocks WHERE room = ?").run(room);
    this.#rows = this.#read();
  }

  /** The newest first. */
  list(): AdminBlock[] {
    return this.#rows.map(blockOf);
  }
}

const blockOf = (row: Row): AdminBlock => ({
  id: Number(row.id),
  address: row.address,
  ...(row.room !== null ? { room: { id: row.room, ...(row.code !== null ? { code: row.code } : {}) } } : {}),
  ...(row.name !== null ? { name: row.name } : {}),
  by: row.by_user,
  at: Number(row.at),
});
