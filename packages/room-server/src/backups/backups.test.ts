/** Backups and restores against a running room server with its rooms in a file, players connected (#1454). */
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { deserialize, serialize } from "node:v8";
import { ROOM_END_GRACE_MS, ROOM_IDLE_MS, type RoomCreated } from "@mc/sync-worker/room-protocol";
import { WebSocket } from "ws";
import { StagedRooms } from "../room-snapshot.js";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, dataFolder, ENTERED, PROTOCOLS } from "../test-access.js";
import { readBackup } from "./backup-file.js";
import { Backups, type BackupProblem, BackupRefused, DISK_LEFT_BYTES, RETRY_MS, STAGED_MS } from "./backups.js";

const ORIGIN = "https://marvel.champions-digital-game.com";
const BUILD = { appVersion: "1.10.0", contentVersion: "c1" };
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;
/** Noon by this machine's clock, whatever its time zone. */
const NOON = new Date(2027, 0, 15, 12).getTime();

let clock: number;
let dir: string;
let server: RoomServer;
let backups: Backups;
let base: string;

beforeEach(async () => {
  clock = NOON;
  const folder = dataFolder();
  dir = folder.dir;
  server = createRoomServer({
    access: ACCESS,
    database: join(dir, "rooms.sqlite"),
    deps: { now: () => clock },
    log: () => {},
  });
  backups = backupsIn(dir);
  base = `http://127.0.0.1:${await server.listen(0, "127.0.0.1")}`;
  onTestFinished(async () => {
    await backups.close();
    await server.close();
    folder.remove();
  });
});

const backupsIn = (dataDir: string, serverId = "server-1", free?: () => number) =>
  new Backups({
    dataDir,
    serverId,
    storage: server.storage,
    now: () => clock,
    log: () => {},
    ...(free ? { free } : {}),
  });

const call = (path: string, init: RequestInit = {}) =>
  fetch(`${base}${path}`, { ...init, headers: { ...ENTERED, Origin: ORIGIN } });

async function createRoom(): Promise<RoomCreated> {
  const res = await call("/room", { method: "POST", body: JSON.stringify({ lobby: true }) });
  expect(res.status).toBe(201);
  return (await res.json()) as RoomCreated;
}

/** The host in their room: what it says to them, and how their connection ended. */
async function enter(room: RoomCreated, guest = false) {
  const ws = new WebSocket(`${base.replace("http", "ws")}/room/${room.roomId}/ws`, PROTOCOLS, {
    headers: { Origin: ORIGIN },
  });
  const heard: { kind: string; [key: string]: unknown }[] = [];
  ws.on("message", (data) => heard.push(JSON.parse(data.toString())));
  const closed = new Promise<number>((done) => ws.once("close", done));
  await new Promise((done, failed) => ws.once("open", done).once("error", failed));
  const say = (message: object) => ws.send(JSON.stringify({ v: 1, ch: "room", ...message }));
  say({
    kind: "hello",
    ...(guest ? {} : { token: room.hostToken }),
    name: guest ? "Bea" : "Ana",
    build: BUILD,
    caps: ["watch", "chat", "seats"],
  });
  const hears = (kind: string) =>
    vi.waitFor(() => {
      const found = heard.find((message) => message.kind === kind);
      if (!found) throw new Error(`no ${kind} yet`);
      return found;
    });
  await hears("welcome");
  return { ws, closed, hears, chat: (text: string) => say({ ch: "chat", kind: "say", text }) };
}

const opens = async (room: RoomCreated) => (await call(`/room/code/${room.code}`)).status;
const chunks = async function* (bytes: Uint8Array) {
  yield Buffer.from(bytes);
};
const upload = (bytes: Uint8Array, to = backups) => to.stage(chunks(bytes));
const refusal = async (work: () => unknown): Promise<BackupProblem | null> => {
  try {
    await work();
  } catch (error) {
    if (error instanceof BackupRefused) return error.reason;
    throw error;
  }
  return null;
};
const bytesOf = (id: string) => readFileSync(backups.file(id)!.path);
const kept = () => readdirSync(join(dir, "backups")).sort();

