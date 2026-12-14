import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { connect as tcpConnect } from "node:net";
import { WebSocket } from "ws";
import { clientKey } from "@mc/sync-worker/handler";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { accessSubprotocols, ROOM_ACCESS_CLOSE_CODE } from "@mc/sync-worker/room-access-protocol";
import type { HostedObject, ObjectNamespace } from "./object-host.js";
import { createRoomServer, SendBudget, type RoomServer, type RoomServerOptions } from "./server.js";
import { ACCESS, ENTERED, PROTOCOLS, TOKEN } from "./test-access.js";

const BUILD = { appVersion: "1.6.0", contentVersion: "c1" };
const ORIGIN = "https://marvel.champions-digital-game.com";

/** A call from a player who gave the password. */
const call = (url: string, init: RequestInit = {}): Promise<Response> =>
  fetch(url, { ...init, headers: { ...(init.headers as Record<string, string>), ...ENTERED } });

interface Client {
  readonly ws: WebSocket;
  readonly messages: { kind: string; [key: string]: unknown }[];
  send(message: object): void;
  /** Resolves with the first message of this kind (already received or still to come). */
  next(kind: string, after?: number): Promise<{ kind: string; [key: string]: unknown }>;
  close(): Promise<void>;
}

const servers: RoomServer[] = [];
const dirs: string[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

async function start(
  database = ":memory:",
  name = "Test server",
  trustProxy = false,
  queueLimits?: RoomServerOptions["queueLimits"],
  rates?: Pick<RoomServerOptions, "roomsPerIpPerDay" | "roomLookupsPerIpPerHour">,
) {
  const server = createRoomServer({
    access: ACCESS,
    database,
    name,
    trustProxy,
    log: () => {},
    ...(queueLimits ? { queueLimits } : {}),
    ...rates,
  });
  servers.push(server);
  const port = await server.listen(0, "127.0.0.1");
  const base = `http://127.0.0.1:${port}`;
  return { server, base, ws: base.replace("http", "ws") };
}

async function createRoom(base: string, lobby = true): Promise<RoomCreated> {
  const res = await call(`${base}/room`, {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ lobby }),
  });
  expect(res.status).toBe(201);
  return (await res.json()) as RoomCreated;
}

function connect(url: string, origin = ORIGIN): Promise<Client> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, PROTOCOLS, { headers: { Origin: origin } });
    const messages: Client["messages"] = [];
    const waiters: { kind: string; after: number; done: (m: Client["messages"][number]) => void }[] = [];
    ws.on("message", (data) => {
      const text = data.toString();
      const parsed = text.startsWith("{") ? JSON.parse(text) : { kind: text };
      const message = { ...parsed, kind: parsed.kind ?? parsed.type };
      messages.push(message);
      for (const w of [...waiters]) {
        if (w.kind === message.kind && messages.length > w.after) {
          waiters.splice(waiters.indexOf(w), 1);
          w.done(message);
        }
      }
    });
    ws.once("open", () =>
      resolve({
        ws,
        messages,
        send: (message) => ws.send(JSON.stringify({ v: 1, ch: "room", ...message })),
        next: (kind, after = 0) => {
          const found = messages.slice(after).find((m) => m.kind === kind);
          if (found) return Promise.resolve(found);
          return new Promise((done) => waiters.push({ kind, after, done }));
        },
        close: () =>
          new Promise<void>((done) => {
            if (ws.readyState === WebSocket.CLOSED) return done();
            ws.once("close", () => done());
            ws.close();
          }),
      }),
    );
    ws.once("unexpected-response", (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
    ws.once("error", reject);
  });
}

