import { WebSocket } from "ws";
import type { AdminLogEntry } from "@mc/room-admin/api";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import {
  LIVE_PUBLISH_MIN_MS,
  MAX_ROOM_NAME_LENGTH,
  MAX_ROOM_PASSWORD_LENGTH,
  MAX_ROOM_PASSWORD_UNITS,
} from "@mc/sync-worker/room-protocol";
import { createRoomServer, type RoomServer } from "../server.js";
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import { RoomAccess } from "../access.js";
import { newSettings } from "../test-access.js";
import { hashPassword } from "./passwords.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const GAME = "https://marvel.champions-digital-game.com";
// The panel keeps its look at the rooms for a couple of seconds (ROOMS_FRESH_MS), so a change a host made shows up after that.
const ROOMS_LOOK_MS = 4_000;
const BUILD = { appVersion: "1.7.0", contentVersion: "c1" };

let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let players: string;
let remove: () => void;
// The panel's settings name the server's password, and a settings change puts it back in force, so players use that one.
let entered: { Authorization: string };
let protocols: ReturnType<typeof accessSubprotocols>;

beforeEach(async () => {
  store = new AdminStore(":memory:");
  store.addUser("quin", "owner", await hashPassword("x"), 1);
  store.addUser("mara", "moderator", "unused", 1);
  const made = newSettings();
  remove = made.remove;
  const { access } = made.settings;
  const signedIn = new RoomAccess(access).signIn(access.password, "test", 0);
  if (!signedIn.ok) throw new Error("the test password was refused");
  entered = { Authorization: `Bearer ${signedIn.token}` };
  protocols = accessSubprotocols(signedIn.token);
  rooms = createRoomServer({ access, database: ":memory:", log: () => {} });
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

function as(name: string) {
  store.setPassword(name, "unused", false);
  const cookie = `mc_room_admin_${store.serverId}=${store.startSession(name, Date.now())}`;
  return async (method: string, path: string, body?: object) => {
    const answer = await fetch(`${base}${path}`, {
      method,
      headers: { Cookie: cookie, ...(method === "GET" ? {} : { "Content-Type": "application/json" }) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await answer.text();
    return { status: answer.status, body: text ? (JSON.parse(text) as any) : undefined };
  };
}

type Message = Record<string, any>;

/** A player with the server's password, who says hello and keeps what comes back. */
async function arrive(room: RoomCreated, hello: object) {
  const ws = new WebSocket(`ws://${players}/room/${room.roomId}/ws`, protocols, { headers: { Origin: GAME } });
  const got: Message[] = [];
  const closed = new Promise<{ code: number; reason: string }>((done) =>
    ws.once("close", (code, reason) => done({ code, reason: reason.toString() })),
  );
  ws.on("message", (data) => {
    const text = data.toString();
    if (text.startsWith("{")) got.push(JSON.parse(text) as Message);
  });
  await new Promise((opened) => ws.once("open", opened));
  ws.send(
    JSON.stringify({
      v: 1,
      ch: "room",
      kind: "hello",
      build: BUILD,
      caps: ["watch", "chat", "room-password"],
      ...hello,
    }),
  );
  return { ws, got, closed };
}

/** The room's door: what a game does with the password before it says hello. */
const knock = (room: RoomCreated, password: unknown, headers: Record<string, string> = {}) =>
  fetch(`http://${players}/room/${room.roomId}/door`, {
    method: "POST",
    headers: { ...entered, Origin: GAME, "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ password }),
  });
const ticketFor = async (room: RoomCreated, password: string) => {
  const answer = await knock(room, password);
  expect(answer.status).toBe(200);
  return ((await answer.json()) as { ticket: string }).ticket;
};

async function lobbyRoom() {
  const made = await fetch(`http://${players}/room`, {
    method: "POST",
    headers: { ...entered, Origin: GAME, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby: true }),
  });
  const room = (await made.json()) as RoomCreated;
  const host = await arrive(room, { name: "Kim", token: room.hostToken });
  await vi.waitFor(() => expect(host.got.some(({ kind }) => kind === "lobby")).toBe(true));
  return { room, host, path: `/api/rooms/${room.roomId}` };
}

const logged = (): Pick<AdminLogEntry, "actor" | "action" | "target">[] =>
  store.logPage(Date.now()).map(({ actor, action, target }) => ({ actor, action, ...(target ? { target } : {}) }));

describe("naming and locking a room from the admin panel (#1454)", () => {
  it("names a room, shows it in the lobby, the panel and Live now, and takes the name away", async () => {
    const { room, host, path } = await lobbyRoom();
    host.ws.send(
      JSON.stringify({
        v: 1,
        ch: "room",
        kind: "lobby-set",
        settings: { listed: true },
        seats: [{ id: "s1", label: "H" }],
      }),
    );
    const ask = as("mara");
    expect((await ask("PATCH", path, { name: "  Friday   night " })).status).toBe(204);
    await vi.waitFor(() =>
      expect(host.got.filter(({ kind }) => kind === "lobby").at(-1)).toMatchObject({ name: "Friday night" }),
    );
    expect((await ask("GET", "/api/rooms")).body.rooms[0]).toMatchObject({ name: "Friday night", locked: false });
    await vi.waitFor(async () => {
      const live = (await (
        await fetch(`http://${players}/rooms/live`, { headers: { ...entered, Origin: GAME } })
      ).json()) as {
        rooms: { code: string; name?: string; locked?: true }[];
      };
      expect(live.rooms).toMatchObject([{ code: room.code, name: "Friday night" }]);
      // A room sends its listing at most every LIVE_PUBLISH_MIN_MS, and it was listed only just now.
    }, LIVE_PUBLISH_MIN_MS + 3_000);

    expect((await ask("PATCH", path, { name: null })).status).toBe(204);
    await vi.waitFor(async () => expect((await ask("GET", "/api/rooms")).body.rooms[0].name).toBeUndefined());
    expect(logged()).toEqual([
      { actor: "mara", action: "rename-room", target: room.code },
      { actor: "mara", action: "rename-room", target: `Friday night (${room.code})` },
    ]);
  }, 20_000);

  it("locks a room: someone new is refused without the password and let in with it; the host and the connected stay", async () => {
    const { room, host, path } = await lobbyRoom();
    const early = await arrive(room, { name: "Early" });
    await vi.waitFor(() => expect(early.got.some(({ kind }) => kind === "welcome")).toBe(true));
    const ask = as("quin");
    expect((await ask("PATCH", path, { password: "tesseract" })).status).toBe(204);
    await vi.waitFor(() =>
      expect(host.got.filter(({ kind }) => kind === "lobby").at(-1)).toMatchObject({ locked: true }),
    );
    expect((await ask("GET", "/api/rooms")).body.rooms[0]).toMatchObject({ locked: true });
    expect(early.ws.readyState).toBe(WebSocket.OPEN);

    const without = await arrive(room, { name: "Ann" });
    expect(await without.closed).toEqual({ code: 1008, reason: "room password" });
    expect(without.got.find(({ kind }) => kind === "refused")).toMatchObject({ reason: "room-password" });
    const forged = await arrive(room, { name: "Ann", roomTicket: "9999999999999.AAAA" });
    expect(await forged.closed).toEqual({ code: 1008, reason: "room password" });
    const wrong = await knock(room, "nope");
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toMatchObject({ reason: "wrong-password" });

    const ticket = await ticketFor(room, "tesseract");
    const right = await arrive(room, { name: "Ann", roomTicket: ticket });
    await vi.waitFor(() => expect(right.got.some(({ kind }) => kind === "welcome")).toBe(true));
    const back = await arrive(room, { name: "Kim", token: room.hostToken });
    await vi.waitFor(() => expect(back.got.some(({ kind }) => kind === "welcome")).toBe(true));

    expect((await ask("PATCH", path, { password: null })).status).toBe(204);
    const open = await arrive(room, { name: "Bea" });
    await vi.waitFor(() => expect(open.got.some(({ kind }) => kind === "welcome")).toBe(true));
    expect(logged().map(({ action }) => action)).toEqual(["remove-room-password", "set-room-password"]);
    expect(logged().every(({ target }) => target === room.code)).toBe(true);
  });

  it("changes both at once and logs each", async () => {
    const { room, path } = await lobbyRoom();
    expect((await as("mara")("PATCH", path, { name: "Table 3", password: "x1" })).status).toBe(204);
    expect(logged()).toEqual([
      { actor: "mara", action: "set-room-password", target: room.code },
      { actor: "mara", action: "rename-room", target: `Table 3 (${room.code})` },
    ]);
  });

  it("refuses what makes no sense, an unknown room and a room without a code", async () => {
    const { path } = await lobbyRoom();
    const ask = as("mara");
    for (const body of [
      {},
      { name: 7 },
      { name: "x".repeat(MAX_ROOM_NAME_LENGTH * 4 + 1) },
      { password: "" },
      { password: "   " },
      { password: 7 },
      { password: "x".repeat(MAX_ROOM_PASSWORD_UNITS + 1) },
      // Past 64 characters, though within the raw cap, and text that cannot be sent on.
      { password: "x".repeat(MAX_ROOM_PASSWORD_LENGTH + 1) },
      { password: "ab\ud800" },
    ]) {
      expect((await ask("PATCH", path, body)).status, JSON.stringify(body).slice(0, 40)).toBe(400);
    }
    expect((await ask("PATCH", "/api/rooms/AAAAAAAAAAAA", { name: "x" })).status).toBe(404);
    // A watch room has no code and so no lobby to show a name or ask a password in.
    const watch = (await (
      await fetch(`http://${players}/room`, {
        method: "POST",
        headers: { ...entered, Origin: GAME, "Content-Type": "application/json" },
        body: JSON.stringify({ lobby: false }),
      })
    ).json()) as RoomCreated;
    const watcher = await arrive(watch, { name: "Kim", token: watch.hostToken });
    await vi.waitFor(() => expect(watcher.got.some(({ kind }) => kind === "welcome")).toBe(true));
    expect(await ask("PATCH", `/api/rooms/${watch.roomId}`, { name: "x" })).toEqual({
      status: 409,
      body: { reason: "no-code" },
    });
    const form = await fetch(`${base}${path}`, {
      method: "PATCH",
      headers: { "Content-Type": "text/plain" },
      body: "{}",
    });
    // Only JSON is taken as a change, before anyone is asked who they are.
    expect(form.status).toBe(415);
    expect(logged()).toEqual([]);
  });
});

describe("the room door on the room server (#1454)", () => {
  afterEach(() => vi.useRealTimers());

  it("is refused without the server's password, like every other call, and answers 404 for no such room", async () => {
    const { room } = await lobbyRoom();
    const bare = await fetch(`http://${players}/room/${room.roomId}/door`, {
      method: "POST",
      headers: { Origin: GAME },
      body: JSON.stringify({ password: "x" }),
    });
    expect(bare.status).toBe(401);
    expect(await bare.json()).toEqual({ reason: "password" });
    const none = await knock({ roomId: "ZZZZZZZZZZZZ" } as RoomCreated, "x");
    expect(none.status).toBe(404);
    expect(await none.json()).toMatchObject({ reason: "not-found" });
  });

  it("keeps a ticket good for reconnects, and a changed password makes everyone go through the door again", async () => {
    const { room, path } = await lobbyRoom();
    const ask = as("quin");
    await ask("PATCH", path, { password: "tesseract" });
    const ticket = await ticketFor(room, "tesseract");
    for (let i = 0; i < 2; i++) {
      const again = await arrive(room, { name: `Ann ${i}`, roomTicket: ticket });
      await vi.waitFor(() => expect(again.got.some(({ kind }) => kind === "welcome")).toBe(true));
    }
    await ask("PATCH", path, { password: "second" });
    const stale = await arrive(room, { name: "Ann", roomTicket: ticket });
    expect(await stale.closed).toEqual({ code: 1008, reason: "room password" });
    expect((await knock(room, "tesseract")).status).toBe(401);
    const fresh = await arrive(room, { name: "Ann", roomTicket: await ticketFor(room, "second") });
    await vi.waitFor(() => expect(fresh.got.some(({ kind }) => kind === "welcome")).toBe(true));
  });

  it("counts wrong passwords per address like the server's own, and a right one gives its try back", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(1_800_000_000_000);
    const { room, path } = await lobbyRoom();
    await as("quin")("PATCH", path, { password: "tesseract" });
    // The room's own bucket gives one try every ten seconds, so these get through it.
    const step = () => vi.setSystemTime(Date.now() + 10_000);
    for (let i = 0; i < 9; i++) {
      step();
      expect((await knock(room, `guess ${i}`)).status).toBe(401);
    }
    // The right one is let in and gives its try back, so one more wrong password is still allowed ...
    step();
    expect((await knock(room, "tesseract")).status).toBe(200);
    step();
    expect((await knock(room, "guess 9")).status).toBe(401);
    // ... and then the address waits out the window, even with the right password.
    step();
    const slowed = await knock(room, "tesseract");
    expect(slowed.status).toBe(429);
    const body = (await slowed.json()) as { reason: string; retryAfterMs: number };
    expect(body.reason).toBe("rate-limited");
    expect(body.retryAfterMs).toBeGreaterThan(10 * 60_000);
    expect(Number(slowed.headers.get("Retry-After"))).toBeGreaterThan(600);
  });
});

describe("the rule that every new room needs a password (#1454)", () => {
  const postLobby = async (password?: string) =>
    fetch(`http://${players}/room`, {
      method: "POST",
      headers: { ...entered, Origin: GAME, "Content-Type": "application/json" },
      body: JSON.stringify({ lobby: true, ...(password === undefined ? {} : { password }) }),
    });
  const health = async () =>
    (await (await fetch(`http://${players}/health`)).json()) as { roomPassword?: string; roomPasswords?: true };

  it("is kept and shown by the settings, logged, and named by /health while it is on", async () => {
    const ask = as("quin");
    expect((await ask("GET", "/api/settings")).body.roomsNeedPassword).toBe(false);
    expect((await health()).roomPassword).toBeUndefined();
    // Rooms here can have a password whether or not the rule is on: a game sends its watch hello by this.
    expect((await health()).roomPasswords).toBe(true);
    expect((await ask("PATCH", "/api/settings", { roomsNeedPassword: true })).body.roomsNeedPassword).toBe(true);
    expect((await ask("GET", "/api/settings")).body.roomsNeedPassword).toBe(true);
    expect((await health()).roomPassword).toBe("required");
    expect((await health()).roomPasswords).toBe(true);
    // Saying it again is no change and logs nothing more.
    await ask("PATCH", "/api/settings", { roomsNeedPassword: true });
    expect((await as("mara")("PATCH", "/api/settings", { roomsNeedPassword: false })).status).toBe(403);
    await ask("PATCH", "/api/settings", { roomsNeedPassword: false });
    expect((await health()).roomPassword).toBeUndefined();
    expect((await health()).roomPasswords).toBe(true);
    expect(logged()).toEqual([
      { actor: "quin", action: "change-room-rules", target: "off" },
      { actor: "quin", action: "change-room-rules", target: "on" },
    ]);
    expect((await ask("PATCH", "/api/settings", { roomsNeedPassword: "yes" })).status).toBe(400);
  });

  it("refuses a lobby room without a password while on, takes one with it, and leaves a watch room alone", async () => {
    await as("quin")("PATCH", "/api/settings", { roomsNeedPassword: true });
    const refused = await postLobby();
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ reason: "password-required" });
    expect((await postLobby("   ")).status).toBe(400);

    const made = await postLobby("tesseract");
    expect(made.status).toBe(201);
    const room = (await made.json()) as RoomCreated;
    expect((await as("mara")("GET", "/api/rooms")).body.rooms[0]).toMatchObject({ locked: true });
    const host = await arrive(room, { name: "Kim", token: room.hostToken });
    await vi.waitFor(() => expect(host.got.some(({ kind }) => kind === "lobby")).toBe(true));
    const guest = await arrive(room, { name: "Ann" });
    expect(await guest.closed).toEqual({ code: 1008, reason: "room password" });
    const right = await arrive(room, { name: "Ann", roomTicket: await ticketFor(room, "tesseract") });
    await vi.waitFor(() => expect(right.got.some(({ kind }) => kind === "welcome")).toBe(true));

    // The host of this open room cannot take its password away while the rule stands, and can once it is off.
    host.ws.send(JSON.stringify({ v: 1, ch: "room", kind: "room-set", password: null }));
    await vi.waitFor(() =>
      expect(host.got.find(({ kind }) => kind === "refused")).toMatchObject({ reason: "password-required" }),
    );
    await as("quin")("PATCH", "/api/settings", { roomsNeedPassword: false });
    host.ws.send(JSON.stringify({ v: 1, ch: "room", kind: "room-set", password: null }));
    // The panel looks at the rooms again only every few seconds.
    await vi.waitFor(
      async () => expect((await as("mara")("GET", "/api/rooms")).body.rooms[0].locked).toBe(false),
      ROOMS_LOOK_MS,
    );

    // With the rule off a lobby room opens without one, as before.
    expect((await postLobby()).status).toBe(201);
  }, 30_000);

  it("lets the host name and lock a room with room-set, and the panel shows both", async () => {
    const room = (await (await postLobby()).json()) as RoomCreated;
    const host = await arrive(room, { name: "Kim", token: room.hostToken });
    await vi.waitFor(() => expect(host.got.some(({ kind }) => kind === "lobby")).toBe(true));
    host.ws.send(JSON.stringify({ v: 1, ch: "room", kind: "room-set", name: "Kim's table", password: "pw1" }));
    await vi.waitFor(
      async () =>
        expect((await as("mara")("GET", "/api/rooms")).body.rooms[0]).toMatchObject({
          name: "Kim's table",
          locked: true,
        }),
      ROOMS_LOOK_MS,
    );
  }, 15_000);
});
