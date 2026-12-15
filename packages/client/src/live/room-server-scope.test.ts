/** Room records belong to the server they were made on (#1395): never resumed, never sent a token, on another one. */
import { describe, expect, it, vi } from "vitest";
import type { SessionConfig, StateWithoutPool } from "../engine/host.js";
import { liveGameOf } from "./live-game.js";
import { MemoryRoomStore, lobbyRecordKey } from "./live-room-store.js";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import { LiveRoomController } from "./live-room-controller.js";
import {
  ServerScopedRoomStore,
  ServerScopedSeatStore,
  onCurrentServer,
  scopedKey,
  serverStampFor,
} from "./room-server-scope.js";
import { MAX_FAILED_ATTEMPTS } from "./room-socket.js";
import type { CreateRoomDeps, CreateRoomResult, RoomSocketDeps, WebSocketLike } from "./room-socket.js";
import type { RoomState } from "./room-state.js";
import { MemorySeatTokenStore } from "./room-seat-store.js";

const OFFICIAL = "https://official.example";
const MINE = "https://mine.example";

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: { [k: string]: unknown }[] = [];
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
  }
}

const gameOf = () =>
  liveGameOf({
    writer: { appVersion: "1", contentVersion: "1" },
    config: { scenarioId: "rhino", seed: 1, watchable: true, players: [] } as unknown as SessionConfig,
    createdAt: 1,
    initialState: {} as unknown as StateWithoutPool,
    commands: [],
    outcome: null,
  });

/** Lets everything already started finish: a timer runs only once no promise has anything left to do. */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

function setup(store: MemoryRoomStore, syncUrl: string, officialUrl = OFFICIAL, codes: string[] = []) {
  FakeSocket.all = [];
  const states: RoomState[] = [];
  const access = new FakeRoomAccess(new Map(), OFFICIAL);
  const timers: (() => void)[] = [];
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: (run) => {
      timers.push(run);
      return run;
    },
    clearTimer: () => undefined,
    random: () => 0.5,
    access,
  };
  const createRoom = vi.fn(async (deps: CreateRoomDeps): Promise<CreateRoomResult> => ({
    ok: true,
    room: {
      roomId: `room-on-${(deps.baseUrl ?? "").includes("mine") ? "mine" : "official"}`,
      hostToken: "h".repeat(32),
      table: "t1",
      code: codes.shift() ?? "ABC234",
    },
  }));
  const resolveRoomCode = vi.fn(async (_deps: CreateRoomDeps, _code: string) => ({
    ok: true as const,
    roomId: "room-guest",
  }));
  const controller = new LiveRoomController({
    syncUrl,
    officialUrl,
    watchBase: "https://web.example/",
    onStatus: () => undefined,
    socket,
    store,
    room: {
      build: { appVersion: "1.0.0", contentVersion: "p1" },
      seatStore: new MemorySeatTokenStore(),
      onState: (s) => states.push(s),
      onDecks: () => undefined,
      onSalvage: () => undefined,
      createRoom,
      roomPasswordRequired: async () => false,
      resolveRoomCode,
    },
  });
  controller.setEnabled(true);
  return { controller, createRoom, resolveRoomCode, states, access, timers };
}