describe("the room server", () => {
  it("answers /health with its name, version, protocol and counts", async () => {
    const { base } = await start();
    const res = await fetch(`${base}/health`, { headers: { Origin: ORIGIN } });
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(await res.json()).toMatchObject({
      ok: true,
      server: "mc-room-server",
      name: "Test server",
      protocol: 1,
      rooms: 0,
      sockets: 0,
    });
  });

  it("creates a lobby room, resolves its code, and lets a host and two seats meet in it", async () => {
    const { base, ws, server } = await start();
    const room = await createRoom(base);
    expect(room.code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/);
    const resolved = await call(`${base}/room/code/${room.code!.toLowerCase()}`, { headers: { Origin: ORIGIN } });
    expect(await resolved.json()).toEqual({ roomId: room.roomId });

    const host = await connect(`${ws}/room/${room.roomId}/ws`);
    host.send({ kind: "hello", token: room.hostToken, name: "Host", build: BUILD, caps: ["watch", "chat", "seats"] });
    expect((await host.next("welcome")).you).toMatchObject({ role: "host", name: "Host" });
    expect(await host.next("lobby")).toMatchObject({ code: room.code });
    host.send({
      kind: "lobby-set",
      settings: { askToSit: false },
      seats: [
        { id: "s1", label: "Hero 1" },
        { id: "s2", label: "Hero 2" },
      ],
    });

    const seated: Client[] = [];
    for (const name of ["Ann", "Bea"]) {
      const guest = await connect(`${ws}/room/${room.roomId}/ws`);
      guest.send({ kind: "hello", name, build: BUILD, caps: ["watch", "chat", "seats"] });
      await guest.next("welcome");
      const mark = guest.messages.length;
      guest.send({ kind: "seat-request", seat: name === "Ann" ? "s1" : "s2" });
      await guest.next("seat-token", mark);
      seated.push(guest);
    }
    expect(server.health()).toMatchObject({ rooms: 1, sockets: 3 });

    // Chat goes through the room to everyone.
    const mark = host.messages.length;
    seated[0]!.ws.send(JSON.stringify({ v: 1, ch: "chat", kind: "say", text: "hello table" }));
    expect(await host.next("said", mark)).toMatchObject({ text: "hello table" });

    // A guest on another build gets the official server's refusal.
    const stale = await connect(`${ws}/room/${room.roomId}/ws`);
    stale.send({ kind: "hello", name: "Cal", build: { ...BUILD, appVersion: "1.5.0" }, caps: ["watch", "seats"] });
    await stale.next("welcome");
    stale.send({ kind: "seat-request", seat: "s1" });
    expect(await stale.next("refused")).toMatchObject({ reason: "build-mismatch" });

    for (const c of [host, ...seated, stale]) await c.close();
  });

  it("runs a ready check: the host asks, two seated guests answer, and it ends when everyone is ready (#1490)", async () => {
    const { base, ws } = await start();
    const room = await createRoom(base);
    const caps = ["watch", "chat", "seats", "ready-check"];
    const host = await connect(`${ws}/room/${room.roomId}/ws`);
    host.send({ kind: "hello", token: room.hostToken, name: "Host", build: BUILD, caps });
    expect((await host.next("welcome")).caps).toContain("ready-check");
    await host.next("lobby");
    host.send({
      kind: "lobby-set",
      settings: { askToSit: false },
      seats: [
        { id: "s1", label: "Hero 1" },
        { id: "s2", label: "Hero 2" },
      ],
    });
    const seated: Client[] = [];
    for (const name of ["Ann", "Bea"]) {
      const guest = await connect(`${ws}/room/${room.roomId}/ws`);
      guest.send({ kind: "hello", name, build: BUILD, caps });
      await guest.next("welcome");
      const mark = guest.messages.length;
      guest.send({ kind: "seat-request", seat: name === "Ann" ? "s1" : "s2" });
      await guest.next("seat-token", mark);
      seated.push(guest);
    }
    const [ann, bea] = seated as [Client, Client];
    const mark = ann.messages.length;
    host.send({ kind: "ready-check-start" });
    const asked = (await ann.next("ready-check", mark)).check as { id: number; leftMs: number; ended?: string };
    expect(asked).toMatchObject({ durationMs: 30_000, answers: {} });
    expect(asked.ended).toBeUndefined();
    expect(asked.leftMs).toBeGreaterThan(25_000);

    // The host's view of the check, as soon as it says what `want` asks.
    const hostSees = async (want: (check: Record<string, unknown>) => boolean): Promise<Record<string, unknown>> => {
      for (let from = 0; ;) {
        const message = await host.next("ready-check", from);
        from = host.messages.indexOf(message) + 1;
        const check = message.check as Record<string, unknown> | null;
        if (check && want(check)) return check;
      }
    };
    ann.send({ kind: "ready-check-answer", id: asked.id, answer: "ready" });
    const one = await hostSees((c) => (c.answers as Record<string, string>).s1 === "ready");
    expect(one.ended).toBeUndefined();
    bea.send({ kind: "ready-check-answer", id: asked.id, answer: "ready" });
    expect(await hostSees((c) => c.ended !== undefined)).toMatchObject({
      ended: "all-ready",
      answers: { s1: "ready", s2: "ready" },
    });
    for (const c of [host, ...seated]) await c.close();
  });

  it("runs many rooms at once, each with its own code, people and chat", async () => {
    const { base, ws, server } = await start();
    const rooms = await Promise.all(Array.from({ length: 8 }, () => createRoom(base)));
    expect(new Set(rooms.map((room) => room.code)).size).toBe(8);

    const tables = await Promise.all(
      rooms.map(async (room, i) => {
        const caps = ["watch", "chat", "seats"];
        const host = await connect(`${ws}/room/${room.roomId}/ws`);
        host.send({ kind: "hello", token: room.hostToken, name: `Host ${i}`, build: BUILD, caps });
        await host.next("welcome");
        const guest = await connect(`${ws}/room/${room.roomId}/ws`);
        guest.send({ kind: "hello", name: `Guest ${i}`, build: BUILD, caps });
        await guest.next("welcome");
        return { host, guest };
      }),
    );
    expect(server.health()).toMatchObject({ rooms: 8, sockets: 16 });

    // Every table talks at the same time; each hears its own line and no other table's.
    tables.forEach(({ guest }, i) =>
      guest.ws.send(JSON.stringify({ v: 1, ch: "chat", kind: "say", text: `table ${i}` })),
    );
    await Promise.all(tables.map(({ host }) => host.next("said")));
    tables.forEach(({ host }, i) =>
      expect(host.messages.filter((m) => m.kind === "said").map((m) => m.text)).toEqual([`table ${i}`]),
    );
    for (const { host, guest } of tables) await Promise.all([host.close(), guest.close()]);
  });

  it("caps the rooms and code lookups of one address at 20 a day and 60 an hour, unless its owner says otherwise", async () => {
    const create = async (base: string) =>
      (await call(`${base}/room`, { method: "POST", headers: { Origin: ORIGIN }, body: '{"lobby":true}' })).status;
    const lookups = async (base: string, code: string, count: number) => {
      const statuses: number[] = [];
      for (let i = 0; i < count; i++)
        statuses.push((await call(`${base}/room/code/${code}`, { headers: { Origin: ORIGIN } })).status);
      return statuses;
    };
    const standard = await start();
    const { code } = await createRoom(standard.base);
    for (let i = 1; i < 20; i++) expect(await create(standard.base)).toBe(201);
    expect(await create(standard.base)).toBe(429);
    const looked = await lookups(standard.base, code!, 61);
    expect(looked.slice(0, 60).every((status) => status === 200)).toBe(true);
    expect(looked[60]).toBe(429);

    const venue = await start(undefined, undefined, undefined, undefined, {
      roomsPerIpPerDay: 22,
      roomLookupsPerIpPerHour: 62,
    });
    const room = await createRoom(venue.base);
    for (let i = 1; i < 22; i++) expect(await create(venue.base)).toBe(201);
    expect(await create(venue.base)).toBe(429);
    const venueLooked = await lookups(venue.base, room.code!, 63);
    expect(venueLooked.slice(0, 62).every((status) => status === 200)).toBe(true);
    expect(venueLooked[62]).toBe(429);
  });

  it("refuses an unknown room, a bad id and a foreign origin before the upgrade", async () => {
    const { base, ws } = await start();
    await expect(connect(`${ws}/room/AAAAAAAAAAAA/ws`)).rejects.toThrow("HTTP 404");
    await expect(connect(`${ws}/room/short/ws`)).rejects.toThrow("HTTP 404");
    const room = await createRoom(base);
    await expect(connect(`${ws}/room/${room.roomId}/ws`, "https://evil.example")).rejects.toThrow("HTTP 403");
    const res = await call(`${base}/room`, { method: "POST", headers: { Origin: "https://evil.example" } });
    expect(res.status).toBe(403);
  });

  it("serves the Live now list as a socket, answering ping itself", async () => {
    const { ws } = await start();
    const live = await connect(`${ws}/rooms/live/ws`);
    expect(await live.next("rooms")).toMatchObject({ rooms: [] });
    live.ws.send("ping");
    await live.next("pong");
    await live.close();
  });

  it("answers the routes it does not run with the Worker's turned-off reply", async () => {
    const { base } = await start();
    const res = await call(`${base}/transfer`, { method: "POST", headers: { Origin: ORIGIN }, body: "x" });
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ reason: "disabled" });
  });

  it("keeps rooms and their alarms across a restart", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mc-room-server-"));
    dirs.push(dir);
    const file = join(dir, "rooms.sqlite");
    const first = await start(file);
    const room = await createRoom(first.base);
    await first.server.close();
    servers.splice(servers.indexOf(first.server), 1);

    const second = await start(file);
    expect(second.server.health().rooms).toBe(1);
    const host = await connect(`${second.ws}/room/${room.roomId}/ws`);
    host.send({ kind: "hello", token: room.hostToken, name: "Host", build: BUILD, caps: ["watch", "chat", "seats"] });
    expect((await host.next("welcome")).you).toMatchObject({ role: "host" });
    await host.close();
  });
});

