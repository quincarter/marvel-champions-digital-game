import { createServer, type Server } from "node:http";
import { WebSocket } from "ws";
import { ROOM_ACCESS_CLOSE_CODE, ROOM_BLOCKED_CLOSE_CODE } from "@mc/sync-worker/room-access-protocol";
import type { RoomCreated } from "@mc/sync-worker/room-protocol";
import { networkDeps, PROBE_OPEN_MS, PROBE_PATH, PROBE_QUERY, testAddress } from "./address-test.js";
import { createRoomServer, type RoomServer } from "./server.js";
import { ACCESS, ENTERED, PROTOCOLS } from "./test-access.js";

const ORIGIN = "https://marvel.champions-digital-game.com";
const BUILD = { appVersion: "1.6.0", contentVersion: "c1" };

const servers: RoomServer[] = [];
const others: Server[] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await server.close();
  for (const server of others.splice(0))
    await new Promise((done) => server.closeAllConnections() ?? server.close(done));
});

async function start(options: Partial<Parameters<typeof createRoomServer>[0]> = {}) {
  const server = createRoomServer({ access: ACCESS, database: ":memory:", log: () => {}, ...options });
  servers.push(server);
  const port = await server.listen(0, "127.0.0.1");
  return { server, port, base: `http://127.0.0.1:${port}`, ws: `ws://127.0.0.1:${port}` };
}

type Message = Record<string, unknown>;

/** A socket that keeps what it was sent. */
function open(url: string, protocols: string[] = [...PROTOCOLS], headers: Record<string, string> = {}) {
  const ws = new WebSocket(url, protocols, { headers: { Origin: ORIGIN, ...headers } });
  const messages: Message[] = [];
  ws.on("message", (data) => {
    const text = data.toString();
    if (text.startsWith("{")) messages.push(JSON.parse(text) as Message);
  });
  ws.on("error", () => {});
  const ready = new Promise<void>((resolve) => ws.once("open", () => resolve()));
  const rooms = () =>
    messages.filter((m) => m.type === "rooms").map((m) => (m.rooms as { code: string }[]).map((r) => r.code));
  return { ws, messages, ready, rooms };
}

const listed = async (base: string) =>
  (
    (await (await fetch(`${base}/rooms/live`, { headers: { ...ENTERED, Origin: ORIGIN } })).json()) as {
      rooms: { code: string }[];
    }
  ).rooms.map((r) => r.code);

/** A host who put the room in Live now. Resolves with what its joiners are told, as a function. */
async function listedRoom(base: string, ws: string) {
  const made = await fetch(`${base}/room`, {
    method: "POST",
    headers: { ...ENTERED, Origin: ORIGIN },
    body: '{"lobby":true}',
  });
  const room = (await made.json()) as RoomCreated;
  const host = open(`${ws}/room/${room.roomId}/ws`);
  await host.ready;
  const say = (message: object) => host.ws.send(JSON.stringify({ v: 1, ch: "room", ...message }));
  say({ kind: "hello", token: room.hostToken, name: "Ana", build: BUILD, caps: ["watch", "chat", "seats"] });
  await vi.waitFor(() => expect(host.messages.some((m) => m.kind === "welcome")).toBe(true));
  say({ kind: "lobby-set", settings: { listed: true }, seats: [{ id: "s1", label: "Hero 1" }] });
  /** The capabilities a new joiner's welcome carries. */
  const capsOfAJoiner = async (): Promise<string[]> => {
    const guest = open(`${ws}/room/${room.roomId}/ws`);
    await guest.ready;
    guest.ws.send(
      JSON.stringify({ v: 1, ch: "room", kind: "hello", name: "Ben", build: BUILD, caps: ["watch", "chat", "seats"] }),
    );
    await vi.waitFor(() => expect(guest.messages.some((m) => m.kind === "welcome")).toBe(true));
    guest.ws.close();
    return guest.messages.find((m) => m.kind === "welcome")!.caps as string[];
  };
  return { room, host, capsOfAJoiner };
}

