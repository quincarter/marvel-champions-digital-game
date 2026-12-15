/** The numbers for rooms an owner sets in the admin panel (#1454): saved, checked, and in force without a restart. */
import { WebSocket } from "ws";
import type { AdminLogEntry } from "@mc/room-admin/api";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { accessSubprotocols } from "@mc/sync-worker/room-access-protocol";
import { RoomAccess } from "../access.js";
import { createRoomServer, type RoomServer } from "../server.js";
import { newSettings } from "../test-access.js";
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
let entered: { Authorization: string };
let protocols: ReturnType<typeof accessSubprotocols>;
let settingsOf: ReturnType<typeof newSettings>["settings"];

async function begin(env?: Parameters<typeof newSettings>[0]) {
  store = new AdminStore(":memory:");
  store.addUser("quin", "owner", await hashPassword("x"), 1);
  store.addUser("mara", "moderator", "unused", 1);
  const made = newSettings(env);
  remove = made.remove;
  settingsOf = made.settings;
  const { access } = made.settings;
  const signedIn = new RoomAccess(access).signIn(access.password, "test", 0);
  if (!signedIn.ok) throw new Error("the test password was refused");
  entered = { Authorization: `Bearer ${signedIn.token}` };
  protocols = accessSubprotocols(signedIn.token);
  // As main.ts starts it: with the numbers the settings give.
  rooms = createRoomServer({
    access,
    database: ":memory:",
    log: () => {},
    maxRoomParticipants: made.settings.limit("maxRoomParticipants"),
    roomsPerIpPerDay: made.settings.limit("roomsPerIpPerDay"),
    roomLookupsPerIpPerHour: made.settings.limit("roomLookupsPerIpPerHour"),
  });
  players = `127.0.0.1:${await rooms.listen(0, "127.0.0.1")}`;
  admin = createAdminServer({ store, rooms, settings: made.settings, log: () => {} });
  base = `http://127.0.0.1:${await admin.listen(0)}`;
}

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

const createRoom = () =>
  fetch(`http://${players}/room`, {
    method: "POST",
    headers: { ...entered, Origin: GAME, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby: true }),
  });
const lookUp = (code: string) =>
  fetch(`http://${players}/room/code/${code}`, { headers: { ...entered, Origin: GAME } });

/** Somebody saying hello to a room; what came back, and how the socket closed, if it did. */
async function arrive(room: RoomCreated, hello: object) {
  const ws = new WebSocket(`ws://${players}/room/${room.roomId}/ws`, protocols, { headers: { Origin: GAME } });
  const got: Record<string, any>[] = [];
  const closed = new Promise<number>((done) => ws.once("close", (code) => done(code)));
  ws.on("message", (data) => {
    const text = data.toString();
    if (text.startsWith("{")) got.push(JSON.parse(text));
  });
  await new Promise((opened) => ws.once("open", opened));
  ws.send(JSON.stringify({ v: 1, ch: "room", kind: "hello", build: BUILD, caps: ["watch", "chat"], ...hello }));
  return { ws, got, closed };
}
const welcomed = (who: { got: Record<string, any>[] }) => who.got.some(({ kind }) => kind === "welcome");

const logged = (): Pick<AdminLogEntry, "actor" | "action" | "target">[] =>
  store.logPage(Date.now()).map(({ actor, action, target }) => ({ actor, action, ...(target ? { target } : {}) }));