describe("a backup", () => {
  it("puts back its rooms, with their chat, name, password and code, in place of every room there is", async () => {
    const old = await createRoom();
    const host = await enter(old);
    host.chat("hello table");
    await host.hears("said");
    await server.admin.rename(old.roomId, "Friday night");
    await server.admin.setPassword(old.roomId, "open sesame");
    const made = await backups.create();
    expect(made).toMatchObject({ at: clock, size: statSync(backups.file(made.id)!.path).size });

    host.chat("said since");
    await vi.waitFor(async () => expect(await server.admin.chat(old.roomId)).toHaveLength(2));
    const newer = await createRoom();
    const other = await enter(newer);
    // Long enough for every room in it to have closed for want of a host.
    clock += 3 * DAY;

    const staged = await upload(bytesOf(made.id));
    expect(staged).toMatchObject({ at: made.at, rooms: 1 });
    expect(await server.admin.rooms()).toHaveLength(2);
    expect(backups.restore(staged.id, [old.roomId, newer.roomId])).toBe(made.at);

    expect(await Promise.all([host.closed, other.closed])).toEqual([1012, 1012]);
    // Its alarm is due at once: it moves on instead of closing the room.
    await new Promise((done) => setTimeout(done, 50));
    const rooms = await server.admin.rooms();
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({ id: old.roomId, code: old.code, name: "Friday night", locked: true, people: [] });
    expect((await server.admin.chat(old.roomId))?.map(({ text }) => text)).toEqual(["hello table"]);
    expect([await opens(old), await opens(newer)]).toEqual([200, 404]);
    // The host's own token still opens it for them.
    const back = await enter(old);
    expect((await back.hears("welcome")).you).toMatchObject({ role: "host" });
    back.ws.close();
    await back.closed;
    // And it closes as any room does, a while after its host was last there.
    expect(server.storage.sizes().get(old.roomId)).toBeGreaterThan(0);
    clock += ROOM_IDLE_MS - HOUR;
    expect(await opens(old)).toBe(200);
  });

  it("is put back on another machine, with a folder, key and password of its own", async () => {
    const room = await createRoom();
    const host = await enter(room);
    host.chat("hello table");
    await host.hears("said");
    await server.admin.rename(room.roomId, "Friday night");
    const made = await backups.create();
    const bytes = bytesOf(made.id);
    expect(await upload(bytes)).toMatchObject({ elsewhere: false });

    const folder = dataFolder();
    const other = createRoomServer({
      access: { password: "another one", key: "another-key" },
      database: join(folder.dir, "rooms.sqlite"),
      deps: { now: () => clock },
      log: () => {},
    });
    const theirs = new Backups({
      dataDir: folder.dir,
      serverId: "server-2",
      storage: other.storage,
      now: () => clock,
      log: () => {},
    });
    onTestFinished(async () => {
      await theirs.close();
      await other.close();
      folder.remove();
    });
    const staged = await upload(bytes, theirs);
    expect(staged).toMatchObject({ at: made.at, rooms: 1, elsewhere: true });
    theirs.restore(staged.id, []);
    expect(await other.admin.rooms()).toMatchObject([{ id: room.roomId, code: room.code, name: "Friday night" }]);
    expect((await other.admin.chat(room.roomId))?.map(({ text }) => text)).toEqual(["hello table"]);
    // Row for row what this server has, but for the times a restore starts anew.
    const rowsOf = async (from: RoomServer) => {
      const snapshot = await from.storage.snapshot();
      const rows = [...snapshot.rows()].filter(({ key }) => key !== "meta");
      snapshot.close();
      return rows;
    };
    host.ws.close();
    await host.closed;
    expect(await rowsOf(other)).toEqual(await rowsOf(server));
  });

  it("holds plain data only: a room with anything else is left out rather than changed", async () => {
    const [plain, odd] = [await createRoom(), await createRoom()];
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    const put = db.prepare("INSERT INTO kv (ns, name, key, value) VALUES ('GAME_ROOM', ?, 'odd', ?)");
    put.run(plain.roomId, serialize({ list: [1, null, "é", { on: true }], gone: undefined }));
    put.run(odd.roomId, serialize({ when: new Map([[1, 2]]) }));
    db.close();
    const snapshot = await server.storage.snapshot();
    expect(snapshot.damaged).toEqual([odd.roomId]);
    snapshot.close();
  });

  it("holds no network address, not even a blocked one, and leaves the blocks as they are", async () => {
    const room = await createRoom();
    const host = await enter(room);
    const me = (await host.hears("welcome")).you as { id: string };
    const { id } = await backups.create();
    await server.admin.removePerson(room.roomId, me.id, { scope: "server", by: "mara" });
    const staged = await upload(bytesOf(id));
    backups.restore(staged.id, server.storage.ids());
    expect(server.admin.blocks()).toMatchObject([{ by: "mara" }]);
  });

  it("is without the address of someone a host kept out, who stays out by their other keys", async () => {
    const room = await createRoom();
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    const put = db.prepare("INSERT INTO kv (ns, name, key, value) VALUES ('GAME_ROOM', ?, 'blocked', ?)");
    put.run(room.roomId, serialize([{ ip: "aa", device: "bb" }, { ip: "cc" }]));
    db.close();
    const snapshot = await server.storage.snapshot();
    const row = [...snapshot.rows()].find(({ key }) => key === "blocked")!;
    expect(row.value).toEqual([{ device: "bb" }]);
    snapshot.close();
  });

  it("is without the key that opens a locked room, but with its password's hash", async () => {
    const room = await createRoom();
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    const at = "ns = 'GAME_ROOM' AND name = ? AND key = 'meta'";
    const { value } = db.prepare(`SELECT value FROM kv WHERE ${at}`).get(room.roomId) as { value: Uint8Array };
    const meta = { ...(deserialize(value) as object), password: { salt: "aa", hash: "bb", iterations: 1 } };
    db.prepare(`UPDATE kv SET value = ? WHERE ${at}`).run(serialize({ ...meta, ticketKey: "secret" }), room.roomId);
    db.close();
    const snapshot = await server.storage.snapshot();
    const row = [...snapshot.rows()].find(({ key }) => key === "meta")!;
    expect(row.value).toEqual(meta);
    snapshot.close();
  });

  it.each([{ ended: true, endedAt: NOON }, { roomEndedAt: NOON }])(
    "has a room between two games, which a restore gives its time again (%o)",
    async (over) => {
      const room = await createRoom();
      const db = new DatabaseSync(join(dir, "rooms.sqlite"));
      const at = "ns = 'GAME_ROOM' AND name = ? AND key = 'meta'";
      const metaOf = () => {
        const { value } = db.prepare(`SELECT value FROM kv WHERE ${at}`).get(room.roomId) as { value: Uint8Array };
        return deserialize(value) as Record<string, unknown>;
      };
      db.prepare(`UPDATE kv SET value = ? WHERE ${at}`).run(serialize({ ...metaOf(), ...over }), room.roomId);
      const good = bytesOf((await backups.create()).id);
      clock += DAY;
      backups.restore((await upload(good)).id, [room.roomId]);
      expect(metaOf()).toMatchObject(Object.fromEntries(Object.keys(over).map((k) => [k, k === "ended" || clock])));
      const wakes = db.prepare("SELECT at FROM alarms WHERE ns = ? AND name = ?");
      expect(wakes.get("GAME_ROOM", room.roomId)).toEqual({ at: clock + ROOM_END_GRACE_MS });
      expect((wakes.get("ROOM_CODE", room.code!) as { at: number }).at).toBeGreaterThan(clock + ROOM_IDLE_MS);
      db.close();
      expect(await opens(room)).toBe(200);
    },
  );

  it("lets players have their turn while large rooms are looked through", async () => {
    const room = await createRoom();
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    const put = db.prepare("INSERT INTO kv (ns, name, key, value) VALUES ('GAME_ROOM', ?, ?, ?)");
    for (let n = 0; n < 8; n += 1)
      put.run(room.roomId, `t1:c:${n}`, serialize({ commands: ["x".repeat(1024 * 1024)] }));
    db.close();
    let turns = 0;
    let next: ReturnType<typeof setImmediate>;
    const turn = (): void => {
      turns += 1;
      next = setImmediate(turn);
    };
    turn();
    const snapshot = await server.storage.snapshot();
    clearImmediate(next!);
    expect(turns).toBeGreaterThanOrEqual(7);
    snapshot.close();
  });

  it("is refused when no room is open", async () => {
    expect(await refusal(() => backups.create())).toBe("no-rooms");
    expect(kept()).toEqual([]);
  });

  it("is one moment of a room that goes on being written to", async () => {
    const room = await createRoom();
    const snapshot = await server.storage.snapshot();
    const before = [...snapshot.rows()].length;
    const host = await enter(room);
    host.chat("after");
    await host.hears("said");
    expect([...snapshot.rows()]).toHaveLength(before);
    snapshot.close();
    host.ws.close();
  });

  it("makes room by removing the oldest, and only then", async () => {
    await createRoom();
    const made = [];
    for (let n = 0; n < 3; n += 1) {
      made.push((await backups.create()).id);
      clock += 1000;
    }
    backups.change({ keep: 2 });
    expect(backups.view().backups).toHaveLength(3);
    made.push((await backups.create()).id);
    expect(backups.view().backups.map(({ id }) => id)).toEqual([made[3], made[2]]);
    expect(kept()).toHaveLength(2);
  });

  it("leaves out a room when any of its rows is damaged, and is refused when there is no other", async () => {
    const room = await createRoom();
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    db.prepare("INSERT OR REPLACE INTO kv (ns, name, key, value) VALUES ('GAME_ROOM', ?, 'lobby', ?)").run(
      room.roomId,
      Buffer.from("x"),
    );
    db.close();
    expect(await refusal(() => backups.create())).toBe("all-damaged");
    expect(backups.view().leftOut).toBeUndefined();
    backups.change({ daily: true });
    clock += DAY;
    expect(await backups.daily()).toBe(false);
    expect(backups.view().failed).toEqual({ at: clock, reason: "all-damaged" });
    const good = await createRoom();
    await backups.create();
    expect(backups.view().leftOut).toEqual([room.roomId]);
    const snapshot = await server.storage.snapshot();
    expect(snapshot.damaged).toEqual([room.roomId]);
    expect(new Set([...snapshot.rows()].map((row) => row.room))).toEqual(new Set([good.roomId]));
    snapshot.close();
  });

  it("leaves out a damaged room, which a restore still replaces", async () => {
    const room = await createRoom();
    const broken = "zzzzzzzzzzzz";
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    db.prepare("INSERT INTO kv (ns, name, key, value) VALUES ('GAME_ROOM', ?, 'meta', ?)").run(
      broken,
      Buffer.from("x"),
    );
    db.close();
    const staged = await upload(bytesOf((await backups.create()).id));
    expect(staged.rooms).toBe(1);
    backups.restore(staged.id, [room.roomId, broken]);
    expect(server.storage.ids()).toEqual([room.roomId]);
  });

  it("outlives a clock that was ahead: the new one is kept, and the daily one still made", async () => {
    await createRoom();
    clock += 365 * DAY;
    await backups.create();
    clock -= 365 * DAY;
    backups.change({ keep: 1, daily: true });
    const made = await backups.create();
    expect(backups.view().backups.map(({ id }) => id)).toEqual([made.id]);
    // And the wrong dates never take the place of a real one.
    clock += 365 * DAY;
    backups.change({ keep: 3 });
    for (let n = 0; n < 3; n += 1) {
      await backups.create();
      clock += 1000;
    }
    clock -= 364 * DAY;
    expect(await backups.daily()).toBe(true);
    const today = clock;
    clock += 1000;
    await backups.create();
    expect(backups.view().backups.map(({ at }) => at)).toEqual(expect.arrayContaining([today, clock]));
  });

  it("starts a new folder when somebody cleared it away", async () => {
    await createRoom();
    rmSync(join(dir, "backups"), { recursive: true });
    expect(backups.view().backups).toEqual([]);
    const { id } = await backups.create();
    const good = bytesOf(id);
    rmSync(join(dir, "backups"), { recursive: true });
    expect((await upload(good)).rooms).toBe(1);
  });

  it("is made one at a time", async () => {
    await createRoom();
    const first = backups.create();
    expect(await refusal(() => backups.create())).toBe("busy");
    await first;
  });
});

