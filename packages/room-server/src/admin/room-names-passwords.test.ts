import { WebSocket } from "ws";
import type { AdminLogEntry } from "@mc/room-admin/api";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { LIVE_PUBLISH_MIN_MS, MAX_ROOM_NAME_LENGTH, MAX_ROOM_PASSWORD_UNITS } from "@mc/sync-worker/room-protocol";
import { createRoomServer, type RoomServer } from "../server.js";
import { ACCESS, ENTERED, newSettings, PROTOCOLS } from "../test-access.js";
import { hashPassword } from "./passwords.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const GAME = "https://marvel.champions-digital-game.com";
const BUILD = { appVersion: "1.7.0", contentVersion: "c1" };

let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let players: string;
let remove: () => void;

beforeEach(async () => {
  store = new AdminStore(":memory:");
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
  const ws = new WebSocket(`ws://${players}/room/${room.roomId}/ws`, PROTOCOLS, { headers: { Origin: GAME } });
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

async function lobbyRoom() {
  const made = await fetch(`http://${players}/room`, {
    method: "POST",
    headers: { ...ENTERED, Origin: GAME, "Content-Type": "application/json" },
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
        await fetch(`http://${players}/rooms/live`, { headers: { ...ENTERED, Origin: GAME } })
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
    const wrong = await arrive(room, { name: "Ann", roomPassword: "nope" });
    expect(await wrong.closed).toEqual({ code: 1008, reason: "room password" });

    const right = await arrive(room, { name: "Ann", roomPassword: "tesseract" });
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
    ]) {
      expect((await ask("PATCH", path, body)).status, JSON.stringify(body).slice(0, 40)).toBe(400);
    }
    expect((await ask("PATCH", "/api/rooms/AAAAAAAAAAAA", { name: "x" })).status).toBe(404);
    // A watch room has no code and so no lobby to show a name or ask a password in.
    const watch = (await (
      await fetch(`http://${players}/room`, {
        method: "POST",
        headers: { ...ENTERED, Origin: GAME, "Content-Type": "application/json" },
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
