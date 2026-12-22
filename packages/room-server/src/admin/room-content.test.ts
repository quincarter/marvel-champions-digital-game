/** The welcome message and the mods rooms may use, set in the admin panel (#1454): saved, logged, and in force at once. */
import { WebSocket } from "ws";
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { RoomAccess } from "../access.js";
import { createRoomServer, type RoomServer } from "../server.js";
import { newSettings } from "../test-access.js";
import type { ModStore } from "./mod-store.js";
import { type AdminServer, createAdminServer } from "./server.js";
import { AdminStore } from "./store.js";

const GAME = "https://marvel.champions-digital-game.com";
const MOD = { id: "pack-a", name: "Pack A", creator: "Ava", needs: [] };

let store: AdminStore;
let rooms: RoomServer;
let admin: AdminServer;
let base: string;
let players: string;
let remove: () => void;
let token: string;
let inStore: Awaited<ReturnType<ModStore["list"]>>;
const sockets: WebSocket[] = [];

beforeEach(async () => {
  inStore = [MOD];
  store = new AdminStore(":memory:");
  store.addUser("quin", "owner", "unused", 1);
  store.addUser("mara", "moderator", "unused", 1);
  const made = newSettings();
  remove = made.remove;
  const { access } = made.settings;
  const signedIn = new RoomAccess(access).signIn(access.password, "test", 0);
  if (!signedIn.ok) throw new Error("the test password was refused");
  token = signedIn.token;
  rooms = createRoomServer({ access, database: ":memory:", log: () => {} });
  players = `127.0.0.1:${await rooms.listen(0, "127.0.0.1")}`;
  const modStore = { list: async () => inStore };
  admin = createAdminServer({ store, rooms, settings: made.settings, modStore, log: () => {} });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
});
afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.terminate();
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
      headers: { Cookie: cookie, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: answer.status, body: (await answer.json()) as any };
  };
}
const logged = () => store.logPage(Date.now()).map(({ action, target }) => [action, target ?? ""]);

const openRoom = async (): Promise<RoomCreated> => {
  const answer = await fetch(`http://${players}/room`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, Origin: GAME, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby: true }),
  });
  return (await answer.json()) as RoomCreated;
};

/** Somebody in a room; what the room sends them, newest last. */
async function arrive(room: RoomCreated, hello: object) {
  const ws = new WebSocket(`ws://${players}/room/${room.roomId}/ws`, accessSubprotocols(token), {
    headers: { Origin: GAME },
  });
  sockets.push(ws);
  const got: Record<string, any>[] = [];
  ws.on("message", (data) => void (data.toString().startsWith("{") && got.push(JSON.parse(data.toString()))));
  await new Promise((opened) => ws.once("open", opened));
  const send = (message: object) => ws.send(JSON.stringify({ v: 1, ch: "room", ...message }));
  send({
    kind: "hello",
    build: { appVersion: "1.10.0", contentVersion: "c1" },
    caps: ["watch", "chat", "seats"],
    ...hello,
  });
  const last = (kind: string) => got.findLast((message) => message.kind === kind);
  await vi.waitFor(() => expect(last("lobby")).toBeDefined());
  return { send, last };
}

describe("what an owner says about the rooms on their server (#1454)", () => {
  it("welcomes whoever joins from then on, and stops once the message is taken away", async () => {
    const ask = as("quin");
    const room = await openRoom();
    const saved = await ask("PATCH", "/api/settings", { welcome: "  Be kind.\n" });
    expect(saved).toMatchObject({ status: 200, body: { welcome: "Be kind." } });
    const host = await arrive(room, { name: "Kim", token: room.hostToken });
    await vi.waitFor(() => expect(host.last("server-welcome")).toMatchObject({ ch: "chat", text: "Be kind." }));

    await ask("PATCH", "/api/settings", { welcome: "" });
    const guest = await arrive(room, { name: "Ann" });
    guest.send({ ch: "chat", kind: "say", text: "hello" });
    await vi.waitFor(() => expect(guest.last("said")).toBeDefined());
    expect(guest.last("server-welcome")).toBeUndefined();
    expect(logged()).toEqual([
      ["remove-welcome", ""],
      ["change-welcome", ""],
    ]);
  });

  it("holds an open room to the mods chosen, at once, and says so in its lobby", async () => {
    const room = await openRoom();
    const host = await arrive(room, { name: "Kim", token: room.hostToken });
    expect(host.last("lobby")).not.toHaveProperty("modsAllowed");
    await as("quin")("PATCH", "/api/settings", { modRule: "chosen", chosenMods: { add: ["pack-a"] } });
    // Without the host doing anything, so a mod just allowed can be turned on.
    await vi.waitFor(() => expect(host.last("lobby")).toMatchObject({ modsAllowed: ["pack-a"] }));
    const use = (id: string) => host.send({ kind: "lobby-set", settings: { mods: [{ id, version: "1.0.0" }] } });
    use("pack-b");
    await vi.waitFor(() => expect(host.last("refused")).toMatchObject({ reason: "server-mods" }));
    use("pack-a");
    await vi.waitFor(() =>
      expect(host.last("lobby")).toMatchObject({ modsAllowed: ["pack-a"], settings: { mods: [{ id: "pack-a" }] } }),
    );
    await as("quin")("PATCH", "/api/settings", { modRule: "any" });
    await vi.waitFor(() => expect(host.last("lobby")).not.toHaveProperty("modsAllowed"));
    expect(logged()).toEqual([
      ["change-room-mods", "any"],
      ["change-room-mods", "chosen"],
    ]);
  });

  it("is for owners, who are told what is wrong with a change", async () => {
    const mara = as("mara");
    expect((await mara("PATCH", "/api/settings", { welcome: "x" })).status).toBe(403);
    expect((await mara("GET", "/api/mods")).status).toBe(403);
    const refusal = async (change: object) => (await as("quin")("PATCH", "/api/settings", change)).body.reason;
    expect(await refusal({ welcome: "x".repeat(281) })).toBe("welcome-long");
    expect(await refusal({ welcome: 7 })).toBe("bad-request");
    expect(await refusal({ modRule: "some" })).toBe("bad-request");
    expect(await refusal({ chosenMods: "pack-a" })).toBe("bad-request");
    expect(await refusal({ chosenMods: { add: "pack-a" } })).toBe("bad-request");
    expect(await refusal({ chosenMods: { remove: [7] } })).toBe("bad-request");
    expect(await refusal({ chosenMods: { add: ["Not an id"] } })).toBe("bad-mod");
    // The longest list of the longest ids still fits in one request.
    const longest = Array.from({ length: 100 }, (_, i) => `${i}`.padStart(64, "0"));
    expect(await refusal({ modRule: "chosen", chosenMods: { add: longest } })).toBeUndefined();
  });

  it("offers an owner what is in the mod store, or says it can't be read", async () => {
    const ask = as("quin");
    expect(await ask("GET", "/api/mods")).toEqual({ status: 200, body: { mods: [MOD] } });
    inStore = null;
    expect(await ask("GET", "/api/mods")).toMatchObject({ status: 502, body: { reason: "no-store" } });
  });
});
