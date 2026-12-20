import { describe, expect, it } from "vitest";
import { RoomDirectory } from "./durable-objects.js";
import type { WebSocketLike } from "./env.js";
import { handleRequest, type HandlerDeps } from "./handler.js";
import { cleanLiveInput, LiveRoomSockets, RoomDirectoryLogic, type LiveRoomInput } from "./room-directory.js";
import { LIVE_SOCKET_MAX, LIVE_SOCKETS_PER_CLIENT, parseLiveRoomsMessage } from "./room-directory-protocol.js";
import { LIVE_DIRECTORY_MAX, LIVE_ENTRY_TTL_MS, LIVE_LIST_MAX } from "./room-protocol.js";
import { makeEnv, MemoryStorage } from "./test-support.js";

const input = (code: string, over: Partial<LiveRoomInput> = {}): LiveRoomInput => ({
  code,
  host: "Hosty",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  ...over,
});
const codeOf = (i: number) => String(100000 + i);

describe("RoomDirectoryLogic", () => {
  it("an upsert is one row and sets the alarm once; a second upsert adds only the row", async () => {
    const storage = new MemoryStorage();
    const dir = new RoomDirectoryLogic(storage);
    await dir.upsert(input("AAAAAA"), 1_000);
    expect(storage.rowsWritten).toBe(1);
    expect(storage.alarmsSet).toBe(1);
    expect(storage.alarm).toBe(1_000 + LIVE_ENTRY_TTL_MS);
    await dir.upsert(input("AAAAAA", { seatsTaken: 2 }), 2_000);
    expect(storage.rowsWritten).toBe(2);
    expect(storage.alarmsSet).toBe(1);
    expect(await dir.list(2_000)).toEqual([{ ...input("AAAAAA", { seatsTaken: 2 }), updatedAt: 2_000 }]);
  });

  it("lists newest first, at most LIVE_LIST_MAX, and caps what it holds", async () => {
    const storage = new MemoryStorage();
    const dir = new RoomDirectoryLogic(storage);
    for (let i = 0; i < LIVE_DIRECTORY_MAX + 5; i++) await dir.upsert(input(codeOf(i)), 1_000 + i);
    const list = await dir.list(5_000);
    expect(list).toHaveLength(LIVE_LIST_MAX);
    expect(list[0]!.code).toBe(codeOf(LIVE_DIRECTORY_MAX + 4));
    expect(list.map((e) => e.updatedAt)).toEqual([...list.map((e) => e.updatedAt)].sort((a, b) => b - a));
    expect(Object.keys(storage.map.get("entries") as object)).toHaveLength(LIVE_DIRECTORY_MAX);
  });

  it("hides an entry older than the TTL on read, without writing", async () => {
    const storage = new MemoryStorage();
    const dir = new RoomDirectoryLogic(storage);
    await dir.upsert(input("AAAAAA"), 1_000);
    const rows = storage.rowsWritten;
    expect(await dir.list(1_000 + LIVE_ENTRY_TTL_MS - 1)).toHaveLength(1);
    expect(await dir.list(1_000 + LIVE_ENTRY_TTL_MS)).toEqual([]);
    expect(storage.rowsWritten).toBe(rows);
  });

  it("remove deletes one entry (one row) and writes nothing for an unknown code", async () => {
    const storage = new MemoryStorage();
    const dir = new RoomDirectoryLogic(storage);
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("BBBBBB"), 1_100);
    const rows = storage.rowsWritten;
    await dir.remove("NOPE00");
    expect(storage.rowsWritten).toBe(rows);
    await dir.remove("AAAAAA");
    expect(storage.rowsWritten).toBe(rows + 1);
    expect((await dir.list(2_000)).map((e) => e.code)).toEqual(["BBBBBB"]);
  });

  it("the alarm drops expired entries, moves out for the rest, and clears everything when none is left", async () => {
    const storage = new MemoryStorage();
    const dir = new RoomDirectoryLogic(storage);
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("BBBBBB"), 5_000);
    await dir.expire(1_000 + LIVE_ENTRY_TTL_MS);
    expect((await dir.list(1_000 + LIVE_ENTRY_TTL_MS)).map((e) => e.code)).toEqual(["BBBBBB"]);
    expect(storage.alarm).toBe(5_000 + LIVE_ENTRY_TTL_MS);
    await dir.expire(5_000 + LIVE_ENTRY_TTL_MS);
    expect(storage.map.size).toBe(0);
  });

  it("cleans an input: clips and tidies names, rejects a bad shape", () => {
    expect(cleanLiveInput({ ...input("AAAAAA"), host: "  Ann \n Lee  ", scenario: "x".repeat(200) })).toMatchObject({
      host: "Ann Lee",
      scenario: "x".repeat(60),
    });
    expect(cleanLiveInput({ ...input("AAAAAA"), host: "   " })).toBeNull();
    expect(cleanLiveInput({ ...input("AAAAAA"), mode: "x" })).toBeNull();
    expect(cleanLiveInput({ ...input("AAAAAA"), seatsTaken: -1 })).toBeNull();
    expect(cleanLiveInput({ ...input("SHORT") })).toBeNull();
    expect(cleanLiveInput(null)).toBeNull();
  });

  it("keeps a room's name and lock (#1454), and drops a lock that is not true", () => {
    expect(cleanLiveInput({ ...input("AAAAAA"), name: "  Friday \n night ", locked: true })).toMatchObject({
      name: "Friday night",
      locked: true,
    });
    const plain = cleanLiveInput({ ...input("AAAAAA"), name: "   ", locked: "yes" });
    expect(plain).not.toHaveProperty("name");
    expect(plain).not.toHaveProperty("locked");
  });
});

