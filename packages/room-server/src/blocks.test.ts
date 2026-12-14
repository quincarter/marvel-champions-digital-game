import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { ROOM_BLOCKED_CLOSE_CODE } from "@mc/sync-worker/room-access-protocol";
import { Blocks } from "./blocks.js";
import { createRoomServer, type RoomServer } from "./server.js";
import { SqliteStore } from "./sqlite-store.js";
import { ACCESS, ENTERED, PROTOCOLS } from "./test-access.js";

const ORIGIN = "https://marvel.champions-digital-game.com";
const SAM = "203.0.113.7";
const KIM = "198.51.100.4";

let dir: string;
let server: RoomServer;
let port: number;

const open = async (): Promise<void> => {
  // Behind a proxy, so each player here can have an address of their own.
  server = createRoomServer({ access: ACCESS, database: join(dir, "rooms.sqlite"), trustProxy: true, log: () => {} });
  port = await server.listen(0, "127.0.0.1");
};
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "mc-blocks-"));
  await open();
});
afterEach(async () => {
  await server.close();
  rmSync(dir, { recursive: true, force: true });
});

const call = (path: string, from: string, init: RequestInit = {}): Promise<Response> =>
  fetch(`http://127.0.0.1:${port}${path}`, {
    ...init,
    headers: { ...ENTERED, Origin: ORIGIN, "X-Forwarded-For": from, "Content-Type": "application/json" },
  });

async function makeRoom(): Promise<RoomCreated> {
  return (await (await call("/room", KIM, { method: "POST", body: '{"lobby":true}' })).json()) as RoomCreated;
}

class Player {
  readonly kinds: string[] = [];
  readonly closed: Promise<{ code: number; reason: string }>;
  private constructor(readonly ws: WebSocket) {
    ws.on("message", (data) => void this.kinds.push(JSON.parse(data.toString()).kind));
    this.closed = new Promise((done) => ws.once("close", (code, reason) => done({ code, reason: reason.toString() })));
  }
  static async at(path: string, from: string): Promise<Player> {
    const headers = { Origin: ORIGIN, "X-Forwarded-For": from };
    const ws = new WebSocket(`ws://127.0.0.1:${port}${path}`, PROTOCOLS, { headers });
    const player = new Player(ws);
    await new Promise((opened, failed) => {
      ws.once("open", opened);
      ws.once("error", failed);
    });
    return player;
  }
  static async in(room: RoomCreated, name: string, from: string, token?: string): Promise<Player> {
    const player = await Player.at(`/room/${room.roomId}/ws`, from);
    const build = { appVersion: "1.7.0", contentVersion: "c1" };
    player.send({ ch: "room", kind: "hello", name, build, caps: ["watch"], ...(token ? { token } : {}) });
    await vi.waitFor(() => expect(player.kinds).toContain("lobby"));
    return player;
  }
  send(message: object): void {
    this.ws.send(JSON.stringify({ v: 1, ...message }));
  }
}

const personIn = async (room: RoomCreated, name: string): Promise<string> =>
  (await server.admin.rooms()).find(({ id }) => id === room.roomId)!.people.find((person) => person.name === name)!.id;
const namesIn = async (room: RoomCreated): Promise<(string | undefined)[]> =>
  (await server.admin.rooms()).find(({ id }) => id === room.roomId)?.people.map((person) => person.name) ?? [];

describe("blocking someone from the server", () => {
  it("puts them out and answers nothing from their address, also after a restart, until they are unblocked", async () => {
    const room = await makeRoom();
    const other = await makeRoom();
    const host = await Player.in(room, "Kim", KIM, room.hostToken);
    const sam = await Player.in(room, "Sam", SAM);
    const elsewhere = await Player.in(other, "Sam's phone", SAM);
    const list = await Player.at("/rooms/live/ws", SAM);
    const block = { scope: "server", by: "mara" } as const;
    expect(await server.admin.removePerson(room.roomId, await personIn(room, "Sam"), block)).toEqual({
      name: "Sam",
      closed: false,
    });
    expect((await sam.closed).code).toBe(1000);
    expect(sam.kinds).toContain("closed");
    const turnedAway = { code: ROOM_BLOCKED_CLOSE_CODE, reason: "server" };
    expect(await elsewhere.closed).toEqual(turnedAway);
    expect(await list.closed).toEqual(turnedAway);
    expect(await namesIn(room)).toEqual(["Kim"]);

    const refused = async () => {
      const answer = await call("/rooms/live", SAM);
      expect(answer.headers.get("access-control-allow-origin")).toBe(ORIGIN);
      expect([answer.status, await answer.json()]).toEqual([403, { reason: "blocked" }]);
      expect((await call("/access", SAM, { method: "POST", body: JSON.stringify(ACCESS) })).status).toBe(403);
      expect(await (await Player.at(`/room/${room.roomId}/ws`, SAM)).closed).toEqual(turnedAway);
    };
    await refused();
    expect((await call("/health", SAM)).status).toBe(200);
    expect((await call("/rooms/live", KIM)).status).toBe(200);
    expect(host.ws.readyState).toBe(WebSocket.OPEN);

    await server.close();
    await open();
    await refused();
    const [kept] = server.admin.blocks();
    expect(kept).toMatchObject({ address: SAM, name: "Sam", by: "mara" });
    expect(kept).not.toHaveProperty("room");
    expect(server.admin.unblock(kept!.id)).toMatchObject({ address: SAM });
    expect((await call("/rooms/live", SAM)).status).toBe(200);
    expect(server.admin.unblock(kept!.id)).toBeNull();
  });

  it("keeps the seat of someone else at that address, who may be let in again", async () => {
    const room = await makeRoom();
    const host = await Player.in(room, "Kim", KIM, room.hostToken);
    const seats = [
      { id: "s1", label: "One", player: "p1" },
      { id: "s2", label: "Two", player: "p2" },
    ];
    const settings = { mode: "standard", playMode: "host", multiSeat: false, askToSit: false, chat: true, mods: [] };
    host.send({ ch: "room", kind: "lobby-set", settings, seats });
    await Player.in(room, "Sam", SAM);
    const mate = await Player.in(room, "Flatmate", SAM);
    mate.send({ ch: "room", kind: "seat-request", seat: "s2" });
    await vi.waitFor(() => expect(mate.kinds).toContain("seat-token"));
    await server.admin.removePerson(room.roomId, await personIn(room, "Sam"), { scope: "server", by: "mara" });
    expect((await mate.closed).code).toBe(ROOM_BLOCKED_CLOSE_CODE);
    await vi.waitFor(async () => expect(await namesIn(room)).toEqual(["Kim"]));
    expect((await server.admin.rooms())[0]!.seats[1]).toMatchObject({ holderName: "Flatmate" });
  });
});

