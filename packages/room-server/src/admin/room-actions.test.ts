import { WebSocket } from "ws";
import type { AdminChatLine, AdminLogEntry } from "@mc/room-admin/api";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, ENTERED, newSettings, PROTOCOLS } from "../test-access.js";
import { hashPassword } from "./passwords.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const GAME = "https://marvel.champions-digital-game.com";

let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let players: string;
let remove: () => void;

beforeEach(async () => {
  store = new AdminStore(":memory:");
  // The sessions are made here: signing in has its own tests.
  store.addUser("quin", "owner", await hashPassword("x"), 1);
  store.addUser("mara", "moderator", "unused", 1);
  const made = newSettings();
  remove = made.remove;
  rooms = createRoomServer({ access: ACCESS, database: ":memory:", log: () => {} });
  players = `127.0.0.1:${await rooms.listen(0, "127.0.0.1")}`;
  admin = createAdminServer({ store, rooms, settings: made.settings, log: () => {} });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
});

afterEach(async () => {
  await admin.close();
  store.close();
  await rooms.close();
  remove();
});

/** What a signed-in user can ask. */
function as(name: string) {
  store.setPassword(name, "unused", false);
  const token = store.startSession(name, Date.now());
  const cookie = `mc_room_admin_${store.serverId}=${token}`;
  const ask = async (method: string, path: string, body?: object) => {
    const answer = await fetch(`${base}${path}`, {
      method,
      headers: { Cookie: cookie, ...(method === "GET" ? {} : { "Content-Type": "application/json" }) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await answer.text();
    // Each test reads the shape of the one route it called.
    return { status: answer.status, body: text ? (JSON.parse(text) as any) : undefined };
  };
  return { ask, signOut: () => store.endSession(token) };
}

async function join(room: RoomCreated, name: string, token?: string) {
  const ws = new WebSocket(`ws://${players}/room/${room.roomId}/ws`, PROTOCOLS, { headers: { Origin: GAME } });
  const got: { kind: string; reason?: string; lines?: AdminChatLine[] }[] = [];
  ws.on("message", (data) => void got.push(JSON.parse(data.toString())));
  await new Promise((opened) => ws.once("open", opened));
  const send = (message: object) => ws.send(JSON.stringify({ v: 1, ...message }));
  const build = { appVersion: "1.7.0", contentVersion: "c1" };
  send({ ch: "room", kind: "hello", name, build, caps: ["watch", "chat"], ...(token ? { token } : {}) });
  await vi.waitFor(() => expect(got.some(({ kind }) => kind === "lobby")).toBe(true));
  return {
    got,
    say: async (text: string) => {
      const before = got.length;
      send({ ch: "chat", kind: "say", text });
      await vi.waitFor(() => expect(got.slice(before).some(({ kind }) => kind === "said")).toBe(true));
    },
  };
}

async function roomWithTwo() {
  const made = await fetch(`http://${players}/room`, {
    method: "POST",
    headers: { ...ENTERED, Origin: GAME, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby: true }),
  });
  const room = (await made.json()) as RoomCreated;
  const host = await join(room, "Kim", room.hostToken);
  const sam = await join(room, "Sam");
  const idOf = async (name: string): Promise<string> =>
    (await rooms.admin.rooms())[0]!.people.find((person) => person.name === name)!.id;
  return { room, host, sam, idOf, path: `/api/rooms/${room.roomId}` };
}

const logged = (): Pick<AdminLogEntry, "actor" | "action" | "target">[] =>
  store.logPage(Date.now()).map(({ actor, action, target }) => ({ actor, action, ...(target ? { target } : {}) }));

describe("what a moderator can do in a room", () => {
  it("removes someone, and the next look at the rooms shows it", async () => {
    const { room, sam, idOf, path } = await roomWithTwo();
    const { ask } = as("mara");
    expect((await ask("GET", "/api/rooms")).body.rooms[0].people).toHaveLength(2);
    const removal = { person: await idOf("Sam"), block: null };
    expect(await ask("POST", `${path}/people/remove`, removal)).toEqual({ status: 200, body: { closed: false } });
    await vi.waitFor(() => expect(sam.got.at(-1)).toMatchObject({ kind: "closed", reason: "removed" }));
    expect((await ask("GET", "/api/rooms")).body.rooms[0].people).toHaveLength(1);
    expect((await ask("POST", `${path}/people/remove`, removal)).status).toBe(404);
    expect(logged()).toEqual([{ actor: "mara", action: "remove-person", target: `Sam (${room.code})` }]);
  });

  it("keeps someone out of the room, sees who is blocked, and lets them back in", async () => {
    const { room, idOf, path } = await roomWithTwo();
    const { ask } = as("mara");
    await ask("POST", `${path}/people/remove`, { person: await idOf("Sam"), block: "room" });
    const { blocks } = (await ask("GET", "/api/blocks")).body;
    expect(blocks).toMatchObject([{ name: "Sam", address: "127.0.0.1", by: "mara", room: { code: room.code } }]);
    expect((await ask("DELETE", `/api/blocks/${blocks[0].id}`)).status).toBe(204);
    expect((await ask("GET", "/api/blocks")).body.blocks).toEqual([]);
    expect((await ask("DELETE", `/api/blocks/${blocks[0].id}`)).status).toBe(404);
    const target = `Sam (${room.code})`;
    expect(logged().map(({ action }) => action)).toEqual(["unblock", "block-from-room", "remove-person"]);
    expect(logged().every((entry) => entry.target === target)).toBe(true);
  });

  it("is told when there is no address to block, and nobody is removed", async () => {
    const { path } = await roomWithTwo();
    const { ask } = as("mara");
    expect(await ask("POST", `${path}/people/remove`, { person: "gone", block: "server" })).toEqual({
      status: 409,
      body: { reason: "no-address" },
    });
    expect(logged()).toEqual([]);
  });

  it("closes the room when the one removed hosts it", async () => {
    const { room, sam, idOf, path } = await roomWithTwo();
    const { ask } = as("mara");
    const answer = await ask("POST", `${path}/people/remove`, { person: await idOf("Kim"), block: "room" });
    expect(answer.body).toEqual({ closed: true });
    await vi.waitFor(() => expect(sam.got.at(-1)).toMatchObject({ kind: "closed", reason: "admin" }));
    expect((await ask("GET", "/api/rooms")).body.rooms).toEqual([]);
    expect((await ask("GET", "/api/blocks")).body.blocks).toEqual([]);
    expect(logged()).toEqual([
      { actor: "mara", action: "close-room", target: room.code },
      { actor: "mara", action: "remove-person", target: `Kim (${room.code})` },
    ]);
  });

  it("reads the chat and takes out a line; whoever looks next sees that one is gone and not what it said", async () => {
    const { room, host, sam, path } = await roomWithTwo();
    await sam.say("hello");
    await sam.say("nasty words");
    const mara = as("mara");
    const { lines } = (await mara.ask("GET", `${path}/chat`)).body;
    expect(lines.map((line: AdminChatLine) => [line.name, line.text])).toEqual([
      ["Sam", "hello"],
      ["Sam", "nasty words"],
    ]);
    const { from, at, text } = lines[1];
    expect((await mara.ask("POST", `${path}/chat/remove`, { from, at, text })).status).toBe(204);
    await vi.waitFor(() => expect(host.got.at(-1)?.lines?.map((line) => line.text)).toEqual(["hello"]));
    const after = (await as("quin").ask("GET", `${path}/chat`)).body.lines;
    expect(after).toEqual([lines[0], { from, name: "Sam", text: "", at, removedBy: "mara" }]);
    expect((await mara.ask("POST", `${path}/chat/remove`, { from, at, text })).status).toBe(404);
    expect(logged()).toEqual([{ actor: "mara", action: "remove-chat-line", target: `Sam (${room.code})` }]);
  });

  it("closes a room", async () => {
    const { room, host, path } = await roomWithTwo();
    const { ask } = as("mara");
    expect((await ask("DELETE", path, {})).status).toBe(204);
    await vi.waitFor(() => expect(host.got.at(-1)).toMatchObject({ kind: "closed", reason: "admin" }));
    expect((await ask("DELETE", path, {})).status).toBe(404);
    expect((await ask("GET", `${path}/chat`)).status).toBe(404);
    expect(logged()).toEqual([{ actor: "mara", action: "close-room", target: room.code }]);
  });
});

describe("who can't", () => {
  it("is anyone not signed in, or signed out while the rooms were being looked at", async () => {
    const { idOf, path } = await roomWithTwo();
    const removal = { person: await idOf("Sam"), block: null };
    const { ask, signOut } = as("mara");
    const look = rooms.admin.rooms;
    vi.spyOn(rooms.admin, "rooms").mockImplementationOnce(() => {
      signOut();
      return look();
    });
    expect((await ask("POST", `${path}/people/remove`, removal)).status).toBe(401);
    for (const [method, to] of [
      ["GET", `${path}/chat`],
      ["POST", `${path}/chat/remove`],
      ["DELETE", path],
      ["GET", "/api/blocks"],
      ["DELETE", "/api/blocks/1"],
    ] as const) {
      expect((await ask(method, to, method === "GET" ? undefined : {})).status).toBe(401);
    }
    expect((await rooms.admin.rooms())[0]!.people).toHaveLength(2);
  });

  it("is refused when a request makes no sense", async () => {
    const { idOf, path } = await roomWithTwo();
    const { ask } = as("mara");
    const person = await idOf("Sam");
    for (const [to, body] of [
      ["people/remove", { person }],
      ["people/remove", { person, block: "world" }],
      ["people/remove", { person: 7, block: null }],
      ["chat/remove", { from: person, text: "hi", at: "now" }],
    ] as const) {
      expect((await ask("POST", `${path}/${to}`, body)).status).toBe(400);
    }
    expect((await ask("PATCH", path, {})).status).toBe(400);
    expect((await ask("PUT", path, {})).status).toBe(405);
    expect(logged()).toEqual([]);
  });
});