describe("Quick match on a self-hosted server (#1599)", () => {
  const match = async (base: string) =>
    (
      (await (
        await fetch(`${base}/rooms/live/match?appVersion=${BUILD.appVersion}&contentVersion=${BUILD.contentVersion}`, {
          headers: { ...ENTERED, Origin: ORIGIN },
        })
      ).json()) as { rooms: { code: string }[] }
    ).rooms.map((r) => r.code);

  it("matches over its own directory, asks for the password like every call, and is empty while Live now is off", async () => {
    const { server, base, ws } = await start();
    const refused = await fetch(`${base}/rooms/live/match?appVersion=1&contentVersion=c1`, {
      headers: { Origin: ORIGIN },
    });
    expect(refused.status).toBe(401);
    const { room, host } = await listedRoom(base, ws);
    await vi.waitFor(async () => expect(await match(base)).toEqual([room.code]));
    const bad = await fetch(`${base}/rooms/live/match?appVersion=1`, { headers: { ...ENTERED, Origin: ORIGIN } });
    expect(bad.status).toBe(400);
    server.configure({ access: ACCESS, liveList: false });
    expect(await match(base)).toEqual([]);
    server.configure({ access: ACCESS, liveList: true });
    expect(await match(base)).toEqual([room.code]);
    host.ws.close();
  });
});

describe("Live now turned off and on while the server runs (#1454)", () => {
  it("empties the list for everyone, keeps its sockets open, and brings it back", async () => {
    const { server, base, ws } = await start();
    const early = open(`${ws}/rooms/live/ws`);
    await early.ready;
    await vi.waitFor(() => expect(early.rooms()).toEqual([[]]));
    const { room, host, capsOfAJoiner } = await listedRoom(base, ws);
    await vi.waitFor(() => expect(early.rooms().at(-1)).toEqual([room.code]));
    expect(await listed(base)).toEqual([room.code]);
    expect(await capsOfAJoiner()).not.toContain("no-live-list");

    server.configure({ access: ACCESS, liveList: false });
    await vi.waitFor(() => expect(early.rooms().at(-1)).toEqual([]));
    expect(early.ws.readyState, "the socket stays open").toBe(WebSocket.OPEN);
    expect(await listed(base)).toEqual([]);
    // A socket that comes now is told the list is empty, and stays.
    const late = open(`${ws}/rooms/live/ws`);
    await late.ready;
    await vi.waitFor(() => expect(late.rooms()).toEqual([[]]));
    // A room that is already open tells the next to join.
    expect(await capsOfAJoiner()).toContain("no-live-list");
    // What a room does meanwhile reaches nobody.
    const seen = early.messages.length;
    host.ws.send(
      JSON.stringify({
        v: 1,
        ch: "room",
        kind: "lobby-set",
        settings: { listed: true },
        seats: [
          { id: "s1", label: "One" },
          { id: "s2", label: "Two" },
        ],
      }),
    );
    await new Promise((done) => setTimeout(done, 100));
    expect(early.messages.slice(seen).filter((m) => (m.rooms as unknown[] | undefined)?.length)).toEqual([]);

    server.configure({ access: ACCESS, liveList: true });
    await vi.waitFor(() => expect(early.rooms().at(-1)).toEqual([room.code]));
    await vi.waitFor(() => expect(late.rooms().at(-1)).toEqual([room.code]));
    expect(await listed(base)).toEqual([room.code]);
    expect(await capsOfAJoiner()).not.toContain("no-live-list");
    for (const socket of [early, late, host]) socket.ws.close();
  });

  it("starts with the list off when told to, and never turns off a LAN game's, which has no password", async () => {
    const off = await start({ liveList: false });
    expect(await listed(off.base)).toEqual([]);
    const socket = open(`${off.ws}/rooms/live/ws`);
    await socket.ready;
    await vi.waitFor(() => expect(socket.rooms()).toEqual([[]]));
    expect(await listedRoom(off.base, off.ws).then((r) => r.capsOfAJoiner())).toContain("no-live-list");
    socket.ws.close();

    const lan = createRoomServer({ access: null, liveList: false, database: ":memory:", log: () => {} });
    servers.push(lan);
    const port = await lan.listen(0, "127.0.0.1");
    const watcher = open(`ws://127.0.0.1:${port}/rooms/live/ws`, []);
    await watcher.ready;
    const made = await fetch(`http://127.0.0.1:${port}/room`, {
      method: "POST",
      headers: { Origin: ORIGIN },
      body: '{"lobby":true}',
    });
    const room = (await made.json()) as RoomCreated;
    const host = open(`ws://127.0.0.1:${port}/room/${room.roomId}/ws`, []);
    await host.ready;
    host.ws.send(
      JSON.stringify({
        v: 1,
        ch: "room",
        kind: "hello",
        token: room.hostToken,
        name: "Ana",
        build: BUILD,
        caps: ["watch", "chat", "seats"],
      }),
    );
    await vi.waitFor(() => expect(watcher.rooms().at(-1)).toEqual([room.code]));
    expect(host.messages.find((m) => m.kind === "welcome")?.caps).not.toContain("no-live-list");
    watcher.ws.close();
    host.ws.close();
  });
});