function fakeSocket(): WebSocketLike & { sent: string[]; closed: boolean } {
  return {
    sent: [],
    closed: false,
    send(m) {
      this.sent.push(m);
    },
    close() {
      this.closed = true;
    },
    serializeAttachment() {},
    deserializeAttachment: () => null,
  };
}
const codesIn = (text: string | undefined) => parseLiveRoomsMessage(text ?? "")?.rooms.map((r) => r.code);

describe("live list broadcast", () => {
  function setupLive() {
    const sockets = [fakeSocket(), fakeSocket()];
    const live = new LiveRoomSockets(() => sockets);
    const dir = new RoomDirectoryLogic(new MemoryStorage(), (rooms) => live.send(rooms));
    return { sockets, dir };
  }

  it("broadcasts the whole list to every socket when an upsert changes an entry or adds one", async () => {
    const { sockets, dir } = setupLive();
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("AAAAAA", { seatsTaken: 2 }), 2_000);
    for (const s of sockets) expect(s.sent).toHaveLength(2);
    expect(codesIn(sockets[0]!.sent[1])).toEqual(["AAAAAA"]);
    expect(parseLiveRoomsMessage(sockets[1]!.sent[1]!)?.rooms[0]?.seatsTaken).toBe(2);
  });

  it("does not broadcast a refresh that only bumps the time", async () => {
    const { sockets, dir } = setupLive();
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("AAAAAA"), 60_000);
    expect(sockets[0]!.sent).toHaveLength(1);
  });

  it("broadcasts when an upsert's cleanup drops an entry that expired before its alarm", async () => {
    const { sockets, dir } = setupLive();
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("BBBBBB"), 5_000);
    expect(sockets[0]!.sent).toHaveLength(2);
    const late = 1_000 + LIVE_ENTRY_TTL_MS;
    await dir.upsert(input("BBBBBB"), late);
    expect(sockets[0]!.sent).toHaveLength(3);
    expect(codesIn(sockets[0]!.sent[2])).toEqual(["BBBBBB"]);
    await dir.expire(late);
    expect(sockets[0]!.sent).toHaveLength(3);
  });

  it("broadcasts a removal of an existing entry but not of an unknown code", async () => {
    const { sockets, dir } = setupLive();
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("BBBBBB"), 1_100);
    await dir.remove("NOPE00", 1_200);
    expect(sockets[0]!.sent).toHaveLength(2);
    await dir.remove("AAAAAA", 1_200);
    expect(sockets[0]!.sent).toHaveLength(3);
    expect(codesIn(sockets[0]!.sent[2])).toEqual(["BBBBBB"]);
  });

  it("broadcasts when the alarm drops entries, and not when it drops nothing", async () => {
    const { sockets, dir } = setupLive();
    await dir.upsert(input("AAAAAA"), 1_000);
    await dir.upsert(input("BBBBBB"), 5_000);
    await dir.expire(2_000);
    expect(sockets[0]!.sent).toHaveLength(2);
    await dir.expire(1_000 + LIVE_ENTRY_TTL_MS);
    expect(sockets[0]!.sent).toHaveLength(3);
    expect(codesIn(sockets[0]!.sent[2])).toEqual(["BBBBBB"]);
    await dir.expire(5_000 + LIVE_ENTRY_TTL_MS);
    expect(codesIn(sockets[0]!.sent[3])).toEqual([]);
  });

  it("broadcasts a time-only refresh that moves an entry into or out of the newest LIST_MAX", async () => {
    const { sockets, dir } = setupLive();
    for (let i = 0; i < LIVE_LIST_MAX + 3; i++) await dir.upsert(input(codeOf(i)), 1_000 + i * 10);
    const sent = sockets[0]!.sent.length;
    // An unchanged entry that is already shown: no broadcast.
    await dir.upsert(input(codeOf(LIVE_LIST_MAX + 2)), 5_000);
    expect(sockets[0]!.sent).toHaveLength(sent);
    // The oldest entry is not shown; a time-only refresh brings it back in and pushes another out.
    await dir.upsert(input(codeOf(0)), 6_000);
    expect(sockets[0]!.sent).toHaveLength(sent + 1);
    const codes = codesIn(sockets[0]!.sent[sent])!;
    expect(codes).toHaveLength(LIVE_LIST_MAX);
    expect(codes[0]).toBe(codeOf(0));
  });

  it("a socket that will not take the message is closed, the others still get it", async () => {
    const bad = fakeSocket();
    bad.send = () => {
      throw new Error("gone");
    };
    const good = fakeSocket();
    const live = new LiveRoomSockets(() => [bad, good]);
    const dir = new RoomDirectoryLogic(new MemoryStorage(), (rooms) => live.send(rooms));
    await dir.upsert(input("AAAAAA"), 1_000);
    expect(bad.closed).toBe(true);
    expect(good.sent).toHaveLength(1);
  });
});