describe("a restore that can't be done", () => {
  it("refuses a file that is no backup, is damaged or from a newer version, and leaves the rooms alone", async () => {
    const room = await createRoom();
    const good = bytesOf((await backups.create()).id);
    const changed = (at: number) => {
      const copy = Buffer.from(good);
      copy[at]! ^= 1;
      return copy;
    };
    const line = good.indexOf("\n");
    const headed = (change: object) =>
      Buffer.concat([
        Buffer.from(JSON.stringify({ ...JSON.parse(good.toString("utf8", 0, line)), ...change })),
        good.subarray(line),
      ]);
    const files: [Uint8Array, BackupProblem][] = [
      [Buffer.from(""), "not-a-backup"],
      [Buffer.from("null\n"), "not-a-backup"],
      [Buffer.alloc(5000, "a photo"), "not-a-backup"],
      [headed({ format: 2 }), "newer-backup"],
      [headed({ rooms: 9 }), "damaged"],
      [changed(line + 20), "damaged"],
      [changed(good.length - 1), "damaged"],
      [good.subarray(0, good.length - 40), "damaged"],
      [good.subarray(0, line + 1), "damaged"],
    ];
    for (const [bytes, reason] of files) expect(await refusal(() => upload(bytes)), reason).toBe(reason);
    expect(await opens(room)).toBe(200);
    expect(kept()).toHaveLength(1);
  });

  /** A file made by hand: its checksum is right, whatever is in it. */
  const forged = (rows: [room: string, key: string, json: string][], header: object = {}) => {
    const records = rows.map((row) => {
      const parts = row.map((part) => Buffer.from(part));
      const lengths = Buffer.alloc(12);
      parts.forEach((part, n) => lengths.writeUInt32BE(part.length, 4 * n));
      return Buffer.concat([lengths, ...parts]);
    });
    return sealed(header, Buffer.concat(records));
  };
  const sealed = (header: object, unpacked: Buffer, packed = gzipSync(unpacked)) => {
    const about = { kind: "mc-room-backup", format: 1, server: "server-1", at: NOON, version: "dev", rooms: 1 };
    const body = Buffer.concat([Buffer.from(`${JSON.stringify({ ...about, ...header })}\n`), packed]);
    return Buffer.concat([body, createHash("sha256").update(body).digest()]);
  };
  const ID = "abcdefghijkl";

  it("refuses what no server would have written, even with a checksum that is right", async () => {
    const huge = Buffer.alloc(12);
    huge.writeUInt32BE(0xffffffff, 8);
    const files: [Uint8Array, BackupProblem | null][] = [
      [forged([[ID, "meta", "{}"]]), null],
      [forged([[ID, "meta", "{}"]], { at: 1e300 }), "damaged"],
      [forged([[ID, "meta", "{}"]], { version: 7 }), "damaged"],
      [forged([[ID, "meta", "{}"]], { rooms: 2 }), "damaged"],
      [forged([["../../etc", "meta", "{}"]]), "damaged"],
      [forged([[ID, "meta", "null"]]), "damaged"],
      [forged([[ID, "meta", '{"code":{}}']]), "damaged"],
      [forged([[ID, "meta", '{"password":{"salt":"00","hash":"00","iterations":2000000000}}']]), "damaged"],
      [forged([[ID, "chat", "[]"]]), "damaged"],
      ...[
        '"lobby":{}',
        '"lobby":{"settings":{},"seats":[null]}',
        '"chat":{}',
        '"blocked":[7]',
        '"lobby":{"settings":{},"seats":[],"tables":{}}',
        '"lobby":{"settings":{},"seats":[],"pods":{}}',
        '"t1:c:000000":{}',
        '"t1:b:tail":[]',
      ].map((row): [Uint8Array, BackupProblem] => {
        const [key, json] = [row.slice(1, row.indexOf('":')), row.slice(row.indexOf('":') + 2)];
        return [
          forged([
            [ID, "meta", "{}"],
            [ID, key, json],
          ]),
          "damaged",
        ];
      }),
      [forged([[ID, "meta", serialize({}).toString("latin1")]]), "damaged"],
      [
        forged([
          [ID, "meta", "{}"],
          [ID, "chat", "[".repeat(1e6)],
        ]),
        "damaged",
      ],
      [
        forged([
          [ID, "meta", "{}"],
          [ID, "meta", "{}"],
        ]),
        "damaged",
      ],
      [sealed({}, huge), "damaged"],
      [sealed({}, Buffer.alloc(0), Buffer.from("not gzip")), "damaged"],
    ];
    for (const [n, [bytes, reason]] of files.entries()) expect(await refusal(() => upload(bytes)), `${n}`).toBe(reason);
  });

  it("takes two rooms that had the same code, one after the other: the one made last has it", async () => {
    // The older one is still played in; a room as new as the other has no time of its host yet.
    const meta = (more: object) => JSON.stringify({ code: "ABCDEF", ...more });
    const [older, newer] = ["mnopqrstuvwx", ID];
    const file = forged(
      [
        [ID, "meta", meta({ createdAt: NOON - 60_000 })],
        [older!, "meta", meta({ createdAt: NOON - DAY, lastHostAt: NOON })],
      ],
      { rooms: 2 },
    );
    backups.restore((await upload(file)).id, []);
    expect([...server.storage.ids()].sort()).toEqual([newer, older].sort());
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    const { value } = db.prepare("SELECT value FROM kv WHERE ns = 'ROOM_CODE'").get() as { value: Uint8Array };
    db.close();
    expect(deserialize(value)).toMatchObject({ roomId: newer });
  });

  it("refuses one from a newer version, whose rooms this one may not understand", async () => {
    const file = join(dir, "upload");
    const read = async (version: string, by: string) => {
      writeFileSync(file, forged([[ID, "meta", "{}"]], { version }));
      const rooms = new StagedRooms(join(dir, "rooms-read"));
      try {
        return await readBackup(file, by, rooms, () => {}, new AbortController().signal);
      } finally {
        rooms.close();
        rmSync(rooms.file);
      }
    };
    for (const [version, by] of [
      ["1.11.0", "1.11.0"],
      ["1.10.2", "1.11.0-dev"],
      ["1.11.0-dev", "1.11.0"],
    ] as const) {
      expect(await read(version, by)).toMatchObject({ version });
    }
    for (const [version, by] of [
      ["1.12.0", "1.11.0"],
      ["1.12.0-dev", "1.11.0"],
      ["1.12.0", "1.11.0-dev"],
    ] as const) {
      await expect(read(version, by)).rejects.toMatchObject({ reason: "newer-backup" });
    }
  });

  it("never fills the disk the rooms are on", async () => {
    let left = DISK_LEFT_BYTES;
    const small = backupsIn(dir, "server-1", () => left);
    const room = await createRoom();
    const good = bytesOf((await small.create()).id);
    const staged = await upload(good, small);
    // Room for the file, but not to put its rooms in place.
    expect(await refusal(() => small.restore(staged.id, [room.roomId]))).toBe("no-space");
    const large = async function* () {
      yield Buffer.alloc(1024);
      left -= 1;
      yield Buffer.alloc(17 * 1024 * 1024);
    };
    expect(await refusal(() => small.stage(large()))).toBe("no-space");
    expect(await refusal(() => small.create())).toBe("no-space");
    expect(await refusal(() => upload(good, small))).toBe("no-space");
    expect(kept()).toHaveLength(1);
    expect(await opens(room)).toBe(200);
    await small.close();
  });

  it("makes space with what is past a lowered number before it gives up on a full disk", async () => {
    await createRoom();
    const small = backupsIn(dir, "server-1", () => (kept().filter((name) => name.endsWith("s")).length > 2 ? 0 : 1e12));
    for (let n = 0; n < 3; n += 1) {
      await small.create();
      clock += 1000;
    }
    expect(await refusal(() => small.create())).toBe("no-space");
    small.change({ keep: 2 });
    await small.create();
    expect(small.view().backups).toHaveLength(2);
    await small.close();
  });

  it("keeps the settings that can be used when one can't, and still restores", async () => {
    const room = await createRoom();
    const good = bytesOf((await backups.create()).id);
    const file = join(dir, "backups.json");
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), keep: 60, daily: true }));
    const again = backupsIn(dir);
    expect(again.view()).toMatchObject({ keep: 7, daily: true });
    again.restore((await upload(good, again)).id, [room.roomId]);
    expect(await opens(room)).toBe(200);
    await again.close();
  });

  it("is done once when the yes is said again, as its answer may have been lost", async () => {
    const room = await createRoom();
    const staged = await upload(bytesOf((await backups.create()).id));
    const at = backups.restore(staged.id, [room.roomId]);
    const newer = await createRoom();
    expect(backups.restore(staged.id, [room.roomId])).toBe(at);
    expect(await opens(newer)).toBe(200);
  });

  it("is not called off by what goes wrong once the rooms are replaced", async () => {
    const room = await createRoom();
    const staged = await upload(bytesOf((await backups.create()).id));
    const newer = await createRoom();
    await enter(newer);
    const guest = await enter(newer, true);
    const me = (await guest.hears("welcome")).you as { id: string };
    const db = new DatabaseSync(join(dir, "rooms.sqlite"));
    await server.admin.removePerson(newer.roomId, me.id, { scope: "room", by: "mara" });
    expect(server.admin.blocks()).toHaveLength(1);
    db.exec("CREATE TRIGGER full BEFORE DELETE ON blocks BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    db.close();
    backups.restore(staged.id, [room.roomId, newer.roomId]);
    expect(server.storage.ids()).toEqual([room.roomId]);
    expect(await opens(room)).toBe(200);
  });

  it("changes nothing when it fails part way: every room stays, and nobody is cut off", async () => {
    const room = await createRoom();
    const host = await enter(room);
    const file = join(dir, "broken");
    const staged = new StagedRooms(file);
    const snapshot = await server.storage.snapshot();
    // The room itself is fine; the one after it can't be read.
    const rows = [...snapshot.rows()].map((row) => ({ ...row, value: serialize(row.value) }));
    staged.add([...rows, { room: "zzzzzzzzzzzz", key: "meta", value: Buffer.from("nonsense") }]);
    staged.close();
    snapshot.close();
    expect(() => server.storage.replace(file)).toThrow();
    expect(server.storage.ids()).toEqual([room.roomId]);
    host.chat("still here");
    await host.hears("said");
    expect(await opens(room)).toBe(200);
    host.ws.close();
  });

  it("asks again when a room opened that the owner was not told of", async () => {
    const room = await createRoom();
    const staged = await upload(bytesOf((await backups.create()).id));
    const newer = await createRoom();
    expect(await refusal(() => backups.restore(staged.id, [room.roomId]))).toBe("rooms-changed");
    expect(await opens(newer)).toBe(200);
    // It is still ready for the second answer. One that closed meanwhile is no reason to ask.
    backups.restore(staged.id, [room.roomId, newer.roomId, "gone-already"]);
    expect(await opens(newer)).toBe(404);
  });

  it("forgets the uploaded file after a no, a while, or another one", async () => {
    await createRoom();
    const good = bytesOf((await backups.create()).id);
    const first = await upload(good);
    const second = await upload(good);
    expect(await refusal(() => backups.restore(first.id, server.storage.ids()))).toBe("restore-over");
    backups.forget(second.id);
    expect(await refusal(() => backups.restore(second.id, server.storage.ids()))).toBe("restore-over");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    onTestFinished(() => void vi.useRealTimers());
    const third = await upload(good);
    vi.advanceTimersByTime(STAGED_MS);
    expect(await refusal(() => backups.restore(third.id, server.storage.ids()))).toBe("restore-over");
    expect(kept()).toHaveLength(1);
  });
});