describe("Behind a proxy turned on and off while the server runs (#1454)", () => {
  const limiters = (server: RoomServer) => [
    ...(server.env.RATE_LIMITER as unknown as { instances: Map<string, unknown> }).instances.keys(),
  ];
  const create = (base: string) =>
    fetch(`${base}/room`, {
      method: "POST",
      headers: { ...ENTERED, Origin: ORIGIN, "X-Forwarded-For": "9.9.9.9" },
      body: "{}",
    });

  it("counts a caller by the address its proxy added from the moment it is turned on, and by its own again when off", async () => {
    const { server, base } = await start();
    await create(base);
    expect(limiters(server)).toEqual(["ip:127.0.0.1"]);
    server.configure({ access: ACCESS, trustProxy: true });
    await create(base);
    expect(limiters(server)).toEqual(["ip:127.0.0.1", "ip:9.9.9.9"]);
    server.configure({ access: ACCESS, trustProxy: false });
    await create(base);
    expect(limiters(server)).toEqual(["ip:127.0.0.1", "ip:9.9.9.9"]);
    // A change that does not name it leaves it as it is.
    server.configure({ access: ACCESS, trustProxy: true });
    server.configure({ access: ACCESS });
    await fetch(`${base}/room`, {
      method: "POST",
      headers: { ...ENTERED, Origin: ORIGIN, "X-Forwarded-For": "8.8.8.8" },
      body: "{}",
    });
    expect(limiters(server)).toContain("ip:8.8.8.8");
  });

  it("counts for people who were already connected: a block reaches the one it is for, and nobody else", async () => {
    const { server, base, ws } = await start();
    const made = await fetch(`${base}/room`, {
      method: "POST",
      headers: { ...ENTERED, Origin: ORIGIN },
      body: '{"lobby":true}',
    });
    const room = (await made.json()) as RoomCreated;
    const join = async (name: string, from: string, token?: string) => {
      const socket = open(`${ws}/room/${room.roomId}/ws`, undefined, { "X-Forwarded-For": from });
      await socket.ready;
      const hello = {
        kind: "hello",
        name,
        build: BUILD,
        caps: ["watch", "chat", "seats"],
        ...(token ? { token } : {}),
      };
      socket.ws.send(JSON.stringify({ v: 1, ch: "room", ...hello }));
      await vi.waitFor(() => expect(socket.messages.some((m) => m.kind === "welcome")).toBe(true));
      const closed = new Promise<number>((resolve) => socket.ws.once("close", resolve));
      return { ...socket, closed };
    };
    const host = await join("Ana", "1.1.1.1", room.hostToken);
    const good = await join("Ben", "2.2.2.2");
    const troll = await join("Troll", "3.3.3.3");
    const people = async () => (await server.admin.rooms())[0]!.people;
    const addresses = async () => (await people()).map(({ name, address }) => `${name} ${address}`).sort();
    await vi.waitFor(async () =>
      expect(await addresses()).toEqual(["Ana 127.0.0.1", "Ben 127.0.0.1", "Troll 127.0.0.1"]),
    );

    server.configure({ access: ACCESS, trustProxy: true });
    await vi.waitFor(async () => expect(await addresses()).toEqual(["Ana 1.1.1.1", "Ben 2.2.2.2", "Troll 3.3.3.3"]));
    const { id } = (await people()).find(({ name }) => name === "Troll")!;
    await server.admin.removePerson(room.roomId, id, { scope: "server", by: "quin" });
    await troll.closed;
    server.configure({ access: ACCESS });
    expect([host.ws.readyState, good.ws.readyState]).toEqual([WebSocket.OPEN, WebSocket.OPEN]);
    const back = open(`${ws}/room/${room.roomId}/ws`, undefined, { "X-Forwarded-For": "3.3.3.3" });
    expect(await new Promise((resolve) => back.ws.once("close", resolve))).toBe(ROOM_BLOCKED_CLOSE_CODE);
    for (const socket of [host, good]) socket.ws.close();
  });
});