describe("a directory whose server does not list rooms (LIVE_LIST false, #1454)", () => {
  const entry = (text: string | undefined) => (text === undefined ? [] : codesIn(text));
  const setUp = () => {
    const env = { LIVE_LIST: "true" } as unknown as Parameters<typeof makeEnv>[0] & { LIVE_LIST: string };
    const open: WebSocketLike[] = [];
    const dir = new RoomDirectory(
      { storage: new MemoryStorage(), acceptWebSocket: (ws) => open.push(ws), getWebSockets: () => open },
      env as never,
    );
    const publish = (code: string) =>
      dir.fetch(new Request("https://directory/upsert", { method: "POST", body: JSON.stringify(input(code)) }));
    const list = async () =>
      (
        (await (await dir.fetch(new Request("https://directory/list"))).json()) as { rooms: { code: string }[] }
      ).rooms.map((r) => r.code);
    return { env, dir, open, publish, list };
  };

  it("lists nothing while it is off, keeps what rooms published, and has it back when it is on", async () => {
    const { env, publish, list } = setUp();
    await publish("AAAAAA");
    expect(await list()).toEqual(["AAAAAA"]);
    env.LIVE_LIST = "false";
    await publish("BBBBBB");
    expect(await list()).toEqual([]);
    env.LIVE_LIST = "true";
    expect((await list()).sort()).toEqual(["AAAAAA", "BBBBBB"]);
  });

  it("sends open sockets an empty list when it goes off and the list when it comes back, and none while it is off", async () => {
    const { env, dir, open, publish } = setUp();
    const socket = fakeSocket();
    open.push(socket);
    await publish("AAAAAA");
    expect(socket.sent.map(entry).at(-1)).toEqual(["AAAAAA"]);
    env.LIVE_LIST = "false";
    await dir.refreshSockets(1_000);
    expect(socket.sent.map(entry).at(-1)).toEqual([]);
    const sent = socket.sent.length;
    await publish("BBBBBB");
    expect(socket.sent, "a room publishing meanwhile tells the sockets nothing").toHaveLength(sent);
    env.LIVE_LIST = "true";
    await dir.refreshSockets(Date.now());
    expect(socket.sent.map(entry).at(-1)?.sort()).toEqual(["AAAAAA", "BBBBBB"]);
  });
});

