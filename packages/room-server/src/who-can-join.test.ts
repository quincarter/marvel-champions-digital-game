/** Asking players for a recovery code or an account (#1454), against the official service's own code. */
import { join } from "node:path";
import { WebSocket } from "ws";
import type { AccountSession } from "@mc/sync-worker/account-protocol";
import { handleRequest, type HandlerDeps } from "@mc/sync-worker/handler";
import {
  accessSubprotocols,
  isRoomAccessToken,
  ROOM_ACCESS_CLOSE_CODE,
  ROOM_BLOCKED_CLOSE_CODE,
} from "@mc/sync-worker/room-access-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { SERVER_PASS_CLOCK_SLACK_MS, SERVER_PASS_TTL_MS, serverPassPath } from "@mc/sync-worker/server-pass-protocol";
import { makeEnv } from "@mc/sync-worker/test-support";
import { Blocks } from "./blocks.js";
import { createRoomServer, type RoomServer } from "./server.js";
import { KEY_RETRY_MS, ServerPasses } from "./server-passes.js";
import { SqliteStore } from "./sqlite-store.js";
import { ACCESS, dataFolder, TOKEN } from "./test-access.js";

const ORIGIN = "https://marvel.champions-digital-game.com";
const ID = "5e".repeat(16);
const SPACE = "a1".repeat(16);
const CODE_TOKEN = "T".repeat(43);

let folder: ReturnType<typeof dataFolder>;
let server: RoomServer;
let base: string;
let clock: number;
/** Whether the official service can be reached, and how often it was asked for its key. */
let service: { up: boolean; asked: number; secret: string };
let passes: ServerPasses;
let ask: (method: string, path: string, token: string | null, body?: unknown) => Promise<Response>;