describe("keeping someone out of one room", () => {
  it("lets them into every other, and is forgotten with the room", async () => {
    const room = await makeRoom();
    const other = await makeRoom();
    await Player.in(room, "Kim", KIM, room.hostToken);
    await Player.in(room, "Sam", SAM);
    await server.admin.removePerson(room.roomId, await personIn(room, "Sam"), { scope: "room", by: "mara" });
    expect(await (await Player.at(`/room/${room.roomId}/ws`, SAM)).closed).toEqual({
      code: ROOM_BLOCKED_CLOSE_CODE,
      reason: "room",
    });
    await Player.in(other, "Sam", SAM);
    expect(server.admin.blocks()).toMatchObject([{ name: "Sam", room: { id: room.roomId, code: room.code } }]);
    expect(await server.admin.closeRoom(room.roomId)).toBe(true);
    expect(server.admin.blocks()).toEqual([]);
  });
});

describe("removing someone without a block", () => {
  it("lets them come back, on a new connection only", async () => {
    const room = await makeRoom();
    await Player.in(room, "Kim", KIM, room.hostToken);
    const sam = await Player.in(room, "Sam", SAM);
    const id = await personIn(room, "Sam");
    const done = server.admin.removePerson(room.roomId, id, null);
    // Still on the old one, before its close has arrived.
    sam.send({ ch: "room", kind: "hello", name: "Sam again", caps: ["watch"] });
    await done;
    await sam.closed;
    expect(await namesIn(room)).toEqual(["Kim"]);
    await Player.in(room, "Sam", SAM);
    expect(await namesIn(room)).toEqual(["Kim", "Sam"]);
  });

  it("says when there is nobody of that name any more, or no address to block", async () => {
    const room = await makeRoom();
    const block = { scope: "server", by: "mara" } as const;
    expect(await server.admin.removePerson(room.roomId, "nobody", null)).toBeNull();
    expect(await server.admin.removePerson(room.roomId, "nobody", block)).toBe("no-address");
    expect(await server.admin.removePerson("AAAAAAAAAAAA", "nobody", null)).toBeNull();
    expect(await server.admin.closeRoom("../../etc")).toBe(false);
    expect(server.admin.blocks()).toEqual([]);
  });
});

describe("what a block covers", () => {
  it("is the whole network of an IPv6 address, and an IPv4 one however it is written", () => {
    const blocks = new Blocks(new SqliteStore(":memory:").db);
    blocks.add({ ip: "2001:db8:1:2::9", room: null, by: "mara", at: 1 });
    blocks.add({ ip: "::ffff:203.0.113.7", room: { id: "AAAAAAAAAAAA" }, by: "mara", at: 2 });
    expect(blocks.on({ ip: "2001:db8:1:2:ffff::1" })).toBe("server");
    expect(blocks.on({ ip: "2001:db8:1:3::9" })).toBeNull();
    expect(blocks.on({ ip: SAM })).toBeNull();
    expect(blocks.on({ ip: SAM }, "AAAAAAAAAAAA")).toBe("room");
    expect(blocks.on({ ip: SAM }, "BBBBBBBBBBBB")).toBeNull();
    blocks.add({ ip: SAM, room: null, by: "quin", at: 3 });
    blocks.add({ ip: SAM, room: null, by: "mara", at: 4 });
    expect(blocks.on({ ip: SAM }, "AAAAAAAAAAAA")).toBe("server");
    expect(blocks.list().map(({ at }) => at)).toEqual([4, 2, 1]);
  });
});