describe("RoomDirectory socket", () => {
  const upgrade = () => new Request("https://directory/rooms/live/ws", { headers: { Upgrade: "websocket" } });
  const make = (open: WebSocketLike[]) =>
    new RoomDirectory({ storage: new MemoryStorage(), acceptWebSocket() {}, getWebSockets: () => open });

  it("answers 426 without an upgrade", async () => {
    expect((await make([]).fetch(new Request("https://directory/rooms/live/ws"))).status).toBe(426);
  });

  it("answers 503 past the socket cap", async () => {
    const open = Array.from({ length: LIVE_SOCKET_MAX }, () => fakeSocket());
    expect((await make(open).fetch(upgrade())).status).toBe(503);
  });

  it("accepts a socket and sends it the current list at once", async () => {
    const server = fakeSocket();
    const accepted: WebSocketLike[] = [];
    const dir = new RoomDirectory({
      storage: new MemoryStorage(),
      acceptWebSocket: (ws) => accepted.push(ws),
      getWebSockets: () => accepted,
    });
    await dir.fetch(new Request("https://directory/upsert", { method: "POST", body: JSON.stringify(input("AAAAAA")) }));
    const g = globalThis as unknown as { WebSocketPair?: unknown };
    g.WebSocketPair = function () {
      return { 0: fakeSocket(), 1: server };
    };
    try {
      // Node's Response refuses status 101, which comes after the accept and the snapshot.
      await dir.fetch(upgrade()).catch(() => undefined);
    } finally {
      delete g.WebSocketPair;
    }
    expect(accepted).toEqual([server]);
    expect(codesIn(server.sent[0])).toEqual(["AAAAAA"]);
  });

  it("refuses a fifth socket from one client address with 429, and counts another address separately", async () => {
    const mine = Array.from({ length: LIVE_SOCKETS_PER_CLIENT }, () => ({
      ...fakeSocket(),
      deserializeAttachment: () => ({ ip: "1.1.1.1" }),
    }));
    const dir = make(mine);
    const from = (ip: string) =>
      new Request("https://directory/rooms/live/ws", { headers: { Upgrade: "websocket", "CF-Connecting-IP": ip } });
    expect((await dir.fetch(from("1.1.1.1"))).status).toBe(429);
    // Another address passes the limit (the missing WebSocketPair in Node fails after it).
    await expect(dir.fetch(from("2.2.2.2"))).rejects.toThrow();
  });

  it("closes a socket that sends anything but ping, and leaves a ping alone", async () => {
    const dir = make([]);
    const ok = fakeSocket();
    await dir.webSocketMessage(ok, "ping");
    expect(ok.closed).toBe(false);
    const bad = fakeSocket();
    const closes: number[] = [];
    bad.close = (code) => void closes.push(code ?? 0);
    await dir.webSocketMessage(bad, "hello");
    expect(closes).toEqual([1008]);
  });

  it("registers the ping/pong auto-response", () => {
    const g = globalThis as unknown as { WebSocketRequestResponsePair?: unknown };
    const pairs: unknown[] = [];
    g.WebSocketRequestResponsePair = class {
      constructor(
        public request: string,
        public response: string,
      ) {}
    };
    try {
      new RoomDirectory({
        storage: new MemoryStorage(),
        setWebSocketAutoResponse: (p) => pairs.push(p),
      });
    } finally {
      delete g.WebSocketRequestResponsePair;
    }
    expect(pairs).toMatchObject([{ request: "ping", response: "pong" }]);
  });

  it("does not forward an outside X-Now to the directory", async () => {
    const env = makeEnv({ ROOMS_ENABLED: "true" });
    const seen: (string | null)[] = [];
    const ns = env.ROOM_DIRECTORY;
    const real = ns.get.bind(ns);
    ns.get = (id) => ({
      fetch: (r: Request) => {
        seen.push(r.headers.get("X-Now"));
        return real(id).fetch(r);
      },
    });
    await handleRequest(
      new Request("https://sync.test/rooms/live/ws", { headers: { Upgrade: "websocket", "X-Now": "1" } }),
      env,
    ).catch(() => undefined);
    expect(seen).toEqual([null]);
  });

  it("a plain GET on /rooms/live/ws through the Worker is 426", async () => {
    const env = makeEnv({ ROOMS_ENABLED: "true" });
    const res = await handleRequest(new Request("https://sync.test/rooms/live/ws"), env);
    expect(res.status).toBe(426);
  });
});