describe("the daily backup", () => {
  it("is off until turned on, and made at nine from then on, once a day", async () => {
    await createRoom();
    expect(backups.view()).toMatchObject({ daily: false, keep: 7 });
    expect(await backups.daily()).toBe(false);
    backups.change({ daily: true });
    // Nine o'clock was before it was turned on.
    expect(await backups.daily()).toBe(false);
    const next = backups.view().dailyAt;
    expect(new Date(next).getHours()).toBe(9);
    expect(next - clock).toBeLessThanOrEqual(DAY);
    clock = next - 1;
    expect(await backups.daily()).toBe(false);
    clock = next;
    expect(await backups.daily()).toBe(true);
    clock += HOUR;
    expect(await backups.daily()).toBe(false);
  });

  it("is made even when it was turned on while the clock was ahead", async () => {
    await createRoom();
    clock += 365 * DAY;
    backups.change({ daily: true });
    clock -= 364 * DAY;
    expect(await backups.daily()).toBe(true);
  });

  it("is made late when the server was off at nine", async () => {
    await createRoom();
    backups.change({ daily: true, keep: 3 });
    clock += 2 * DAY;
    const restarted = backupsIn(dir);
    expect(restarted.view()).toMatchObject({ daily: true, keep: 3 });
    const made = vi.fn();
    restarted.start(made);
    await vi.waitFor(() => expect(made).toHaveBeenCalledOnce());
    expect(restarted.view().backups).toHaveLength(1);
    await restarted.close();
  });

  it("skips a day without rooms, so the ones there are stay", async () => {
    backups.change({ daily: true });
    clock += DAY;
    expect(await backups.daily()).toBe(false);
    expect(backups.view().failed).toBeUndefined();
  });

  it("says when it failed, and tries again later", async () => {
    await createRoom();
    backups.change({ daily: true });
    clock += DAY;
    const snapshot = vi.spyOn(server.storage, "snapshot").mockImplementation(() => {
      throw Object.assign(new Error("full"), { code: "ENOSPC" });
    });
    expect(await backups.daily()).toBe(false);
    expect(backups.view().failed).toEqual({ at: clock, reason: "no-space" });
    snapshot.mockRestore();
    expect(await backups.daily()).toBe(false);
    clock += RETRY_MS;
    expect(await backups.daily()).toBe(true);
    expect(backups.view().failed).toBeUndefined();
  });

  it("is tried again when it failed while the clock was ahead", async () => {
    await createRoom();
    backups.change({ daily: true });
    clock += 365 * DAY;
    const snapshot = vi.spyOn(server.storage, "snapshot").mockImplementation(() => {
      throw new Error("no");
    });
    expect(await backups.daily()).toBe(false);
    snapshot.mockRestore();
    clock -= 364 * DAY;
    expect(await backups.daily()).toBe(true);
  });
});

it("clears what a stopped server left half done, and never reaches outside its folder", async () => {
  const left = join(dir, "backups", "part-0123");
  writeFileSync(left, "half");
  await backupsIn(dir).close();
  expect(existsSync(left)).toBe(false);
  for (const id of ["../settings", "..%2Fsettings", "", "20270115T120000000Z"]) expect(backups.file(id)).toBeNull();
});