describe("the room server under hostile or broken clients", () => {
  const limiterNames = (server: RoomServer) => [
    ...(server.env.RATE_LIMITER as unknown as { instances: Map<string, unknown> }).instances.keys(),
  ];

  it("takes the caller's address from the connection, never from a header the client sent", async () => {
    const { base, server } = await start();
    await call(`${base}/room`, {
      method: "POST",
      headers: { Origin: ORIGIN, "CF-Connecting-IP": "6.6.6.6", "X-Now": "1" },
      body: "{}",
    });
    expect(limiterNames(server)).toEqual([`ip:${clientKey("127.0.0.1")}`]);
  });

  it("behind a trusted proxy, takes the address the proxy appended, not one the client put first", async () => {
    const { base, server } = await start(":memory:", "Proxied", true);
    await call(`${base}/room`, {
      method: "POST",
      headers: { Origin: ORIGIN, "X-Forwarded-For": "6.6.6.6, 9.9.9.9" },
      body: "{}",
    });
    expect(limiterNames(server)).toEqual(["ip:9.9.9.9"]);
  });

  it("counts a connection once, however its proxy writes the address", async () => {
    const { base, server } = await start(":memory:", "Proxied", true);
    for (const from of ["[2001:db8:1:2::1]:50001", "2001:db8:1:2:ffff::9", "9.9.9.9:443", "::ffff:9.9.9.9"]) {
      await call(`${base}/room`, {
        method: "POST",
        headers: { Origin: ORIGIN, "X-Forwarded-For": from },
        body: "{}",
      });
    }
    expect(limiterNames(server)).toEqual([`ip:${clientKey("2001:db8:1:2::1")}`, "ip:9.9.9.9"]);
  });

  it("answers 413 to a body over the limit", async () => {
    const { base } = await start();
    const res = await call(`${base}/room`, {
      method: "POST",
      headers: { Origin: ORIGIN },
      body: "x".repeat(64 * 1024),
    });
    expect(res.status).toBe(413);
  });

  it("tells the room when a participant's socket closes", async () => {
    const { base, ws } = await start();
    const room = await createRoom(base);
    const host = await connect(`${ws}/room/${room.roomId}/ws`);
    host.send({ kind: "hello", token: room.hostToken, name: "Host", build: BUILD, caps: ["watch", "chat", "seats"] });
    await host.next("welcome");
    const guest = await connect(`${ws}/room/${room.roomId}/ws`);
    guest.send({ kind: "hello", name: "Ann", build: BUILD, caps: ["watch", "chat", "seats"] });
    await guest.next("welcome");
    await guest.close();
    const names = (m: { [key: string]: unknown }) => (m.participants as { name?: string }[]).map((p) => p.name);
    for (let mark = 0; ;) {
      const roster = await host.next("roster", mark);
      mark = host.messages.indexOf(roster) + 1;
      if (!names(roster).includes("Ann")) {
        expect(names(roster)).toEqual(["Host"]);
        break;
      }
    }
    await host.close();
  });

  it("cuts off a socket that floods its room faster than the room keeps up, and the room goes on", async () => {
    const { server, base, ws } = await start(":memory:", "Test server", false, { messagesPerSocket: 8 });
    const room = await createRoom(base);
    const host = await connect(`${ws}/room/${room.roomId}/ws`);
    host.send({ kind: "hello", token: room.hostToken, name: "Host", build: BUILD, caps: ["watch", "chat", "seats"] });
    await host.next("welcome");
    const flood = await connect(`${ws}/room/${room.roomId}/ws`);
    // Hold the room busy, as a slow handler would, while the flood arrives.
    let release = () => {};
    const rooms = server.env.GAME_ROOM as unknown as {
      post(name: string, where: string, event: () => Promise<void>): void;
    };
    rooms.post(room.roomId, "test", () => new Promise<void>((done) => (release = done)));
    const closed = new Promise<number>((done) => flood.ws.once("close", (code) => done(code)));
    for (let i = 0; i < 50; i++) flood.ws.send(JSON.stringify({ v: 1, ch: "room", kind: "ping" }));
    expect(await closed, "the flooding socket is dropped").toBe(1006);
    release();
    // The room still answers its other participants.
    const mark = host.messages.length;
    host.ws.send(JSON.stringify({ v: 1, ch: "chat", kind: "say", text: "still here" }));
    await host.next("said", mark);
    await host.close();
  });

  it("cuts off a peer whose unread messages pile up past the send limit, and sends to one that keeps up", () => {
    const peer = slowPeer();
    const budget = new SendBudget(100, 1000, () => [peer]);
    expect(budget.send(peer, "hello")).toBe(true);
    peer.bufferedAmount = 98;
    expect(budget.send(peer, "abc"), "98 waiting + 3 is over 100").toBe(false);
    expect(peer.cut).toBe(true);
    expect(budget.send(peer, "late"), "nothing more goes to a cut-off peer").toBe(false);
    expect(peer.sent).toEqual(["hello"]);
  });

  it("keeps everything waiting to go out under the total budget, cutting off the peers furthest behind first", () => {
    // Ten watchers that never read: each send stays waiting. Per socket 60 bytes, all together 200.
    const peers = Array.from({ length: 10 }, () => slowPeer());
    const budget = new SendBudget(60, 200, () => peers);
    const message = "x".repeat(10);
    for (let round = 0; round < 6; round++) {
      for (const peer of peers) budget.send(peer, message);
      const waiting = peers.filter((p) => !p.cut).reduce((sum, p) => sum + p.bufferedAmount, 0);
      expect(waiting, `round ${round}`).toBeLessThanOrEqual(200);
    }
    expect(peers.some((p) => p.cut)).toBe(true);
    // A peer that reads keeps getting everything while the slow ones are cut off around it.
    const reader = slowPeer(true);
    peers.push(reader);
    for (let i = 0; i < 20; i++) expect(budget.send(reader, message)).toBe(true);
    expect(reader.cut).toBe(false);
  });

  it("survives a client that resets the connection in the middle of an upgrade", async () => {
    const { base, server } = await start();
    const room = await createRoom(base);
    const port = new URL(base).port;
    await new Promise<void>((done) => {
      const raw = tcpConnect(Number(port), "127.0.0.1", () => {
        raw.write(
          `GET /room/${room.roomId}/ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
            "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n",
        );
        raw.resetAndDestroy();
        done();
      });
    });
    await new Promise((done) => setTimeout(done, 50));
    expect((await fetch(`${base}/health`)).status).toBe(200);
    expect(server.health().sockets).toBe(0);
  });

  it("keeps the live list working after a client resets while its upgrade waits its turn", async () => {
    const { base, server } = await start();
    const directory = server.env.ROOM_DIRECTORY as unknown as {
      run(name: string, where: string, event: () => Promise<void>): Promise<void>;
    };
    let release!: () => void;
    const slow = directory.run("live", "slow", () => new Promise<void>((done) => (release = done)));
    const port = Number(new URL(base).port);
    await new Promise<void>((done) => {
      const raw = tcpConnect(port, "127.0.0.1", () => {
        raw.write(
          "GET /rooms/live/ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
            "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n",
        );
        setTimeout(() => {
          raw.resetAndDestroy();
          setTimeout(done, 50);
        }, 50);
      });
    });
    release();
    await slow;
    const live = await connect(`${base.replace("http", "ws")}/rooms/live/ws`);
    expect(await live.next("rooms")).toMatchObject({ rooms: [] });
    await live.close();
  });

  it("holds one client to its few live-list sockets even when they all arrive at once", async () => {
    const { ws } = await start();
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => connect(`${ws}/rooms/live/ws`)));
    const opened = results.filter((r) => r.status === "fulfilled");
    expect(opened).toHaveLength(4);
    expect(results.filter((r) => r.status === "rejected").map((r) => String(r.reason))).toEqual(
      Array(4).fill("Error: HTTP 429"),
    );
    for (const r of opened) await (r as PromiseFulfilledResult<Client>).value.close();
  });

  it("does not make a room instance for an id nobody created", async () => {
    const { ws, server } = await start();
    await expect(connect(`${ws}/room/BBBBBBBBBBBB/ws`)).rejects.toThrow("HTTP 404");
    expect((server.env.GAME_ROOM as unknown as { liveCount: number }).liveCount).toBe(0);
  });
});

/** A socket whose sends wait to go out (`reads`: they go out at once). */
function slowPeer(reads = false) {
  const peer = {
    readyState: 1,
    bufferedAmount: 0,
    cut: false,
    sent: [] as string[],
    send(message: string | ArrayBuffer | Uint8Array) {
      peer.sent.push(String(message));
      if (!reads) peer.bufferedAmount += typeof message === "string" ? message.length : message.byteLength;
    },
    terminate() {
      peer.cut = true;
      peer.readyState = 3;
    },
  };
  return peer;
}

describe("the server's password", () => {
  const signIn = (base: string, password: unknown) =>
    fetch(`${base}/access`, { method: "POST", headers: { Origin: ORIGIN }, body: JSON.stringify({ password }) });
  /** The close code of a socket that offers `protocols`. */
  const closedWith = (url: string, protocols: string[]): Promise<number> =>
    new Promise((resolve, reject) => {
      const socket = new WebSocket(url, protocols, { headers: { Origin: ORIGIN } });
      socket.once("close", (code) => resolve(code));
      socket.once("error", reject);
    });

  it("refuses every call without it, says why to the game's page, and makes no room", async () => {
    const { base, server } = await start();
    const room = await createRoom(base);
    const tries: [string, string][] = [
      ["POST", "/room"],
      ["GET", `/room/code/${room.code}`],
      ["GET", "/rooms/live"],
      ["GET", "/access"],
      ["GET", "/anything"],
    ];
    for (const [method, path] of tries) {
      for (const headers of [{ Origin: ORIGIN }, { Origin: ORIGIN, Authorization: `Bearer ${"A".repeat(43)}` }]) {
        const res = await fetch(`${base}${path}`, { method, headers });
        expect([path, res.status]).toEqual([path, 401]);
        expect(await res.json()).toEqual({ reason: "password" });
        expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
      }
    }
    expect(server.health()).toMatchObject({ rooms: 1, password: true });
  });

  it("answers a browser's preflight for the password and for the calls that carry the token", async () => {
    const { base } = await start();
    for (const path of ["/access", "/room", "/rooms/live"]) {
      const asked = { "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type" };
      const res = await fetch(`${base}${path}`, { method: "OPTIONS", headers: { Origin: ORIGIN, ...asked } });
      expect([path, res.status]).toEqual([path, 204]);
      expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
      expect(res.headers.get("access-control-allow-headers")).toMatch(/Content-Type.*Authorization/);
    }
    const other = await fetch(`${base}/access`, {
      method: "OPTIONS",
      headers: { Origin: "https://elsewhere.example" },
    });
    expect(other.status).toBe(403);
    expect(other.headers.has("access-control-allow-origin")).toBe(false);
  });

  it("closes a room's or the list's socket that brings no good token, before it counts as one", async () => {
    const { base, ws, server } = await start();
    const room = await createRoom(base);
    for (const path of [`/room/${room.roomId}/ws`, "/rooms/live/ws", "/room/unknown/ws"]) {
      for (const protocols of [[], ["mc-room"], accessSubprotocols("B".repeat(43))]) {
        expect(await closedWith(`${ws}${path}`, protocols)).toBe(ROOM_ACCESS_CLOSE_CODE);
      }
    }
    expect(server.health().sockets).toBe(0);
  });

  it("cuts off a socket it turned away that starts a big message, or never closes its side", async () => {
    const { server, base } = await start();
    const port = Number(new URL(base).port);
    const cutOff = (bytes: Buffer): Promise<void> =>
      new Promise((resolve, reject) => {
        const socket = tcpConnect(port, "127.0.0.1", () => {
          socket.write(
            "GET /rooms/live/ws HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n" +
              "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n",
          );
          socket.write(bytes);
        });
        socket.resume();
        socket.on("error", reject);
        socket.on("close", () => resolve());
      });
    // A masked text frame that says 1 MiB follows; only its header is ever sent.
    const header = Buffer.from([0x81, 0xff, 0, 0, 0, 0, 0, 0x10, 0, 0, 1, 2, 3, 4]);
    const began = Date.now();
    await cutOff(header);
    expect(Date.now() - began, "at once").toBeLessThan(1_500);
    await cutOff(Buffer.alloc(0));
    expect(server.health().sockets).toBe(0);
  });

  it("gives a token for the password, which a browser may send, and never echoes it on a socket", async () => {
    const { base, ws } = await start();
    const res = await signIn(base, " open sesame ");
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(ORIGIN);
    expect(await res.json()).toEqual({ token: TOKEN });
    const preflight = await fetch(`${base}/room`, {
      method: "OPTIONS",
      headers: { Origin: ORIGIN, "Access-Control-Request-Headers": "authorization" },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-headers")).toContain("Authorization");
    const live = await connect(`${ws}/rooms/live/ws`);
    expect(live.ws.protocol).toBe("mc-room");
    await live.close();
  });

  it("takes no tries from a page of another site, so it can't use up its visitor's", async () => {
    const { base } = await start();
    for (let i = 0; i < 11; i += 1) {
      const headers = { Origin: "https://elsewhere.example", "Content-Type": "text/plain" };
      const res = await fetch(`${base}/access`, { method: "POST", headers, body: '{"password":"a guess"}' });
      expect(res.status).toBe(403);
    }
    expect((await signIn(base, "a guess")).status).toBe(401);
  });

  it("takes a new name at once, and a new password by asking everyone who is in for it", async () => {
    const { server, base, ws } = await start();
    const room = await createRoom(base);
    const inRoom = await connect(`${ws}/room/${room.roomId}/ws`);
    const inList = await connect(`${ws}/rooms/live/ws`);
    server.configure({ name: "Attic", access: ACCESS });
    expect(server.health()).toMatchObject({ name: "Attic", sockets: 2 });

    const codes = [inRoom, inList].map((client) => new Promise((done) => client.ws.once("close", done)));
    server.configure({ name: "Attic", access: { password: "saturday night", key: "another key" } });
    expect(await Promise.all(codes)).toEqual([ROOM_ACCESS_CLOSE_CODE, ROOM_ACCESS_CLOSE_CODE]);
    expect((await call(`${base}/rooms/live`)).status, "the old token").toBe(401);
    const { token } = (await (await signIn(base, "saturday night")).json()) as { token: string };
    const back = new WebSocket(`${ws}/room/${room.roomId}/ws`, accessSubprotocols(token), {
      headers: { Origin: ORIGIN },
    });
    await new Promise((opened, failed) => back.once("open", opened).once("error", failed));
    expect(server.health(), "the room waited for them").toMatchObject({ rooms: 1, sockets: 1 });
  });

  it("lets in nobody whose upgrade or message was still waiting when the password changed", async () => {
    const { server, base, ws } = await start();
    const room = await createRoom(base);
    const inRoom = await connect(`${ws}/room/${room.roomId}/ws`);
    const rooms = server.env.GAME_ROOM as unknown as ObjectNamespace<HostedObject>;
    const { object } = rooms.instance(room.roomId);
    const handled = vi.spyOn(object, "webSocketMessage");
    // The room is busy, so a message and a second player's socket wait their turn.
    let release = () => {};
    void rooms.post(room.roomId, "test", () => new Promise<void>((done) => (release = done)));
    inRoom.send({ kind: "hello", token: room.hostToken, name: "Host", build: BUILD, caps: ["chat"] });
    const late = closedWith(`${ws}/room/${room.roomId}/ws`, [...PROTOCOLS]);
    await vi.waitFor(() => expect(rooms.instance(room.roomId).pending).toBe(3));
    server.configure({ name: "Attic", access: { password: "saturday night", key: "another key" } });
    release();
    expect(await late).toBe(ROOM_ACCESS_CLOSE_CODE);
    expect(handled).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(server.health().sockets).toBe(0));
  });

  it("makes an address wait after ten wrong passwords, and does not count right ones", async () => {
    const { base } = await start();
    for (const body of [undefined, 5, "x".repeat(300)]) expect((await signIn(base, body)).status).toBe(400);
    for (let i = 0; i < 12; i++) expect((await signIn(base, "open sesame")).status).toBe(200);
    for (let i = 0; i < 10; i++) expect((await signIn(base, "guess")).status).toBe(401);
    const blocked = await signIn(base, "open sesame");
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    // Players already in keep playing.
    expect((await call(`${base}/rooms/live`)).status).toBe(200);
  });
});