describe("GET /rooms/live", () => {
  const ORIGIN = "https://marvel-champions-digital-game.netlify.app";
  const deps: HandlerDeps = {
    now: () => Date.now(),
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
    fetch: async () => Response.json({ success: true }),
  };
  const get = (env: ReturnType<typeof makeEnv>, headers: Record<string, string> = {}) =>
    handleRequest(new Request("https://sync.test/rooms/live", { headers }), env, deps);
  const publish = (env: ReturnType<typeof makeEnv>, entry: LiveRoomInput) =>
    env.ROOM_DIRECTORY.get(env.ROOM_DIRECTORY.idFromName("live")).fetch(
      new Request("https://directory/upsert", { method: "POST", body: JSON.stringify(entry) }),
    );

  it("is empty by default and lists what rooms published, with CORS", async () => {
    const env = makeEnv();
    const empty = await get(env, { Origin: ORIGIN });
    expect(empty.status).toBe(200);
    expect(empty.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(await empty.json()).toEqual({ rooms: [] });
    expect((await publish(env, input("AAAAAA"))).status).toBe(204);
    const body = (await (await get(env)).json()) as { rooms: { code: string }[] };
    expect(body.rooms.map((r) => r.code)).toEqual(["AAAAAA"]);
  });

  it("rejects a bad publish, answers a preflight, refuses other methods, and honours the kill switch", async () => {
    const env = makeEnv();
    const bad = await env.ROOM_DIRECTORY.get(env.ROOM_DIRECTORY.idFromName("live")).fetch(
      new Request("https://directory/upsert", { method: "POST", body: "{}" }),
    );
    expect(bad.status).toBe(400);
    const pre = await handleRequest(
      new Request("https://sync.test/rooms/live", { method: "OPTIONS", headers: { Origin: ORIGIN } }),
      env,
      deps,
    );
    expect(pre.status).toBe(204);
    const post = await handleRequest(new Request("https://sync.test/rooms/live", { method: "POST" }), env, deps);
    expect(post.status).toBe(404);
    expect((await get(makeEnv({ ROOMS_ENABLED: "false" }))).status).toBe(503);
  });

  it("answers an empty list when the Worker has no directory binding", async () => {
    const env = makeEnv();
    (env as { ROOM_DIRECTORY?: unknown }).ROOM_DIRECTORY = undefined;
    expect(await (await get(env)).json()).toEqual({ rooms: [] });
  });
});

describe("GET /rooms/live edge cache", () => {
  const ORIGIN = "https://marvel-champions-digital-game.netlify.app";
  function setup() {
    const store = new Map<string, string>();
    const cache = {
      match: async (req: Request) => (store.has(req.url) ? new Response(store.get(req.url)!) : undefined),
      put: async (req: Request, res: Response) => void store.set(req.url, await res.text()),
    };
    const deps: HandlerDeps = {
      now: () => Date.now(),
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      fetch: async () => Response.json({ success: true }),
      cache,
    };
    const env = makeEnv();
    const get = (origin?: string) =>
      handleRequest(
        new Request("https://sync.test/rooms/live", { headers: origin ? { Origin: origin } : {} }),
        env,
        deps,
      );
    return { env, get, store };
  }
  const publish = (env: ReturnType<typeof makeEnv>, entry: LiveRoomInput) =>
    env.ROOM_DIRECTORY.get(env.ROOM_DIRECTORY.idFromName("live")).fetch(
      new Request("https://directory/upsert", { method: "POST", body: JSON.stringify(entry) }),
    );

  it("serves repeat reads from the cache without asking the directory, and adds CORS per answer", async () => {
    const { env, get, store } = setup();
    await publish(env, input("AAAAAA"));
    const first = await get(ORIGIN);
    expect(first.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect(store.size).toBe(1);
    // A room published after the read is not seen until the cache entry expires.
    await publish(env, input("BBBBBB"));
    const second = await get();
    expect(second.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(((await second.json()) as { rooms: unknown[] }).rooms).toHaveLength(1);
    store.clear();
    expect(((await (await get()).json()) as { rooms: unknown[] }).rooms).toHaveLength(2);
  });
});

describe("the newer listing fields (#1598)", () => {
  const good = {
    kind: "epic",
    campaign: true,
    difficulty: "expert",
    lang: "es",
    scenarioId: "rhino",
    build: { appVersion: "1.2.3", contentVersion: "c9", rules: "r1" },
    hostId: "A".repeat(20),
    askToSit: true,
  };

  it("accepts each and keeps it", () => {
    expect(cleanLiveInput({ ...input("AAAAAA"), ...good })).toMatchObject(good);
  });

  it("drops a bad optional field and keeps the entry", () => {
    const bad = cleanLiveInput({
      ...input("AAAAAA"),
      kind: "standard",
      campaign: "yes",
      difficulty: "hard",
      lang: "English",
      scenarioId: "not an id",
      build: { appVersion: 3 },
      hostId: "short",
      askToSit: "yes",
    });
    expect(bad).not.toBeNull();
    for (const key of ["kind", "campaign", "difficulty", "lang", "scenarioId", "build", "hostId", "askToSit"])
      expect(bad).not.toHaveProperty(key);
  });

  it("an upsert stores them for the list to read back", async () => {
    const dir = new RoomDirectoryLogic(new MemoryStorage());
    await dir.upsert(cleanLiveInput({ ...input("AAAAAA"), ...good })!, 1_000);
    expect((await dir.list(1_001))[0]).toMatchObject(good);
  });
});