describe("server scope rules", () => {
  it("a record with no server is the official server's", () => {
    expect(onCurrentServer(undefined, OFFICIAL, OFFICIAL)).toBe(true);
    expect(onCurrentServer(undefined, MINE, OFFICIAL)).toBe(false);
    expect(onCurrentServer(MINE, MINE, OFFICIAL)).toBe(true);
    expect(onCurrentServer(MINE, OFFICIAL, OFFICIAL)).toBe(false);
  });

  it("stamps only a custom server", () => {
    expect(serverStampFor(OFFICIAL, OFFICIAL)).toEqual({});
    expect(serverStampFor(MINE, OFFICIAL)).toEqual({ server: MINE });
  });

  it("the scoped store hides, keeps and replaces another server's record", async () => {
    const inner = new MemoryRoomStore();
    await inner.save({ gameKey: "g", roomId: "r1", hostToken: "t", createdAt: 1 });
    let current = MINE;
    const store = new ServerScopedRoomStore(inner, () => current, OFFICIAL);
    expect(await store.load("g")).toBeNull();
    await store.clear("g");
    expect(inner.records.get("g")?.roomId).toBe("r1");
    await store.save({ gameKey: "g", roomId: "r2", hostToken: "t2", createdAt: 2 });
    expect(await store.load("g")).toMatchObject({ roomId: "r2", gameKey: "g" });
    // Saving on the other server did not replace the original (#1395 review P2).
    expect(inner.records.get("g")?.roomId).toBe("r1");
    current = OFFICIAL;
    expect(await store.load("g")).toMatchObject({ roomId: "r1" });
  });
});

describe("rejoining after the room server changed", () => {
  it("a record made on the official server is never resumed on a custom one: no token sent, a plain guest join", async () => {
    const store = new MemoryRoomStore();
    const hosted = setup(store, OFFICIAL);
    hosted.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(await store.load(lobbyRecordKey("ABC234"))).toMatchObject({ roomId: "room-on-official" });

    const t = setup(store, MINE);
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    expect(t.resolveRoomCode).toHaveBeenCalledTimes(1);
    expect(t.resolveRoomCode.mock.calls[0]![0].baseUrl).toBe(MINE);
    for (const socket of FakeSocket.all) {
      expect(socket.url.startsWith("wss://mine.example/")).toBe(true);
      expect(JSON.stringify(socket.sent)).not.toContain("h".repeat(32));
    }
    // Left in place: switching back restores it.
    expect(store.records.get(lobbyRecordKey("ABC234"))).toMatchObject({ roomId: "room-on-official" });

    const back = setup(store, OFFICIAL);
    back.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    expect(back.resolveRoomCode).not.toHaveBeenCalled();
    expect(FakeSocket.all[0]!.url).toBe(`wss://official.example/room/room-on-official/ws`);
  });

  it("a server change while a reload's host record is being read leaves the operation on the server its command named", async () => {
    const store = new MemoryRoomStore();
    const hosted = setup(store, OFFICIAL);
    hosted.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    let reading = () => {};
    const started = new Promise<void>((done) => (reading = done));
    const load = store.load.bind(store);
    store.load = async (key) => {
      reading();
      await held;
      return load(key);
    };
    const t = setup(store, OFFICIAL);
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty", syncUrl: OFFICIAL });
    await started;
    t.controller.setSyncUrl(MINE);
    release();
    await flush();
    // The command named the official server: its record, its session and its socket are all that server's.
    expect(t.resolveRoomCode).not.toHaveBeenCalled();
    expect(FakeSocket.all.length).toBeGreaterThan(0);
    for (const socket of FakeSocket.all) expect(socket.url.startsWith("wss://official.example/")).toBe(true);
  });

  it("an old session on A with B wanted: a rejoin of a saved A room sends no A credential to a B socket", async () => {
    const store = new MemoryRoomStore();
    const hosted = setup(store, OFFICIAL);
    hosted.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const t = setup(store, OFFICIAL, OFFICIAL, ["ZZZ999"]);
    t.controller.onRoomCommand({ kind: "room-host", name: "Other" });
    await flush();
    t.controller.setSyncUrl(MINE);
    for (const command of [
      { kind: "room-rejoin" as const, code: "ABC234", name: "Hosty", syncUrl: MINE },
      { kind: "room-rejoin" as const, code: "ABC234", name: "Hosty" },
    ]) {
      FakeSocket.all = [];
      t.controller.onRoomCommand(command);
      await flush();
      expect(t.resolveRoomCode.mock.calls.at(-1)![0].baseUrl).toBe(MINE);
      for (const socket of FakeSocket.all) {
        expect(socket.url.startsWith("wss://mine.example/")).toBe(true);
        expect(JSON.stringify(socket.sent)).not.toContain("h".repeat(32));
      }
    }
    expect(store.records.get(lobbyRecordKey("ABC234"))).toMatchObject({ roomId: "room-on-official" });
  });

  it("a reload's early resume clears only the record of the server it read, and a left room is left only on its own server", async () => {
    const store = new MemoryRoomStore();
    // Host a lobby on the official server, then leave it as host: that room is left on the official server.
    const t = setup(store, OFFICIAL);
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    t.controller.onRoomCommand({ kind: "room-leave" });
    await flush();
    // One saved game with a record on each server, both naming a room with the same id.
    await store.save({
      gameKey: "gk",
      roomId: "room-on-official",
      hostToken: "a",
      code: "ABC234",
      createdAt: Date.now(),
    });
    await store.save({
      gameKey: scopedKey("gk", MINE, OFFICIAL),
      roomId: "room-on-official",
      hostToken: "b",
      code: "ABC234",
      createdAt: Date.now(),
      server: MINE,
    } as never);
    // The reload reads the official record; the server changes to mine before the read comes back.
    let release = () => {};
    const held = new Promise<void>((done) => (release = done));
    let reading = () => {};
    const started = new Promise<void>((done) => (reading = done));
    const load = store.load.bind(store);
    store.load = async (key) => {
      reading();
      await held;
      return load(key);
    };
    t.controller.onGameMessage({ kind: "game", gameKey: "gk", room: "none", game: gameOf() } as never);
    await started;
    t.controller.setSyncUrl(MINE);
    release();
    await flush();
    store.load = load;
    expect(store.records.get("gk"), "the official record of the room left there is cleared").toBeUndefined();
    expect(store.records.get(scopedKey("gk", MINE, OFFICIAL)), "mine is kept").toMatchObject({ hostToken: "b" });
  });

  it("a room state names the server its session used", async () => {
    const t = setup(new MemoryRoomStore(), OFFICIAL);
    t.controller.setSyncUrl(MINE);
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty", syncUrl: OFFICIAL });
    await flush();
    expect(t.states.at(-1)).toMatchObject({ roomId: "room-on-official", server: OFFICIAL });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty", syncUrl: MINE });
    await flush();
    expect(t.states.at(-1)).toMatchObject({ roomId: "room-on-mine", server: MINE });
  });

  it("a custom server's record is not resumed on the official server", async () => {
    const store = new MemoryRoomStore();
    const hosted = setup(store, MINE);
    hosted.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(store.records.get(`${MINE}|${lobbyRecordKey("ABC234")}`)).toMatchObject({ server: MINE });
    const t = setup(store, OFFICIAL);
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    expect(t.resolveRoomCode).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(FakeSocket.all.map((s) => s.sent))).not.toContain("h".repeat(32));
  });
});

