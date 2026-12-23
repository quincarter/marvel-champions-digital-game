/** What the admin port lets who do with the stored rooms and their backups (#1454). */
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { AdminRole, AdminStorage } from "@mc/room-admin/api";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { Backups } from "../backups/backups.js";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, ENTERED, newSettings } from "../test-access.js";
import { createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const FILE = { "Content-Type": "application/octet-stream" };

async function setUp(free?: () => number) {
  const { dir, settings, remove } = newSettings();
  const store = new AdminStore(":memory:");
  const rooms = createRoomServer({ access: ACCESS, database: join(dir, "rooms.sqlite"), log: () => {} });
  const backups = new Backups({
    dataDir: dir,
    serverId: settings.id,
    storage: rooms.storage,
    log: () => {},
    ...(free ? { free } : {}),
  });
  const admin = createAdminServer({ store, rooms, settings, backups, log: () => {} });
  const base = `http://127.0.0.1:${await admin.listen(0)}`;
  const players = `http://127.0.0.1:${await rooms.listen(0, "127.0.0.1")}`;
  onTestFinished(async () => {
    await admin.close();
    await backups.close();
    store.close();
    await rooms.close();
    remove();
  });
  const as = (name: string, role: AdminRole) => {
    store.addUser(name, role, "a hash", Date.now());
    store.setPassword(name, "a hash", false);
    const Cookie = `mc_room_admin_${store.serverId}=${store.startSession(name, Date.now())}`;
    return (method: string, path: string, body?: BodyInit | null, headers: Record<string, string> = {}) =>
      fetch(`${base}${path}`, {
        method,
        headers: { Cookie, ...(method === "GET" ? {} : { "Content-Type": "application/json" }), ...headers },
        ...(body ? { body } : {}),
      });
  };
  const logged = () => store.logPage(Date.now()).map(({ actor, action, target }) => [actor, action, target ?? null]);
  return { store, rooms, players, as, logged, dir };
}

async function createRoom(players: string): Promise<RoomCreated> {
  const res = await fetch(`${players}/room`, {
    method: "POST",
    headers: { ...ENTERED, Origin: "https://marvel.champions-digital-game.com" },
    body: JSON.stringify({ lobby: true }),
  });
  return (await res.json()) as RoomCreated;
}

const reason = async (res: Response) => [res.status, ((await res.json()) as { reason: string }).reason];

it("lists the rooms with their sizes, makes a backup, sends it and puts it back", async () => {
  const { as, players, logged, rooms } = await setUp();
  const owner = as("ana", "owner");
  expect(await reason(await owner("POST", "/api/backups"))).toEqual([409, "no-rooms"]);
  const room = await createRoom(players);
  const storage = (await (await owner("GET", "/api/storage")).json()) as AdminStorage;
  expect(storage.rooms).toMatchObject([{ id: room.roomId, code: room.code }]);
  expect(storage.rooms[0]!.size).toBeGreaterThan(100);
  expect(storage.backups).toMatchObject({ daily: false, keep: 7, backups: [] });

  const made = await owner("POST", "/api/backups");
  expect(made.status).toBe(201);
  const { id, size, at } = (await made.json()) as { id: string; size: number; at: number };
  const sent = await owner("GET", `/api/backups/${id}`);
  expect(sent.headers.get("content-disposition")).toBe(`attachment; filename="rooms-${id}.mcrooms"`);
  const bytes = Buffer.from(await sent.arrayBuffer());
  expect(bytes).toHaveLength(size);

  const second = await createRoom(players);
  const staged = await owner("PUT", "/api/restore", bytes, FILE);
  expect(staged.status).toBe(200);
  const ready = (await staged.json()) as { id: string };
  expect(ready).toMatchObject({ at, rooms: 1 });
  const yes = (ids: string[]) => owner("POST", `/api/restore/${ready.id}`, JSON.stringify({ rooms: ids }));
  expect(await reason(await yes([room.roomId]))).toEqual([409, "rooms-changed"]);
  expect((await yes([room.roomId, second.roomId])).status).toBe(204);
  // The next look is a new one.
  const after = (await (await owner("GET", "/api/rooms")).json()) as { rooms: { id: string }[] };
  expect(after.rooms.map((one) => one.id)).toEqual([room.roomId]);
  expect(rooms.storage.ids()).toEqual([room.roomId]);
  expect(logged()).toEqual([
    ["ana", "restore-backup", String(at)],
    ["ana", "download-backup", id],
    ["ana", "back-up", null],
  ]);
});

it("changes the daily backup and how many are kept", async () => {
  const { as, logged } = await setUp();
  const owner = as("ana", "owner");
  const change = (body: object) => owner("PATCH", "/api/backups", JSON.stringify(body));
  expect(await (await change({ daily: true })).json()).toMatchObject({ daily: true, keep: 7 });
  expect(await (await change({ keep: 14 })).json()).toMatchObject({ daily: true, keep: 14 });
  expect((await change({ keep: 14 })).status).toBe(200);
  for (const keep of [0, 31, 1.5, "7"]) expect(await reason(await change({ keep }))).toEqual([400, "keep-range"]);
  expect((await change({ daily: "yes" })).status).toBe(400);
  expect(logged()).toEqual([
    ["ana", "change-backups", "daily=on keep=14"],
    ["ana", "change-backups", "daily=on keep=7"],
  ]);
});

it("is for owners only, and takes a file only as one from this page", async () => {
  const { as, players } = await setUp();
  const [owner, moderator] = [as("ana", "owner"), as("mara", "moderator")];
  await createRoom(players);
  const { id } = (await (await owner("POST", "/api/backups")).json()) as { id: string };
  const calls: [string, string, string?, Record<string, string>?][] = [
    ["GET", "/api/storage"],
    ["POST", "/api/backups"],
    ["PATCH", "/api/backups", "{}"],
    ["GET", `/api/backups/${id}`],
    ["PUT", "/api/restore", "x", FILE],
    ["POST", "/api/restore/abc", `{"rooms":[]}`],
    ["DELETE", "/api/restore/abc"],
  ];
  for (const [method, path, body, headers] of calls) {
    expect(await reason(await moderator(method, path, body, headers)), path).toEqual([403, "owners-only"]);
  }
  expect(await reason(await owner("PUT", "/api/restore", "x", FILE))).toEqual([400, "not-a-backup"]);
  expect((await owner("PUT", "/api/restore", "x", { "Content-Type": "text/plain" })).status).toBe(415);
  const elsewhere = { ...FILE, Origin: "https://elsewhere.example" };
  expect((await owner("PUT", "/api/restore", "x", elsewhere)).status).toBe(403);
  expect((await owner("GET", "/api/backups/20270115T120000000Z")).status).toBe(404);
  expect(await reason(await owner("POST", "/api/restore/abc", `{"rooms":[]}`))).toEqual([409, "restore-over"]);
  expect((await owner("POST", "/api/restore/abc", `{}`)).status).toBe(400);
});

it("lists a room whose data is damaged, as a restore has to name it", async () => {
  const { as, players, dir } = await setUp();
  const owner = as("ana", "owner");
  const room = await createRoom(players);
  const db = new DatabaseSync(join(dir, "rooms.sqlite"));
  db.prepare("INSERT INTO kv (ns, name, key, value) VALUES ('GAME_ROOM', 'zzzzzzzzzzzz', 'meta', ?)").run(
    Buffer.from("x"),
  );
  db.close();
  const { rooms } = (await (await owner("GET", "/api/storage")).json()) as AdminStorage;
  expect(rooms).toHaveLength(2);
  expect(rooms[0]).toMatchObject({ id: room.roomId });
  expect(rooms[0]).not.toHaveProperty("unreadable");
  expect(rooms[1]).toMatchObject({ id: "zzzzzzzzzzzz", unreadable: true, size: 5 });
});

it("says that the disk is full, not that the file was lost, however large the file", async () => {
  const { as } = await setUp(() => 0);
  const owner = as("ana", "owner");
  expect(await reason(await owner("PUT", "/api/restore", Buffer.alloc(40 * 1024 * 1024), FILE))).toEqual([
    507,
    "no-space",
  ]);
});

it("still lists the rooms on a server that can't keep backups", async () => {
  const { settings, remove } = newSettings();
  const store = new AdminStore(":memory:");
  const rooms: RoomServer = createRoomServer({ access: ACCESS, database: ":memory:", log: () => {} });
  const admin = createAdminServer({ store, rooms, settings, log: () => {} });
  const base = `http://127.0.0.1:${await admin.listen(0)}`;
  store.addUser("ana", "owner", "a hash", Date.now());
  store.setPassword("ana", "a hash", false);
  const Cookie = `mc_room_admin_${store.serverId}=${store.startSession("ana", Date.now())}`;
  expect(await (await fetch(`${base}/api/storage`, { headers: { Cookie } })).json()).toEqual({
    rooms: [],
    backups: null,
  });
  const headers = { Cookie, "Content-Type": "application/json" };
  expect((await fetch(`${base}/api/backups`, { method: "POST", headers })).status).toBe(404);
  await admin.close();
  store.close();
  await rooms.close();
  remove();
});

it("still lists the rooms when the backups folder can't be read", async () => {
  const { as, players, dir } = await setUp();
  const owner = as("ana", "owner");
  const { roomId } = await createRoom(players);
  // A file where the folder should be, which reading fails on whoever runs this.
  rmSync(join(dir, "backups"), { recursive: true, force: true });
  writeFileSync(join(dir, "backups"), "not a folder");
  const res = await owner("GET", "/api/storage");
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({ rooms: [{ id: roomId }], backups: null });
});