beforeEach(async () => {
  clock = 1_000_000;
  service = { up: true, asked: 0, secret: "s".repeat(40) };
  const env = makeEnv({
    ACCOUNTS_ENABLED: "true",
    ACCOUNT_KEY_SECRET: service.secret,
    CLERK_ISSUER: "https://clerk.example.test",
    CLERK_AUTHORIZED_PARTIES: "https://game.example.test",
  });
  const deps: HandlerDeps = {
    now: () => clock,
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
    fetch: async () => Response.json({ success: true }),
    verifyClerkToken: async () => ({ ok: true, userId: "user_a", sessionId: "sess_1" }),
  };
  const official = (request: Request) => handleRequest(request, { ...env, ACCOUNT_KEY_SECRET: service.secret }, deps);
  ask = (method, path, token, body) =>
    official(
      new Request(`https://official.test${path}`, {
        method,
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );
  await ask("POST", `/sync/${SPACE}`, CODE_TOKEN);
  passes = new ServerPasses({
    id: ID,
    service: "https://official.test",
    fetch: async (input) => {
      service.asked += 1;
      if (!service.up) throw new TypeError("fetch failed");
      return official(new Request(input as string));
    },
    log: (line) => logged.push(line),
  });
  logged.length = 0;
  folder = dataFolder();
  server = createRoomServer({
    access: ACCESS,
    join: "code",
    passes,
    database: join(folder.dir, "rooms.sqlite"),
    trustProxy: true,
    deps: { now: () => clock },
    log: () => {},
  });
  base = `127.0.0.1:${await server.listen(0, "127.0.0.1")}`;
});
afterEach(async () => {
  await server.close();
  folder.remove();
});

const logged: string[] = [];

const passFor = async (token = CODE_TOKEN, space = SPACE, id = ID): Promise<string> =>
  ((await (await ask("POST", serverPassPath(space), token, { server: id })).json()) as { pass: string }).pass;

/** An account with a space of its own, as a signed-in device has it. */
async function account(): Promise<{ pass: () => Promise<string> }> {
  const device = { platform: "web", name: "Browser" };
  const signedIn = await ask("POST", "/auth/session", null, { clerkToken: "good", device });
  const { sessionToken, spaceId } = (await signedIn.json()) as AccountSession;
  await ask("POST", `/sync/${spaceId}`, sessionToken);
  return { pass: () => passFor(sessionToken, spaceId) };
}

const enter = async (pass?: unknown, password = ACCESS.password, from = "203.0.113.7") => {
  const answer = await fetch(`http://${base}/access`, {
    method: "POST",
    headers: { Origin: ORIGIN, "X-Forwarded-For": from },
    body: JSON.stringify({ password, pass }),
  });
  return { status: answer.status, ...((await answer.json()) as { reason?: string; token?: string }) };
};

const list = async (token: string, from = "203.0.113.7"): Promise<number> =>
  (await fetch(`http://${base}/rooms/live`, { headers: { Authorization: `Bearer ${token}`, "X-Forwarded-For": from } }))
    .status;

/** Opens a socket; resolves with it, or with the code it was closed with at once. */
function open(path: string, token: string, from = "203.0.113.7") {
  const headers = { Origin: ORIGIN, "X-Forwarded-For": from };
  const ws = new WebSocket(`ws://${base}${path}`, accessSubprotocols(token), { headers });
  const closed = new Promise<number>((done) => ws.once("close", done));
  return new Promise<{ ws: WebSocket; closed: Promise<number> }>((done, failed) => {
    ws.once("open", () => done({ ws, closed }));
    ws.once("error", failed);
  });
}

describe("a server that asks for a recovery code or an account", () => {
  it("says so, with the id a pass is made for", async () => {
    const health = async () => (await fetch(`http://${base}/health`)).json();
    expect(await health()).toMatchObject({ password: true, join: "code", id: ID });
    server.configure({ access: ACCESS, join: "name" });
    expect(await health()).not.toHaveProperty("join");
    expect(await health()).not.toHaveProperty("id");
  });

  it("takes the password with a pass, and gives a token that opens everything", async () => {
    const entered = await enter(await passFor());
    expect(entered.status).toBe(200);
    expect(isRoomAccessToken(entered.token)).toBe(true);
    expect(await list(entered.token!)).toBe(200);
    expect((await open("/rooms/live/ws", entered.token!)).ws.protocol).toBe("mc-room");
  });

  it("gives the same player the same token, and another player another", async () => {
    const first = await enter(await passFor());
    expect((await enter(await passFor())).token).toBe(first.token);
    expect((await enter(await (await account()).pass())).token).not.toBe(first.token);
  });

  it("refuses the password alone, a wrong one with a good pass, and a token made up from a good one", async () => {
    expect(await enter()).toEqual({ status: 403, reason: "join" });
    expect(await enter(await passFor(), "a guess")).toEqual({ status: 401, reason: "password" });
    expect(await list(TOKEN), "the password's own token").toBe(401);
    const bytes = Buffer.from((await enter(await passFor())).token!, "base64url");
    bytes[0] = 2;
    expect(await list(bytes.toString("base64url")), "a code's token, as an account's").toBe(401);
  });

  it("takes a pass once, for this server, and not after it ran out", async () => {
    const pass = await passFor();
    expect((await enter(pass)).status).toBe(200);
    expect(await enter(pass)).toEqual({ status: 403, reason: "pass" });
    expect(await enter(await passFor(CODE_TOKEN, SPACE, "0f".repeat(16)))).toEqual({ status: 403, reason: "pass" });
    const late = await passFor();
    clock += SERVER_PASS_TTL_MS + SERVER_PASS_CLOCK_SLACK_MS;
    expect(logged).toEqual([]);
    expect(await enter(late)).toEqual({ status: 403, reason: "pass" });
    expect(await enter(late)).toEqual({ status: 403, reason: "pass" });
    expect(logged, "said once").toEqual([expect.stringContaining("Is its clock right?")]);
    for (const pass of [5, "x".repeat(600)]) expect((await enter(pass)).status).toBe(400);
    expect(await enter("nonsense")).toEqual({ status: 403, reason: "pass" });
  });

  it("says when the official service can't be asked, tries again later, and needs it only once", async () => {
    service.up = false;
    expect(await enter(await passFor())).toEqual({ status: 503, reason: "service" });
    service.up = true;
    expect((await enter(await passFor())).status, "not asked again at once").toBe(503);
    expect(service.asked).toBe(1);
    clock += KEY_RETRY_MS;
    expect((await enter(await passFor())).status).toBe(200);
    service.up = false;
    clock += KEY_RETRY_MS;
    expect((await enter(await passFor())).status).toBe(200);
    expect(service.asked).toBe(2);
  });

  it("takes the service's new key when it has one", async () => {
    expect((await enter(await passFor())).status).toBe(200);
    service.secret = "t".repeat(40);
    clock += KEY_RETRY_MS;
    expect((await enter(await passFor())).status).toBe(200);
  });

  it("shows admins what each player showed", async () => {
    const { token } = await enter(await passFor());
    const headers = { Origin: ORIGIN, Authorization: `Bearer ${token}` };
    const made = await fetch(`http://${base}/room`, { method: "POST", headers, body: '{"lobby":true}' });
    const { roomId } = (await made.json()) as RoomCreated;
    const { ws } = await open(`/room/${roomId}/ws`, token!);
    const build = { appVersion: "1.7.0", contentVersion: "c1" };
    ws.send(JSON.stringify({ v: 1, ch: "room", kind: "hello", name: "Sam", build, caps: ["watch"] }));
    await vi.waitFor(async () =>
      expect((await server.admin.rooms())[0]!.people).toMatchObject([{ name: "Sam", via: "code" }]),
    );
  });
});

describe("changing who can join", () => {
  it("cuts off only those who have too little, and lets them back in with more", async () => {
    server.configure({ access: ACCESS, join: "name" });
    const named = (await enter()).token!;
    expect(named).toBe(TOKEN);
    const byName = await open("/rooms/live/ws", named);
    server.configure({ access: ACCESS, join: "code" });
    expect(await byName.closed).toBe(ROOM_ACCESS_CLOSE_CODE);

    const coded = (await enter(await passFor())).token!;
    const signedIn = await account();
    const accounted = (await enter(await signedIn.pass())).token!;
    const [byCode, byAccount] = [await open("/rooms/live/ws", coded), await open("/rooms/live/ws", accounted)];
    server.configure({ access: ACCESS, join: "account" });
    expect(await byCode.closed).toBe(ROOM_ACCESS_CLOSE_CODE);
    expect(byAccount.ws.readyState).toBe(WebSocket.OPEN);
    expect(await enter(await passFor())).toEqual({ status: 403, reason: "join" });
    expect([await list(coded), await list(accounted)]).toEqual([401, 200]);

    server.configure({ access: ACCESS, join: "name" });
    expect([await list(named), await list(coded), await list(accounted)], "asking less").toEqual([200, 200, 200]);
  });

  it("ends a known player's token with the password it came with", async () => {
    const { token } = await enter(await passFor());
    server.configure({ access: { password: "saturday night", key: ACCESS.key }, join: "code" });
    expect(await list(token!)).toBe(401);
  });
});

describe("blocking a player who showed a code or an account", () => {
  it("keeps them out from another address too, and leaves everyone else in", async () => {
    const { token } = await enter(await passFor());
    const other = (await enter(await (await account()).pass(), ACCESS.password, "198.51.100.4")).token!;
    const headers = { Origin: ORIGIN, Authorization: `Bearer ${other}`, "X-Forwarded-For": "198.51.100.4" };
    const made = await fetch(`http://${base}/room`, { method: "POST", headers, body: '{"lobby":true}' });
    const { roomId } = (await made.json()) as RoomCreated;
    const { ws, closed } = await open(`/room/${roomId}/ws`, token!);
    const build = { appVersion: "1.7.0", contentVersion: "c1" };
    ws.send(JSON.stringify({ v: 1, ch: "room", kind: "hello", name: "Sam", build, caps: ["watch"] }));
    await vi.waitFor(async () => expect((await server.admin.rooms())[0]!.people).toHaveLength(1));
    // The same player's second device, somewhere else.
    const phone = await open("/rooms/live/ws", token!, "192.0.2.9");
    const { id } = (await server.admin.rooms())[0]!.people[0]!;
    await server.admin.removePerson(roomId, id, { scope: "server", by: "mara" });
    await closed;
    expect(await phone.closed).toBe(ROOM_BLOCKED_CLOSE_CODE);
    expect(server.admin.blocks()).toMatchObject([{ name: "Sam", via: "code", address: "203.0.113.7" }]);
    expect(await list(token!, "192.0.2.9")).toBe(403);
    expect(await enter(await passFor(), ACCESS.password, "192.0.2.9")).toEqual({ status: 403, reason: "blocked" });
    expect(await list(other, "198.51.100.4")).toBe(200);

    server.admin.unblock(server.admin.blocks()[0]!.id);
    expect(await list(token!, "192.0.2.9")).toBe(200);
  });

  it("is kept in a file from before players could show who they are", () => {
    const { db } = new SqliteStore(":memory:");
    db.exec(`CREATE TABLE blocks (id INTEGER PRIMARY KEY AUTOINCREMENT, address TEXT NOT NULL, room TEXT, code TEXT,
      name TEXT, by_user TEXT NOT NULL, at INTEGER NOT NULL) STRICT`);
    db.exec("INSERT INTO blocks (address, name, by_user, at) VALUES ('203.0.113.7', 'Kim', 'mara', 1)");
    const blocks = new Blocks(db);
    const player = { via: "account", player: "p".repeat(20) } as const;
    blocks.add({ ip: "192.0.2.9", player, room: null, name: "Sam", by: "mara", at: 2 });
    expect(blocks.list()).toMatchObject([{ name: "Sam", via: "account" }, { name: "Kim" }]);
    expect(blocks.list()[1]).not.toHaveProperty("via");
    expect(blocks.on({ ip: "198.51.100.4", player })).toBe("server");
    expect(blocks.on({ ip: "198.51.100.4" })).toBeNull();
  });
});