describe("setSyncUrl", () => {
  it("a room hosted after it goes to the new base", async () => {
    const store = new MemoryRoomStore();
    const t = setup(store, OFFICIAL);
    t.controller.setSyncUrl(MINE);
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(t.createRoom.mock.calls[0]![0].baseUrl).toBe(MINE);
    expect(FakeSocket.all[0]!.url.startsWith("wss://mine.example/")).toBe(true);
    expect(store.records.get(`${MINE}|${lobbyRecordKey("ABC234")}`)).toMatchObject({ server: MINE });
  });
});

describe("both servers keep their own host record", () => {
  it("hosting the same lobby code on a custom server leaves the official record in place", async () => {
    const store = new MemoryRoomStore();
    const a = setup(store, OFFICIAL);
    a.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const b = setup(store, MINE);
    b.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(store.records.get(lobbyRecordKey("ABC234"))).toMatchObject({ roomId: "room-on-official" });
    expect(store.records.get(`${MINE}|${lobbyRecordKey("ABC234")}`)).toMatchObject({ roomId: "room-on-mine" });
  });
});

describe("seat tokens are kept per server", () => {
  it("a custom server answering with an official room id never receives that room's tokens", async () => {
    const seats = new MemorySeatTokenStore();
    await seats.save({ roomId: "room-guest", tokens: { s1: "official-seat-secret" }, savedAt: Date.now() });
    FakeSocket.all = [];
    const controller = new LiveRoomController({
      syncUrl: MINE,
      officialUrl: OFFICIAL,
      watchBase: "https://web.example/",
      onStatus: () => undefined,
      socket: { WebSocket: FakeSocket, setTimer: (run) => ({ run }), clearTimer: () => undefined, random: () => 0.5 },
      room: {
        build: { appVersion: "1.0.0", contentVersion: "p1" },
        seatStore: seats,
        onState: () => undefined,
        onDecks: () => undefined,
        onSalvage: () => undefined,
        resolveRoomCode: async () => ({ ok: true as const, roomId: "room-guest" }),
      },
    });
    controller.setEnabled(true);
    controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Guest" });
    await flush();
    expect(FakeSocket.all.length).toBeGreaterThan(0);
    for (const socket of FakeSocket.all) {
      socket.readyState = 1;
      socket.onopen?.({});
    }
    expect(JSON.stringify(FakeSocket.all.map((s) => s.sent))).not.toContain("official-seat-secret");
  });

  it("official tokens stay under the legacy key, a custom server's under its own", async () => {
    const inner = new MemorySeatTokenStore();
    const mine = new ServerScopedSeatStore(inner, MINE, OFFICIAL);
    const official = new ServerScopedSeatStore(inner, OFFICIAL, OFFICIAL);
    await official.save({ roomId: "r", tokens: { a: "1" }, savedAt: 1 });
    await mine.save({ roomId: "r", tokens: { a: "2" }, savedAt: 1 });
    expect(inner.records.get("r")?.tokens).toEqual({ a: "1" });
    expect((await mine.load("r"))?.tokens).toEqual({ a: "2" });
    expect((await official.load("r"))?.roomId).toBe("r");
  });
});