describe("the address test's WebSocket (#1454)", () => {
  /** How a socket ends: the code the server closed it with (a socket turned away is accepted to be told why), or the status that refused it. */
  const outcome = (url: string, headers: Record<string, string> = {}): Promise<string | number> =>
    new Promise((resolve) => {
      const socket = new WebSocket(url, { headers });
      socket.once("close", (code) => resolve(code));
      socket.once("unexpected-response", (_request, response) => resolve(`HTTP ${response.statusCode}`));
      socket.on("error", () => {});
    });

  it("lets in, without a password, only the one connection that brings an outstanding value, and says how it came", async () => {
    const { server, ws } = await start();
    const probe = server.probe();
    expect(probe.value).toMatch(/^[0-9a-f]{32}$/);
    expect(server.probe().value, "never the same twice").not.toBe(probe.value);
    expect(probe.arrival()).toBeNull();
    const url = `${ws}${PROBE_PATH}?${PROBE_QUERY}=${probe.value}`;
    const first = new WebSocket(url, { headers: { "X-Forwarded-For": "203.0.113.9, 198.51.100.4" } });
    await new Promise((resolve) => first.once("open", resolve));
    expect(probe.arrival(), "the last entry is the proxy's own").toEqual({ forwarded: true });
    // The same value a second time is no better than a guess.
    const guess = await outcome(`${ws}/nothing-here`);
    expect(guess).toBe(ROOM_ACCESS_CLOSE_CODE);
    expect(await outcome(url)).toBe(guess);
    first.terminate();
  });

  it("answers an unknown, missing, closed or other value as it answers any unknown path", async () => {
    const { server, ws } = await start();
    const unknown = await outcome(`${ws}/nothing-here`);
    const probe = server.probe();
    probe.close();
    for (const query of [
      `?${PROBE_QUERY}=${"0".repeat(32)}`,
      "",
      `?${PROBE_QUERY}=`,
      `?${PROBE_QUERY}=${probe.value}`,
      "?other=1",
    ]) {
      expect(await outcome(`${ws}${PROBE_PATH}${query}`), query).toBe(unknown);
    }
    const live = server.probe();
    // A page of another site gets no further than any other route does.
    expect(await outcome(`${ws}${PROBE_PATH}?${PROBE_QUERY}=${live.value}`, { Origin: "https://evil.example" })).toBe(
      "HTTP 403",
    );
    expect(live.arrival()).toBeNull();
    // A request that is not an upgrade is a plain call without a password.
    expect(
      (
        await fetch(
          `http://127.0.0.1:${(server.http.address() as { port: number }).port}${PROBE_PATH}?${PROBE_QUERY}=${live.value}`,
        )
      ).status,
    ).toBe(401);
  });

  it("reads no forwarded address from a header that is missing or not one, and is cut off after a few seconds", async () => {
    const { server, ws } = await start();
    for (const [header, forwarded] of [
      [undefined, false],
      ["not an address", false],
      ["198.51.100.4", true],
      ["2001:db8::1", true],
    ] as const) {
      const probe = server.probe();
      const socket = new WebSocket(`${ws}${PROBE_PATH}?${PROBE_QUERY}=${probe.value}`, {
        headers: header ? { "X-Forwarded-For": header } : {},
      });
      await new Promise((resolve) => socket.once("open", resolve));
      expect(probe.arrival(), String(header)).toEqual({ forwarded });
      if (header !== "2001:db8::1") socket.terminate();
      else {
        const began = Date.now();
        await new Promise((resolve) => socket.once("close", resolve));
        expect(Date.now() - began).toBeGreaterThanOrEqual(PROBE_OPEN_MS - 200);
        expect(Date.now() - began).toBeLessThan(PROBE_OPEN_MS + 2_000);
      }
    }
  }, 15_000);

  it("is the same test the panel runs: a server on its own address passes, and its proxy setting is checked", async () => {
    const { server, base, port } = await start();
    const test = await testAddress({ address: base, reach: "home", proxy: false, port, probe: server.probe });
    expect(test.checks).toEqual([
      { key: "server", result: "ok" },
      { key: "live", result: "ok" },
      { key: "proxy", result: "ok" },
    ]);
    const proxied = await testAddress({ address: base, reach: "home", proxy: true, port, probe: server.probe });
    expect(proxied.checks.at(-1)).toEqual({ key: "proxy", result: "check", turn: "off" });
  }, 15_000);

  it("finds that the address leads to another room server, rather than blaming live connections", async () => {
    const here = await start();
    const old = await start();
    const test = await testAddress({
      address: old.base,
      reach: "home",
      proxy: false,
      port: here.port,
      probe: here.server.probe,
    });
    expect(test.checks).toEqual([
      { key: "server", result: "failed", other: true },
      { key: "live", result: "skipped" },
      { key: "proxy", result: "skipped" },
    ]);
  }, 15_000);
});