describe("the numbers for new rooms, set in the admin panel (#1454)", () => {
  it("shows each with its default and range, saves a change, logs it and keeps it for the next start", async () => {
    await begin();
    const ask = as("quin");
    expect((await ask("GET", "/api/settings")).body).toMatchObject({
      locked: {},
      roomLimits: {
        maxRoomParticipants: { value: 25, default: 25, min: 2, max: 100 },
        roomsPerIpPerDay: { value: 20, default: 20, min: 1, max: 10_000 },
        roomLookupsPerIpPerHour: { value: 60, default: 60, min: 1, max: 100_000 },
      },
    });
    const saved = await ask("PATCH", "/api/settings", { maxRoomParticipants: 30, roomsPerIpPerDay: 50 });
    expect(saved.body.roomLimits).toMatchObject({
      maxRoomParticipants: { value: 30 },
      roomsPerIpPerDay: { value: 50 },
      roomLookupsPerIpPerHour: { value: 60 },
    });
    // What is already so changes nothing and logs nothing more.
    await ask("PATCH", "/api/settings", { maxRoomParticipants: 30, roomLookupsPerIpPerHour: 60 });
    expect(logged()).toEqual([
      { actor: "quin", action: "change-room-rules", target: "maxRoomParticipants=30 roomsPerIpPerDay=50" },
    ]);
    expect(settingsOf.limit("maxRoomParticipants")).toBe(30);
  });

  it("is for owners, and refuses what is not a whole number in range, naming the number", async () => {
    await begin();
    const ask = as("quin");
    expect((await as("mara")("PATCH", "/api/settings", { roomsPerIpPerDay: 5 })).status).toBe(403);
    const refusal = async (change: object) => {
      const answer = await ask("PATCH", "/api/settings", change);
      return [answer.status, answer.body.reason];
    };
    expect(await refusal({ maxRoomParticipants: 1 })).toEqual([400, "participants-range"]);
    expect(await refusal({ maxRoomParticipants: 101 })).toEqual([400, "participants-range"]);
    expect(await refusal({ roomsPerIpPerDay: 0 })).toEqual([400, "rooms-per-day-range"]);
    expect(await refusal({ roomsPerIpPerDay: 10_001 })).toEqual([400, "rooms-per-day-range"]);
    expect(await refusal({ roomLookupsPerIpPerHour: 100_001 })).toEqual([400, "lookups-per-hour-range"]);
    expect(await refusal({ roomLookupsPerIpPerHour: 1.5 })).toEqual([400, "bad-request"]);
    expect(await refusal({ roomLookupsPerIpPerHour: "9" })).toEqual([400, "bad-request"]);
    // A refused change keeps none of it, even what was in range.
    expect(await refusal({ roomLookupsPerIpPerHour: 90, maxRoomParticipants: 1 })).toEqual([400, "participants-range"]);
    expect((await ask("GET", "/api/settings")).body.roomLimits.roomLookupsPerIpPerHour.value).toBe(60);
    expect(logged()).toEqual([]);
  });

  it("takes rooms per day and lookups per hour at once, without a restart", async () => {
    await begin();
    const ask = as("quin");
    await ask("PATCH", "/api/settings", { roomsPerIpPerDay: 2, roomLookupsPerIpPerHour: 2 });
    const first = (await (await createRoom()).json()) as RoomCreated;
    expect((await createRoom()).status).toBe(201);
    expect((await createRoom()).status).toBe(429);
    await ask("PATCH", "/api/settings", { roomsPerIpPerDay: 3 });
    expect((await createRoom()).status).toBe(201);
    expect((await createRoom()).status).toBe(429);

    expect((await lookUp(first.code!)).status).toBe(200);
    expect((await lookUp(first.code!)).status).toBe(200);
    expect((await lookUp(first.code!)).status).toBe(429);
    await ask("PATCH", "/api/settings", { roomLookupsPerIpPerHour: 3 });
    expect((await lookUp(first.code!)).status).toBe(200);
    expect((await lookUp(first.code!)).status).toBe(429);
  });

  it("holds a room opened after the change to the new number of people, and leaves one that is open alone", async () => {
    await begin();
    const older = (await (await createRoom()).json()) as RoomCreated;
    const olderHost = await arrive(older, { name: "Kim", token: older.hostToken });
    await vi.waitFor(() => expect(welcomed(olderHost)).toBe(true));

    await as("quin")("PATCH", "/api/settings", { maxRoomParticipants: 2 });
    const newer = (await (await createRoom()).json()) as RoomCreated;
    const newerHost = await arrive(newer, { name: "Lee", token: newer.hostToken });
    await vi.waitFor(() => expect(welcomed(newerHost)).toBe(true));
    const guest = await arrive(newer, { name: "Ann" });
    await vi.waitFor(() => expect(welcomed(guest)).toBe(true));
    const third = await arrive(newer, { name: "Bo" });
    await third.closed;
    expect(welcomed(third)).toBe(false);

    // The room that was open keeps the 25 it started with.
    for (const name of ["Ann", "Bo", "Cy"]) {
      const joined = await arrive(older, { name });
      await vi.waitFor(() => expect(welcomed(joined)).toBe(true));
    }
  }, 30_000);

  it("lets a variable set a number, and refuses to save another over it", async () => {
    await begin({ ROOMS_PER_IP_PER_DAY: "7" });
    const ask = as("quin");
    expect((await ask("GET", "/api/settings")).body).toMatchObject({
      locked: { roomsPerIpPerDay: "ROOMS_PER_IP_PER_DAY" },
      roomLimits: { roomsPerIpPerDay: { value: 7, default: 20 }, maxRoomParticipants: { value: 25 } },
    });
    const refused = await ask("PATCH", "/api/settings", { roomsPerIpPerDay: 8 });
    expect([refused.status, refused.body.reason]).toEqual([400, "locked"]);
    // What it says is no change, so a panel that sends everything it shows is not refused.
    expect((await ask("PATCH", "/api/settings", { roomsPerIpPerDay: 7, maxRoomParticipants: 40 })).status).toBe(200);
    for (let i = 0; i < 7; i++) expect((await createRoom()).status).toBe(201);
    expect((await createRoom()).status).toBe(429);
  });
});