describe("a server change while a stream is being created", () => {
  it("the create, the connect and the saved record all stay on the server the stream began on", async () => {
    FakeSocket.all = [];
    const store = new MemoryRoomStore();
    let release: (r: CreateRoomResult) => void = () => undefined;
    const createRoom = vi.fn(
      (_deps: CreateRoomDeps) => new Promise<CreateRoomResult>((resolve) => (release = resolve)),
    );
    const controller = new LiveRoomController({
      syncUrl: OFFICIAL,
      officialUrl: OFFICIAL,
      watchBase: "https://web.example/",
      onStatus: () => undefined,
      socket: { WebSocket: FakeSocket, setTimer: (run) => ({ run }), clearTimer: () => undefined, random: () => 0.5 },
      store,
      createRoom,
    });
    controller.setEnabled(true);
    controller.onGameMessage({
      kind: "game",
      gameKey: "g1",
      game: gameOf(),
    });
    controller.onGameMessage({ kind: "command", gameKey: "g1", command: {} as never, count: 1 });
    await flush();
    expect(createRoom).toHaveBeenCalledTimes(1);
    controller.setSyncUrl(MINE);
    release({ ok: true, room: { roomId: "room-old", hostToken: "OLD-HOST-TOKEN".padEnd(32, "x"), table: "t1" } });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(FakeSocket.all[0]!.url.startsWith("wss://official.example/")).toBe(true);
    expect(store.records.get("g1")).toMatchObject({ roomId: "room-old" });
    expect(store.records.get(`${MINE}|g1`)).toBeUndefined();
    // Idle again: the change applies to the next stream.
    controller.setEnabled(false);
    controller.setEnabled(true);
    controller.onGameMessage({ kind: "game", gameKey: "g2", game: gameOf() });
    controller.onGameMessage({ kind: "command", gameKey: "g2", command: {} as never, count: 1 });
    await flush();
    expect(createRoom.mock.calls[1]![0].baseUrl).toBe(MINE);
  });
  it("a join command for B while a stream is still being created on A joins on B and leaves the stream on A", async () => {
    FakeSocket.all = [];
    const store = new MemoryRoomStore();
    let release: (r: CreateRoomResult) => void = () => undefined;
    const createRoom = vi.fn(
      (_deps: CreateRoomDeps) => new Promise<CreateRoomResult>((resolve) => (release = resolve)),
    );
    const resolveRoomCode = vi.fn(async (_deps: CreateRoomDeps, _code: string) => ({
      ok: true as const,
      roomId: "room-b",
    }));
    const controller = new LiveRoomController({
      syncUrl: OFFICIAL,
      officialUrl: OFFICIAL,
      watchBase: "https://web.example/",
      onStatus: () => undefined,
      socket: { WebSocket: FakeSocket, setTimer: (run) => ({ run }), clearTimer: () => undefined, random: () => 0.5 },
      store,
      createRoom,
      room: {
        build: { appVersion: "1.0.0", contentVersion: "p1" },
        seatStore: new MemorySeatTokenStore(),
        onState: () => undefined,
        onDecks: () => undefined,
        onSalvage: () => undefined,
        resolveRoomCode,
      },
    });
    controller.setEnabled(true);
    controller.onGameMessage({ kind: "game", gameKey: "g1", game: gameOf() });
    controller.onGameMessage({ kind: "command", gameKey: "g1", command: {} as never, count: 1 });
    await flush();
    controller.setSyncUrl(MINE);
    controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Guest", syncUrl: MINE });
    await flush();
    expect(resolveRoomCode.mock.calls[0]![0].baseUrl).toBe(MINE);
    release({ ok: true, room: { roomId: "room-old", hostToken: "OLD-HOST-TOKEN".padEnd(32, "x"), table: "t1" } });
    await flush();
    for (const socket of FakeSocket.all) {
      if (socket.url.startsWith("wss://mine.example/")) {
        expect(socket.url + JSON.stringify(socket.sent)).not.toContain("OLD-HOST-TOKEN");
      }
    }
    expect(FakeSocket.all.some((socket) => socket.url === "wss://official.example/room/room-old/ws")).toBe(true);
    expect(FakeSocket.all.some((socket) => socket.url === "wss://mine.example/room/room-b/ws")).toBe(true);
    expect(store.records.get("g1")).toMatchObject({ roomId: "room-old" });
    expect(store.records.get(`${MINE}|g1`)).toBeUndefined();
  });
});