describe("what the address test does with the network (#1454)", () => {
  async function other(handler: Parameters<typeof createServer>[1]): Promise<{ port: number }> {
    const server = createServer(handler);
    others.push(server);
    const port = await new Promise<number>((resolve) =>
      server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port)),
    );
    return { port };
  }

  it("follows no redirect and reads only the start of a long reply", async () => {
    const hits: string[] = [];
    const { port } = await other((req, res) => {
      hits.push(req.url ?? "");
      if (req.url === "/health") {
        res.writeHead(302, { Location: "/elsewhere" });
        res.end();
        return;
      }
      res.end("x".repeat(1_000_000));
    });
    const url = (path: string) => new URL(`http://127.0.0.1:${port}${path}`);
    expect(await networkDeps.get(url("/health"), 2_000, 4_096)).toEqual({ status: 302, body: "" });
    expect(hits).toEqual(["/health"]);
    const long = await networkDeps.get(url("/long"), 2_000, 4_096);
    expect(long.body, "what was past the limit is not looked at").toBe("");
  });

  it("gives up on a server that never answers, and on one that is not there", async () => {
    const { port } = await other(() => {});
    const began = Date.now();
    await expect(networkDeps.get(new URL(`http://127.0.0.1:${port}/health`), 300, 4_096)).rejects.toThrow();
    expect(Date.now() - began).toBeLessThan(2_000);
    const socket = await networkDeps.socket(new URL(`ws://127.0.0.1:${port}${PROBE_PATH}`), 300, 100);
    expect(socket).toEqual({ opened: false, stayed: false });
    const free = await other(() => {});
    await new Promise((done) => others.pop()!.close(done));
    await expect(networkDeps.get(new URL(`http://127.0.0.1:${free.port}/health`), 1_000, 4_096)).rejects.toThrow();
  });

  it("gives up in time on a WebSocket answer that comes a few bytes at a time", async () => {
    const server = createServer();
    others.push(server);
    server.on("upgrade", (_req, socket) => {
      socket.on("error", () => {});
      socket.write("HTTP/1.1 101 Switching Protocols\r\n");
      let line = 0;
      const drip = setInterval(() => socket.write(`X-Slow-${line++}: 1\r\n`), 50);
      socket.once("close", () => clearInterval(drip));
    });
    const port = await new Promise<number>((resolve) =>
      server.listen(0, "127.0.0.1", () => resolve((server.address() as { port: number }).port)),
    );
    const began = Date.now();
    expect(await networkDeps.socket(new URL(`ws://127.0.0.1:${port}${PROBE_PATH}`), 300, 100)).toEqual({
      opened: false,
      stayed: false,
    });
    expect(Date.now() - began).toBeLessThan(2_000);
  });

  it("never connects to a link-local address, such as a cloud host's metadata service", async () => {
    for (const host of ["169.254.169.254", "[fe80::1]", "[::ffff:169.254.169.254]"]) {
      await expect(networkDeps.get(new URL(`http://${host}/health`), 1_000, 4_096), host).rejects.toThrow(
        "not allowed",
      );
      await expect(networkDeps.certificate(host.replace(/^\[|\]$/g, ""), 443, 1_000), host).rejects.toThrow(
        "not allowed",
      );
      await expect(networkDeps.socket(new URL(`ws://${host}/`), 1_000, 100), host).rejects.toThrow("not allowed");
    }
  });
});