describe("a game whose room was joined from the other server's rows (#1456)", () => {
  const record = { gameKey: "gk", roomId: "room-on-official", hostToken: "t".repeat(32), createdAt: Date.now() };
  const lobby = { ...record, code: "ABC234", name: "Hosty", lastActiveAt: Date.now() };
  const scoped = (store: MemoryRoomStore, inUse: string) => new ServerScopedRoomStore(store, () => inUse, OFFICIAL);

  it("Continue goes back to the official room as its host, and makes no room on the server in use", async () => {
    const store = new MemoryRoomStore();
    // Taken over on the official server while a self-hosted one is in use.
    await scoped(store, MINE).at(OFFICIAL).save(lobby);
    const t = setup(store, MINE);
    t.controller.onGameMessage({ kind: "game", gameKey: "gk", room: "room-on-official", game: gameOf() } as never);
    await flush();
    await flush();
    expect(t.createRoom).not.toHaveBeenCalled();
    expect(FakeSocket.all.map((s) => new URL(s.url).host)).toEqual(["official.example"]);
    expect(t.states.at(-1)).toMatchObject({ server: OFFICIAL, role: "host" });
    // Saved again by the resumed session, still under the official server and still found from the one in use.
    expect(await scoped(store, MINE).find("gk")).toMatchObject({ server: OFFICIAL, record: { code: "ABC234" } });
  });

  it("the first command before the record is read goes there too", async () => {
    const store = new MemoryRoomStore();
    await scoped(store, MINE).at(OFFICIAL).save(record);
    const t = setup(store, MINE);
    t.controller.onGameMessage({ kind: "game", gameKey: "gk", game: gameOf() } as never);
    t.controller.onGameMessage({ kind: "command", gameKey: "gk", command: {}, count: 1, checksum: "c" } as never);
    await flush();
    await flush();
    expect(t.createRoom).not.toHaveBeenCalled();
    expect(FakeSocket.all.map((s) => new URL(s.url).host)).toEqual(["official.example"]);
  });

  it("an official room that is too old is forgotten, and the new one is made on the server in use", async () => {
    for (const more of [{}, { code: "ABC234", name: "Hosty" }]) {
      const store = new MemoryRoomStore();
      const old = Date.now() - 13 * 60 * 60 * 1000;
      await scoped(store, MINE)
        .at(OFFICIAL)
        .save({ ...record, ...more, createdAt: old, lastActiveAt: old });
      const t = setup(store, MINE);
      const createRoom = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValue(
          Response.json({ roomId: "r".repeat(22), hostToken: "h".repeat(43), table: "t1" }, { status: 201 }),
        );
      t.controller.onGameMessage({ kind: "game", gameKey: "gk", game: gameOf() } as never);
      t.controller.onGameMessage({ kind: "command", gameKey: "gk", command: {}, count: 1, checksum: "c" } as never);
      await flush();
      await flush();
      expect(createRoom.mock.calls.map(([url]) => url)).toEqual([`${MINE}/room`]);
      expect(await scoped(store, MINE).at(OFFICIAL).load("gk")).toBeNull();
      createRoom.mockRestore();
    }
  });

  it("an official room joined while one self-hosted server was in use is not gone back to from another", async () => {
    const store = new MemoryRoomStore();
    const another = "https://another.example";
    await scoped(store, MINE).at(OFFICIAL).save(record);
    expect(await scoped(store, another).find("gk")).toEqual({ server: another, record: null });
    expect(await scoped(store, MINE).find("gk")).toMatchObject({ server: OFFICIAL, record: { roomId: record.roomId } });
  });

  it("with a room on both servers, goes back to the one hosted last", async () => {
    const store = new MemoryRoomStore();
    const at = record.createdAt;
    const mine = scoped(store, MINE);
    await mine.save({ ...record, roomId: "room-on-mine", createdAt: at - 5_000, lastActiveAt: at - 2_000 });
    await mine.at(OFFICIAL).save({ ...record, createdAt: at - 1_000 });
    expect(await mine.find("gk")).toMatchObject({ server: OFFICIAL, record: { roomId: "room-on-official" } });
    await mine.save({ ...record, roomId: "room-on-mine", createdAt: at - 5_000, lastActiveAt: at });
    expect(await mine.find("gk")).toMatchObject({ server: MINE, record: { roomId: "room-on-mine" } });
  });

  it("a record left behind by a change of server stays hidden, and the one in use wins", async () => {
    const store = new MemoryRoomStore();
    await scoped(store, OFFICIAL).save(record);
    expect(await scoped(store, MINE).find("gk")).toEqual({ server: MINE, record: null });
    await scoped(store, MINE).at(OFFICIAL).save(record);
    await scoped(store, MINE).save({ ...record, roomId: "room-on-mine" });
    expect(await scoped(store, MINE).find("gk")).toMatchObject({ server: MINE, record: { roomId: "room-on-mine" } });
  });
});

describe("a server that wants its (new) password (#1457)", () => {
  const welcome = { v: 1, ch: "room", kind: "welcome", caps: [], participants: [], tables: [] };
  const answer = (role: string): void => {
    const socket = FakeSocket.all.at(-1)!;
    socket.readyState = 1;
    socket.onopen?.({});
    socket.onmessage?.({ data: JSON.stringify({ ...welcome, you: { id: "p", role } }) });
  };

  it("keeps a host's room as it is while the player types, and goes back to it as its host", async () => {
    const store = new MemoryRoomStore();
    const t = setup(store, MINE);
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    answer("host");
    const token = [...store.records.values()].find((kept) => kept.code === "ABC234")!.hostToken;
    const sockets = FakeSocket.all.length;
    FakeSocket.all.at(-1)!.onclose?.({ code: 4401 });
    await flush();
    expect(t.states.at(-1)).toMatchObject({
      role: "host",
      connection: "reconnecting",
      locked: true,
      problem: null,
      server: MINE,
      code: "ABC234",
    });
    expect(FakeSocket.all, "nothing is tried without it").toHaveLength(sockets);

    t.access.enter(MINE);
    await flush();
    expect(t.states.at(-1)).toMatchObject({ locked: false, connection: "reconnecting" });
    expect(FakeSocket.all).toHaveLength(sockets + 1);
    answer("host");
    expect(FakeSocket.all.at(-1)!.sent[0]).toMatchObject({ kind: "hello", token });
    expect(t.states.at(-1)).toMatchObject({ role: "host", connection: "connected", locked: false });
    expect(t.createRoom, "no second room").toHaveBeenCalledTimes(1);
  });

  it("asks a reloaded host, who is still its host", async () => {
    const store = new MemoryRoomStore();
    const before = setup(store, MINE);
    before.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const token = [...store.records.values()].find((kept) => kept.code === "ABC234")!.hostToken;

    const reloaded = setup(store, MINE);
    reloaded.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    FakeSocket.all.at(-1)!.onclose?.({ code: 4401 });
    expect(reloaded.states.at(-1)).toMatchObject({ role: "host", connection: "connecting", locked: true });
    reloaded.access.enter(MINE);
    await flush();
    answer("host");
    expect(FakeSocket.all.at(-1)!.sent[0]).toMatchObject({ token });
    expect(reloaded.states.at(-1)).toMatchObject({ role: "host", connection: "connected" });
  });

  it("keeps a reloaded host the host when they give up for now and come back with the password", async () => {
    const store = new MemoryRoomStore();
    const before = setup(store, MINE);
    before.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const [record] = [...store.records.values()];

    const { controller, states, access } = setup(store, MINE);
    const rejoin = { kind: "room-rejoin", code: "ABC234", name: "Hosty" } as const;
    controller.onRoomCommand(rejoin);
    await flush();
    FakeSocket.all.at(-1)!.onclose?.({ code: 4401 });
    controller.onRoomCommand({ kind: "room-leave", keepRoom: true });
    await flush();
    expect(states.at(-1)).toMatchObject({ role: "none", locked: false });
    access.enter(MINE);
    controller.onRoomCommand(rejoin);
    await flush();
    answer("host");
    expect(FakeSocket.all.at(-1)!.sent[0]).toMatchObject({ token: record!.hostToken });
    expect(states.at(-1)).toMatchObject({ role: "host", connection: "connected" });

    controller.onRoomCommand({ kind: "room-leave" });
    await flush();
    expect(store.records.size, "a real leave still forgets it").toBe(0);
  });

  it.each([
    ["no longer exists", { ok: false, failure: "not-found" }],
    ["gave its code to another", { ok: true, roomId: "room-other" }],
  ])("says at once that a reloaded host's room %s, and keeps nothing of it", async (_, answered) => {
    const store = new MemoryRoomStore();
    const before = setup(store, MINE);
    before.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();

    const { controller, states, resolveRoomCode } = setup(store, MINE);
    resolveRoomCode.mockResolvedValueOnce(answered as never);
    resolveRoomCode.mockResolvedValueOnce({ ok: false, failure: "not-found" } as never);
    controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    // What a browser shows of the 404 both servers answer an unknown room with.
    FakeSocket.all.at(-1)!.onclose?.({ code: 1006 });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(states.at(-1)).toMatchObject({ connection: "ended", problem: "not-found" });
    expect(store.records.size).toBe(0);
  });

  it("keeps a reloaded host the host when the server does not answer, also with a game in progress", async () => {
    const store = new MemoryRoomStore();
    const before = setup(store, MINE);
    before.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    answer("host");
    before.controller.onGameMessage({ kind: "game", gameKey: "g1", game: gameOf(), room: "room-on-mine" } as never);
    await flush();
    const token = store.records.get(scopedKey("g1", MINE, OFFICIAL))!.hostToken;

    const { controller, states, timers, createRoom, resolveRoomCode } = setup(store, MINE);
    resolveRoomCode.mockResolvedValue({ ok: false, failure: "unavailable" } as never);
    const rejoin = { kind: "room-rejoin", code: "ABC234", name: "Hosty" } as const;
    controller.onRoomCommand(rejoin);
    await flush();
    controller.onGameMessage({ kind: "game", gameKey: "g1", game: gameOf(), room: "room-on-mine" } as never);
    await flush();
    for (let i = 0; i <= MAX_FAILED_ATTEMPTS; i++) {
      FakeSocket.all.at(-1)!.onclose?.({ code: 1006 });
      if (i < MAX_FAILED_ATTEMPTS) timers.pop()!();
      await flush();
    }
    expect(states.at(-1)).toMatchObject({ role: "host", connection: "ended", problem: "unavailable" });
    controller.onRoomCommand({ kind: "room-leave", keepRoom: true });
    await flush();

    const sockets = FakeSocket.all.length;
    controller.onGameMessage({ kind: "game", gameKey: "g1", game: gameOf(), room: "room-on-mine" } as never);
    controller.onGameMessage({ kind: "command", gameKey: "g1", command: {} as never, count: 1 });
    await flush();
    expect(FakeSocket.all, "the save that was still loading doesn't go back in by itself").toHaveLength(sockets);
    expect(createRoom).not.toHaveBeenCalled();

    controller.onRoomCommand(rejoin);
    await flush();
    answer("host");
    expect(FakeSocket.all.at(-1)!.sent[0]).toMatchObject({ kind: "hello", token });
    expect(states.at(-1)).toMatchObject({ role: "host", connection: "connected" });
    expect(store.records.get(scopedKey("g1", MINE, OFFICIAL)), "and its game is still known").toMatchObject({
      hostToken: token,
    });
  });

  it("makes the room, and finds a code, once the player has entered it, and never after they gave up", async () => {
    const t = setup(new MemoryRoomStore(), MINE);
    t.createRoom.mockResolvedValueOnce({ ok: false, failure: "password", refused: null });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(t.states.at(-1)).toMatchObject({ role: "host", locked: true, server: MINE, roomId: null });
    t.access.enter(MINE);
    await flush();
    expect(t.states.at(-1)).toMatchObject({ locked: false, code: "ABC234" });

    const refused = t.access.tokens.get(MINE)!;
    t.resolveRoomCode.mockResolvedValueOnce({ ok: false, failure: "password", refused } as never);
    t.controller.onRoomCommand({ kind: "room-join", target: "XYZ234", name: "Ann" });
    await flush();
    expect(t.states.at(-1)).toMatchObject({ role: "guest", locked: true, server: MINE });
    t.controller.onRoomCommand({ kind: "room-leave" });
    expect(t.states.at(-1)).toMatchObject({ role: "none", locked: false });
    expect(t.access.waiting).toBe(0);
    const lookups = t.resolveRoomCode.mock.calls.length;
    t.access.enter(MINE);
    await flush();
    expect(t.resolveRoomCode).toHaveBeenCalledTimes(lookups);
  });
});
