/**
 * Host hand-over through the live-room controller (#884, docs/host-migration.md 2.8, 2.10; piece P9): a guest that is offered
 * the host role claims it from its own mirror, swaps to a host session when the room mints its token, and a host that is
 * replaced swaps to a guest session. A room without `succession` changes nothing.
 */
import { describe, expect, it, vi } from "vitest";
import type { LiveGameMessage, LiveRoomHostOut, LiveRoomLogCountOut } from "./live-room-protocol.js";
import type { Command } from "@mc/engine";
import type { SessionConfig, StateWithoutPool } from "../engine/host.js";
import { liveGameOf } from "./live-game.js";
import { LiveRoomController } from "./live-room-controller.js";
import { lobbyRecordKey, MemoryRoomStore } from "./live-room-store.js";
import { MemorySeatTokenStore } from "./room-seat-store.js";
import type { RoomState } from "./room-state.js";
import type { Takeover } from "./host-takeover.js";
import type { CreateRoomDeps, CreateRoomResult, RoomSocketDeps, WebSocketLike } from "./room-socket.js";

class FakeSocket implements WebSocketLike {
  static all: FakeSocket[] = [];
  readyState = 0;
  onopen: ((event: unknown) => void) | null = null;
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onclose: ((event: unknown) => void) | null = null;
  onerror: ((event: unknown) => void) | null = null;
  sent: { ch: string; kind: string; [k: string]: unknown }[] = [];
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string): void {
    this.sent.push(JSON.parse(data));
  }
  close(): void {
    this.readyState = 3;
  }
  receive(message: unknown): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  welcome(role: "host" | "watcher", caps: string[] = ["watch", "chat", "seats", "succession"]): void {
    this.readyState = 1;
    this.onopen?.({});
    this.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role, name: "Me" },
      caps,
      participants: [
        { id: "host1", role: "host", name: "Hosty", build: BUILD },
        { id: "me", role, name: "Me", build: BUILD },
      ],
      tables: [{ id: "t1", hostConnected: true, commands: 2, ended: false, hasHeader: true, gid: "gid1" }],
    });
  }
  get hello(): { token?: string; seatTokens?: string[] } {
    return this.sent[0] as never;
  }
  get kinds(): string[] {
    return this.sent.map((m) => `${m.ch}:${m.kind}`);
  }
}

const BUILD = { appVersion: "1.0.0", contentVersion: "p1" };
const settings = { playMode: "strict", tableRules: {}, mods: [], multiSeat: false, chat: true, ...BUILD };
const lobby = { v: 1, ch: "room", kind: "lobby", code: "ABC234", settings, seats: [{ id: "s1", label: "Spider-Man" }] };
const logOf = (n: number) => ({
  v: 1,
  ch: "game",
  kind: "log",
  table: "t1",
  header: {},
  commands: Array.from({ length: n }, (_, i) => ({ type: "test", n: i })),
  checksums: {},
  epoch: 3,
});
const offerMessage = (gen = 4) => ({
  v: 1,
  ch: "room",
  kind: "host-offer",
  slot: "t1",
  gen,
  count: 2,
  epoch: 3,
  gid: "gid1",
});

const STAMP = { gid: "gid1", epoch: 3, count: 2, sum: "abc" };
const SAVE = { ok: true, meta: { id: "newgame1" }, initialState: {}, commands: [] };
const READY = { kind: "ready", stamp: STAMP, mods: [], save: SAVE } as unknown as Extract<Takeover, { kind: "ready" }>;

const flush = async (): Promise<void> => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

function setup(
  options: {
    assess?: (...args: never[]) => Takeover;
    withTakeover?: boolean;
    store?: MemoryRoomStore;
    seatStore?: MemorySeatTokenStore;
  } = {},
) {
  FakeSocket.all = [];
  const states: RoomState[] = [];
  const hostEvents: (LiveRoomHostOut | LiveRoomLogCountOut)[] = [];
  const store = options.store ?? new MemoryRoomStore();
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: () => ({}),
    clearTimer: () => undefined,
    random: () => 0.5,
  };
  const createRoom = vi.fn(async (_deps: CreateRoomDeps): Promise<CreateRoomResult> => ({
    ok: true,
    room: { roomId: "room00000001", hostToken: "h".repeat(32), table: "t1", code: "ABC234" },
  }));
  const assess = vi.fn(options.assess ?? (() => READY));
  const importGame = vi.fn(async (_save: unknown) => "newgame1" as string | null);
  const onResumeGame = vi.fn();
  const seatStore = options.seatStore ?? new MemorySeatTokenStore();
  const controller = new LiveRoomController({
    syncUrl: "https://sync.example",
    watchBase: "https://web.example/",
    onStatus: () => undefined,
    socket,
    store,
    now: () => 5_000,
    room: {
      build: BUILD,
      seatStore,
      onlineName: "Me",
      onState: (s) => states.push(s),
      onResumeGame,
      onHostEvent: (e) => hostEvents.push(e),
      createRoom,
      resolveRoomCode: async () => ({ ok: true as const, roomId: "room00000002" }),
      ...(options.withTakeover === false
        ? {}
        : {
            takeover: {
              save: () => ({ packs: [], now: () => 5_000, newId: () => "id" }),
              importGame,
              assess: assess as never,
            },
          }),
    },
  });
  controller.setEnabled(true);
  return {
    controller,
    states,
    hostEvents,
    store,
    assess,
    importGame,
    onResumeGame,
    seatStore,
    last: () => states.at(-1)!,
  };
}

/** A guest in a lobby room that advertises `succession`, holding the table's log. */
async function guest(t: ReturnType<typeof setup>, caps?: string[]): Promise<FakeSocket> {
  t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Me" });
  await flush();
  const socket = FakeSocket.all[0]!;
  socket.welcome("watcher", caps);
  socket.receive(lobby);
  socket.receive(logOf(2));
  return socket;
}

async function host(t: ReturnType<typeof setup>, caps?: string[]): Promise<FakeSocket> {
  t.controller.onRoomCommand({ kind: "room-host", name: "Me" });
  await flush();
  const socket = FakeSocket.all[0]!;
  socket.welcome("host", caps);
  socket.receive(lobby);
  return socket;
}

describe("guest to host", () => {
  it("claims an offer once its mirror is ready, and swaps to a host session on the minted token", async () => {
    const t = setup();
    const socket = await guest(t);
    socket.receive(offerMessage());
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toEqual([
      expect.objectContaining({ slot: "t1", gen: 4, stamp: STAMP, mods: [] }),
    ]);
    // Re-publishing the state never claims twice.
    socket.receive({ ...lobby });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toHaveLength(1);

    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 5, token: "T".repeat(32) });
    await flush();
    expect(t.importGame).toHaveBeenCalledWith(SAVE);
    // The token went to main only as an event without it, and into the host record.
    expect(t.hostEvents).toContainEqual({ kind: "room-host-token", slot: "t1", gen: 5, token: "", count: STAMP.count });
    expect(JSON.stringify(t.hostEvents)).not.toContain("TTTT");
    expect(t.store.records.get("newgame1")).toMatchObject({
      roomId: "room00000002",
      hostToken: "T".repeat(32),
      code: "ABC234",
      gid: "gid1",
    });
    expect(t.store.records.get(lobbyRecordKey("ABC234"))).toMatchObject({ liveGameKey: "newgame1" });
    // A host session on the same room, presenting the new token, and the screen resumes the claimed game.
    const next = FakeSocket.all.at(-1)!;
    expect(next.url).toContain("/room/room00000002/ws");
    next.welcome("host");
    expect(next.hello).toMatchObject({ token: "T".repeat(32) });
    expect(t.onResumeGame).toHaveBeenCalledWith("newgame1");
    expect(t.last()).toMatchObject({ role: "host" });
  });

  it("the resumed game reattaches as the host through the saved record, adopting the stamp's gid", async () => {
    const t = setup();
    const socket = await guest(t);
    socket.receive(offerMessage());
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 5, token: "T".repeat(32) });
    await flush();
    const next = FakeSocket.all.at(-1)!;
    next.welcome("host");
    const game: Extract<LiveGameMessage, { kind: "game" }> = {
      kind: "game",
      gameKey: "newgame1",
      room: "room00000002",
      game: liveGameOf({
        writer: { appVersion: "1", contentVersion: "1" },
        config: { scenarioId: "rhino", seed: 1, watchable: true, players: [] } as unknown as SessionConfig,
        createdAt: 1,
        initialState: {} as unknown as StateWithoutPool,
        commands: [
          { type: "test", n: 0 },
          { type: "test", n: 1 },
        ] as unknown as Command[],
        outcome: null,
      }),
    };
    t.controller.onGameMessage(game);
    await flush();
    // The room holds the same two commands of gid1: the publisher resumes at them, sending no table and no rewind.
    expect(next.kinds.filter((k) => k.startsWith("game:"))).toEqual([]);
  });

  it("declines with the assessment's code when the device can never host the game", async () => {
    const t = setup({ assess: () => ({ kind: "decline", why: "mods" }) });
    const socket = await guest(t);
    socket.receive(offerMessage());
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ slot: "t1", gen: 4, why: "mods" }),
    ]);
    expect(socket.sent.some((m) => m.kind === "host-claim")).toBe(false);
    expect(t.last().hostOffer).toBeNull();
  });

  it("waits while the mirror is behind, and claims when the mirror changes inside the offer", async () => {
    let ready = false;
    const t = setup({ assess: () => (ready ? READY : { kind: "wait", why: "behind" }) });
    const socket = await guest(t);
    socket.receive(offerMessage());
    expect(socket.sent.some((m) => m.kind === "host-claim" || m.kind === "host-decline")).toBe(false);
    ready = true;
    socket.receive({ v: 1, ch: "game", kind: "commands", table: "t1", from: 2, commands: [{ type: "test", n: 9 }] });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toHaveLength(1);
  });

  it("claims a vacant slot at its generation on the explicit command", async () => {
    const t = setup();
    const socket = await guest(t);
    t.controller.onRoomCommand({ kind: "room-host-claim", slot: "t1", gen: 7 });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toEqual([
      expect.objectContaining({ slot: "t1", gen: 7, stamp: STAMP }),
    ]);
    // The offer it judged was built from the room's own epoch and gid.
    expect(t.assess.mock.calls[0]![1]).toMatchObject({ gid: "gid1", epoch: 3 });
  });

  it("ignores a host token it never claimed for, or one from an older generation", async () => {
    const t = setup();
    const socket = await guest(t);
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 5, token: "T".repeat(32) });
    await flush();
    expect(t.importGame).not.toHaveBeenCalled();
    socket.receive(offerMessage(4));
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 3, token: "S".repeat(32) });
    await flush();
    expect(t.importGame).not.toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("stays a guest when the claimed game cannot be saved", async () => {
    const t = setup();
    t.importGame.mockResolvedValue(null);
    const socket = await guest(t);
    socket.receive(offerMessage());
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 5, token: "T".repeat(32) });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(t.store.records.size).toBe(0);
  });

  it("claims again within the offer after a not-saved refusal, and the retry mints the host", async () => {
    const t = setup();
    const socket = await guest(t);
    socket.receive(offerMessage());
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toHaveLength(1);
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "not-saved" });
    // The next state publish looks at the still-open offer again.
    socket.receive({ ...lobby });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toHaveLength(2);
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 5, token: "T".repeat(32) });
    await flush();
    expect(t.importGame).toHaveBeenCalledTimes(1);
    expect(t.store.records.get("newgame1")).toMatchObject({ hostToken: "T".repeat(32) });
    expect(FakeSocket.all.at(-1)!.url).toContain("/room/room00000002/ws");
  });

  it("does not claim again after a claimed or stale-log refusal", async () => {
    for (const reason of ["claimed", "stale-log"]) {
      const t = setup();
      const socket = await guest(t);
      socket.receive(offerMessage());
      socket.receive({ v: 1, ch: "room", kind: "refused", reason });
      socket.receive({ ...lobby });
      expect(socket.sent.filter((m) => m.kind === "host-claim")).toHaveLength(1);
    }
  });

  it("a vacant claim after an earlier hand-over names the epoch a rewind frame carried", async () => {
    const t = setup();
    const socket = await guest(t);
    socket.receive({ v: 1, ch: "game", kind: "rewind", table: "t1", to: 2, epoch: 6 });
    t.controller.onRoomCommand({ kind: "room-host-claim", slot: "t1", gen: 7 });
    expect(t.assess.mock.calls[0]![1]).toMatchObject({ gid: "gid1", epoch: 6 });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toHaveLength(1);
  });

  it("declines every offer when this worker has no way to host", async () => {
    const t = setup({ withTakeover: false });
    const socket = await guest(t);
    socket.receive(offerMessage());
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ why: "unsupported" }),
    ]);
    expect(socket.sent.some((m) => m.kind === "host-claim")).toBe(false);
  });
});

describe("host to guest", () => {
  it("swaps to a guest session on host-changed for another device, stops publishing and forgets the host record", async () => {
    const t = setup();
    const socket = await host(t);
    t.controller.onGameMessage({
      kind: "game",
      gameKey: "g1",
      room: "room00000001",
      game: { header: {}, commands: [], checksums: {} } as never,
    });
    await flush();
    expect(t.store.records.get(lobbyRecordKey("ABC234"))).toBeDefined();
    const sentBefore = socket.sent.length;

    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 1, host: "other", hostSeat: "s2" });
    await flush();
    expect(t.hostEvents).toContainEqual({
      kind: "room-host-changed",
      slot: "t1",
      gen: 1,
      host: "other",
      hostSeat: "s2",
      mine: false,
      // None hosted yet in this test, so the room's own count of the log (the welcome's) stands: a host that reloaded and
      // is demoted has hosted nothing since, yet hosted that stretch before.
      count: 2,
    });
    // No end, no batch: the old host tells the room nothing on the way out.
    expect(socket.sent.slice(sentBefore).filter((m) => m.ch === "game")).toEqual([]);
    expect(t.store.records.get(lobbyRecordKey("ABC234"))).toBeUndefined();
    expect(t.store.records.get("g1")).toBeUndefined();
    // A guest session on the same room, with no host token in its hello.
    const next = FakeSocket.all.at(-1)!;
    expect(next).not.toBe(socket);
    next.welcome("watcher");
    expect(next.hello.token).toBeUndefined();
    expect(t.last()).toMatchObject({ role: "guest" });
    // What the engine worker still streams for the handed-over game opens no room of its own.
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: { type: "test" } as never, count: 1 });
    await flush();
    expect(FakeSocket.all.at(-1)).toBe(next);
  });

  it("tells main the committed count as the hosted game grows, and hands it to the demotion (room play, 2.13)", async () => {
    const t = setup();
    const socket = await host(t);
    t.controller.onGameMessage({
      kind: "game",
      gameKey: "g1",
      room: "room00000001",
      game: { header: {}, commands: [], checksums: {} } as never,
    });
    await flush();
    for (const count of [1, 2, 3]) {
      t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: { type: "pass" } as never, count });
    }
    expect(t.hostEvents.filter((e) => e.kind === "room-log-count")).toEqual([
      { kind: "room-log-count", count: 1 },
      { kind: "room-log-count", count: 2 },
      { kind: "room-log-count", count: 3 },
    ]);
    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 1, host: "other", hostSeat: "s2" });
    await flush();
    expect(t.hostEvents).toContainEqual(expect.objectContaining({ kind: "room-host-changed", mine: false, count: 3 }));
  });

  it("a demoted host tells main the log's growth from its mirror, only when it changes (room play, 2.13)", async () => {
    const t = setup();
    const socket = await host(t);
    t.controller.onGameMessage({
      kind: "game",
      gameKey: "g1",
      room: "room00000001",
      game: { header: {}, commands: [], checksums: {} } as never,
    });
    await flush();
    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 1, host: "other", hostSeat: "s2" });
    await flush();
    const next = FakeSocket.all.at(-1)!;
    next.welcome("watcher");
    const counts = () => t.hostEvents.filter((e) => e.kind === "room-log-count");
    // The welcome's own count of the log comes first (2 here), then the mirror's as it grows.
    expect(counts()).toEqual([{ kind: "room-log-count", count: 2 }]);
    next.receive(logOf(7));
    next.receive(lobby);
    expect(counts().at(-1)).toEqual({ kind: "room-log-count", count: 7 });
    const seen = counts().length;
    next.receive(lobby);
    expect(counts()).toHaveLength(seen);
    next.receive({ v: 1, ch: "game", kind: "commands", table: "t1", from: 7, commands: [{ type: "test", n: 9 }] });
    next.receive(lobby);
    expect(counts().at(-1)).toEqual({ kind: "room-log-count", count: 8 });
  });

  it("reads a welcome that no longer honours its host token, in a room with succession, as demoted", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Me" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    await flush();
    expect(FakeSocket.all.at(-1)).not.toBe(socket);
    expect(t.last()).not.toMatchObject({ connection: "ended", problem: "gone" });
    expect(t.last()).toMatchObject({ role: "guest" });
  });

  it("a welcome demotion tells the screen who hosts now, and a reload that resumes the old token is demoted the same way", async () => {
    const t = setup();
    const at = 4_000;
    t.store.records.set("g1", {
      gameKey: "g1",
      roomId: "room00000001",
      hostToken: "h".repeat(32),
      createdAt: at,
      lastActiveAt: at,
      code: "ABC234",
      name: "Me",
      gid: "gid1",
    });
    t.store.records.set(lobbyRecordKey("ABC234"), {
      gameKey: lobbyRecordKey("ABC234"),
      roomId: "room00000001",
      hostToken: "h".repeat(32),
      createdAt: at,
      lastActiveAt: at,
      code: "ABC234",
      name: "Me",
      liveGameKey: "g1",
    });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Me" });
    await flush();
    const socket = FakeSocket.all[0]!;
    expect(t.last()).toMatchObject({ role: "host" });
    // The saved game loads and attaches to the resumed room, as after a reload.
    t.controller.onGameMessage({
      kind: "game",
      gameKey: "g1",
      room: "room00000001",
      game: { header: {}, commands: [], checksums: {} } as never,
    });
    await flush();
    // The room no longer honours the token: another device was committed meanwhile.
    socket.welcome("watcher");
    await flush();
    expect(socket.hello).toMatchObject({ token: "h".repeat(32) });
    expect(t.hostEvents).toContainEqual(
      expect.objectContaining({ kind: "room-host-changed", slot: "t1", mine: false }),
    );
    expect(JSON.stringify(t.hostEvents)).not.toContain("hhhh");
    expect(t.store.records.get(lobbyRecordKey("ABC234"))).toBeUndefined();
    expect(t.store.records.get("g1")).toBeUndefined();
    expect(t.last()).toMatchObject({ role: "guest" });
    const sentBefore = socket.sent.length;
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: { type: "test" } as never, count: 1 });
    await flush();
    expect(socket.sent.length).toBe(sentBefore);
    const next = FakeSocket.all.at(-1)!;
    expect(next).not.toBe(socket);
    next.welcome("watcher");
    expect(next.hello.token).toBeUndefined();
  });

  it("a host that did not change hands is left alone, and a host-changed for itself does not demote it", async () => {
    const t = setup();
    const socket = await host(t);
    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 1, host: "me" });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(t.last()).toMatchObject({ role: "host" });
  });
});

describe("a room without succession", () => {
  it("changes nothing: an offer is ignored, a host-changed does not demote, a refused token still ends as gone", async () => {
    const caps = ["watch", "chat", "seats"];
    const t = setup();
    const socket = await guest(t, caps);
    socket.receive(offerMessage());
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t1", gen: 5, token: "T".repeat(32) });
    await flush();
    expect(t.assess).not.toHaveBeenCalled();
    expect(socket.sent.some((m) => m.kind === "host-claim" || m.kind === "host-decline")).toBe(false);
    expect(t.hostEvents).toEqual([]);
    expect(FakeSocket.all).toHaveLength(1);

    const h = setup();
    const hostSocket = await host(h, caps);
    hostSocket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t1", gen: 1, host: "other" });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(h.last()).toMatchObject({ role: "host" });

    const g = setup();
    g.controller.onRoomCommand({ kind: "room-host", name: "Me" });
    await flush();
    FakeSocket.all[0]!.welcome("watcher", caps);
    expect(g.last()).toMatchObject({ connection: "ended", problem: "gone" });
  });
});

// -- Epic table slots (P13) ---------------------------------------------------------------------------------------------

const epicSettings = { ...settings, mode: "epic" };
const epicLobby = {
  v: 1,
  ch: "room",
  kind: "lobby",
  code: "ABC234",
  rev: 1,
  settings: epicSettings,
  tables: [
    { id: "t1", name: "One", pod: "pa" },
    { id: "t2", name: "Two", pod: "pb", host: "hostB" },
  ],
  pods: [
    { id: "pa", name: "pa" },
    { id: "pb", name: "pb" },
  ],
  seats: [
    { id: "s1", label: "H1", table: "t1", holder: "hostA" },
    { id: "s3", label: "H3", table: "t2", holder: "hostB" },
    { id: "s4", label: "H4", table: "t2", holder: "me" },
  ],
};
const roster = (meRole: "host" | "watcher") => ({
  v: 1,
  ch: "room",
  kind: "roster",
  participants: [
    { id: "org", role: "host", organizer: true, name: "Org", build: BUILD },
    { id: "hostA", role: "host", table: "t1", name: "A", build: BUILD },
    { id: "hostB", role: "host", table: "t2", name: "B", build: BUILD },
    { id: "me", role: meRole, ...(meRole === "host" ? { table: "t2" } : {}), name: "Me", build: BUILD },
  ],
});
const epicOffer = (slot = "t2", gen = 0) => ({ ...offerMessage(gen), slot });
const epicLog = { ...logOf(2), table: "t2" };

/** A seat holder at Epic table t2, a watcher of the roster, holding t2's log, in a room that advertises succession. */
async function epicSeat(t: ReturnType<typeof setup>): Promise<FakeSocket> {
  t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Me" });
  await flush();
  const socket = FakeSocket.all[0]!;
  socket.welcome("watcher");
  socket.receive(roster("watcher"));
  socket.receive(epicLobby);
  socket.receive({ ...epicLog });
  return socket;
}

describe("Epic table hosts", () => {
  it("claims its own table's offer from the mirror, keeps the room's table token, and resumes the claimed game once the roster names it host", async () => {
    const t = setup();
    const socket = await epicSeat(t);
    socket.receive(epicOffer());
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([]);
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toEqual([
      expect.objectContaining({ slot: "t2", gen: 0, stamp: STAMP }),
    ]);

    // The room mints the host token and the table token, then tells everyone and promotes this participant in place.
    socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t2", gen: 1, token: "T".repeat(32) });
    socket.receive({ v: 1, ch: "room", kind: "table-host-token", table: "t2", token: "T".repeat(32) });
    await flush();
    expect(t.importGame).toHaveBeenCalledWith(SAVE);
    expect(t.store.records.get("newgame1")).toMatchObject({ roomId: "room00000002", code: "ABC234", gid: "gid1" });
    // No session swap: the same socket stays, and nothing resumes before the room says this device hosts the table.
    expect(FakeSocket.all).toHaveLength(1);
    expect(t.onResumeGame).not.toHaveBeenCalled();
    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t2", gen: 1, host: "me", hostSeat: "s4" });
    socket.receive(roster("host"));
    await flush();
    expect(t.onResumeGame).toHaveBeenCalledWith("newgame1");
    expect(JSON.stringify(t.hostEvents)).not.toContain("TTTT");
  });

  it("answers an offer for a table it does not play at with nothing: the room offers only its own table's seats", async () => {
    const t = setup();
    const socket = await epicSeat(t);
    socket.receive(epicOffer("t1"));
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toEqual([]);
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ slot: "t1", why: "unsupported" }),
    ]);
  });

  it("still declines the organizer slot as unsupported", async () => {
    const t = setup();
    const socket = await epicSeat(t);
    socket.receive({ ...epicOffer("@organizer"), count: 0 });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toEqual([]);
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ slot: "@organizer", why: "unsupported" }),
    ]);
  });

  it("claims a vacant table on the player's explicit take-over, never the organizer slot", async () => {
    const t = setup();
    const socket = await epicSeat(t);
    socket.receive({
      v: 1,
      ch: "room",
      kind: "table",
      table: { id: "t2", hostConnected: false, commands: 2, ended: false, hasHeader: true, gid: "gid1" },
    });
    t.controller.onRoomCommand({ kind: "room-host-claim", slot: "@organizer", gen: 0 });
    expect(socket.sent.some((m) => m.kind === "host-claim")).toBe(false);
    t.controller.onRoomCommand({ kind: "room-host-claim", slot: "t2", gen: 3 });
    expect(socket.sent.filter((m) => m.kind === "host-claim")).toEqual([
      expect.objectContaining({ slot: "t2", gen: 3 }),
    ]);
  });

  it("a table host whose table changed hands stands down in place: no new session, its game stops streaming", async () => {
    const t = setup();
    const socket = await epicSeat(t);
    // This device is table t2's host already (the organizer promoted it).
    socket.receive(roster("host"));
    expect(FakeSocket.all).toHaveLength(1);
    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t2", gen: 1, host: "other", hostSeat: "s3" });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(t.hostEvents).toContainEqual(
      expect.objectContaining({ kind: "room-host-changed", slot: "t2", mine: false }),
    );
  });
});

// -- A claimed Epic table: failure gives it back, a reload rejoins as its host (review of P13) ---------------------------

const TABLE_TOKEN = "T".repeat(32);

/** The claim of table t2 up to the room's tokens (the claimant is still a guest session). */
async function claimedTable(t: ReturnType<typeof setup>): Promise<FakeSocket> {
  const socket = await epicSeat(t);
  socket.receive(epicOffer());
  socket.receive({ v: 1, ch: "room", kind: "host-token", slot: "t2", gen: 1, token: TABLE_TOKEN });
  socket.receive({ v: 1, ch: "room", kind: "table-host-token", table: "t2", token: TABLE_TOKEN });
  await flush();
  return socket;
}

const podGame = (outbox: { seq: number; event: unknown }[] = []): Extract<LiveGameMessage, { kind: "game" }> => ({
  kind: "game",
  gameKey: "newgame1",
  room: "room00000002",
  game: liveGameOf({
    writer: { appVersion: "1", contentVersion: "1" },
    config: { scenarioId: "rhino", seed: 1, watchable: true, players: [] } as unknown as SessionConfig,
    createdAt: 1,
    initialState: {} as unknown as StateWithoutPool,
    commands: [
      { type: "test", n: 0 },
      { type: "test", n: 1 },
    ] as unknown as Command[],
    outcome: null,
  }),
  pod: { groupId: "t2", inboundSeq: 0, shared: null, players: 2, outbox: outbox as never },
});

describe("a claimed Epic table that cannot be hosted goes back to the room", () => {
  it("a game that will not import: the table token is forgotten and the room is told to reopen the slot", async () => {
    const t = setup();
    t.importGame.mockResolvedValue(null);
    const socket = await claimedTable(t);
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ slot: "t2", gen: 1, why: "unsupported" }),
    ]);
    expect(t.store.records.size).toBe(0);
    expect(t.onResumeGame).not.toHaveBeenCalled();
    // The token is gone from the saved seats, so no later hello presents it.
    const saved = [...t.seatStore.records.values()].flatMap((r) => Object.values(r.tokens));
    expect(saved).not.toContain(TABLE_TOKEN);
  });

  it("an import that throws is the same failure", async () => {
    const t = setup();
    t.importGame.mockRejectedValue(new Error("disk"));
    const socket = await claimedTable(t);
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ slot: "t2", gen: 1 }),
    ]);
  });

  it("a record that cannot be saved gives the table back too", async () => {
    const t = setup();
    t.store.save = async () => {
      throw new Error("quota");
    };
    const socket = await claimedTable(t);
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([
      expect.objectContaining({ slot: "t2", gen: 1 }),
    ]);
    expect(t.onResumeGame).not.toHaveBeenCalled();
  });

  it("a game that imports does not give anything back, and its record names the table", async () => {
    const t = setup();
    const socket = await claimedTable(t);
    expect(socket.sent.filter((m) => m.kind === "host-decline")).toEqual([]);
    expect(t.store.records.get("newgame1")).toMatchObject({ table: "t2", hostToken: TABLE_TOKEN });
  });
});

describe("a claimed Epic table host streams as a guest session", () => {
  it("says ready once its game is attached, so the room's reattach window ends", async () => {
    const t = setup();
    const socket = await claimedTable(t);
    socket.receive({ v: 1, ch: "room", kind: "host-changed", slot: "t2", gen: 1, host: "me", hostSeat: "s4" });
    socket.receive(roster("host"));
    await flush();
    expect(socket.sent.filter((m) => m.kind === "host-ready")).toEqual([]);
    t.controller.onGameMessage(podGame());
    await flush();
    expect(socket.sent.filter((m) => m.kind === "host-ready")).toEqual([expect.objectContaining({ slot: "t2" })]);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("after a reload it is rejoined as a guest session presenting its table token, never as a room host", async () => {
    const first = setup();
    await claimedTable(first);
    expect(first.store.records.get("newgame1")).toMatchObject({ table: "t2" });
    // The page reloads: a new controller over the same stores, and the saved game is opened before any welcome.
    const t = setup({ store: first.store, seatStore: first.seatStore });
    const outbox = [
      { seq: 1, event: { type: "sharedVillainDamaged", groupId: "t2", amount: 5 } },
      { seq: 2, event: { type: "sharedVillainDamaged", groupId: "t2", amount: 2 } },
    ];
    t.controller.onGameMessage(podGame(outbox));
    await flush();
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    const socket = FakeSocket.all[0]!;
    // A guest's hello: the table token, no host token.
    socket.readyState = 1;
    socket.onopen?.({});
    expect(socket.hello).not.toHaveProperty("token");
    expect((socket.hello as { tableTokens?: string[] }).tableTokens).toEqual([TABLE_TOKEN]);
    // Nothing streams before the room says this device hosts t2.
    expect(socket.sent.filter((m) => m.ch === "pod" || m.ch === "game")).toEqual([]);
    socket.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role: "host", table: "t2", name: "Me" },
      caps: ["watch", "chat", "seats", "succession", "tables"],
      participants: roster("host").participants,
      tables: [{ id: "t2", hostConnected: true, commands: 2, ended: false, hasHeader: true, gid: "gid1" }],
    });
    // The lobby already names this device t2's host (the claim committed before the reload).
    socket.receive({
      ...epicLobby,
      tables: epicLobby.tables.map((x) => (x.id === "t2" ? { ...x, host: "me" } : x)),
    });
    socket.receive(roster("host"));
    for (let i = 0; i < 5; i++) await flush();
    // Still the one socket and the guest role; the device is t2's host and its pod events go on that socket.
    expect(FakeSocket.all).toHaveLength(1);
    expect(t.last()).toMatchObject({ role: "guest", mode: "epic" });
    expect(socket.sent.filter((m) => m.ch === "pod" && m.kind === "event").length).toBeGreaterThan(0);
    expect(socket.sent.filter((m) => m.kind === "host-ready")).toEqual([expect.objectContaining({ slot: "t2" })]);
    // The organizer's pieces never ran: the room is not hosted from this device, and the game record keeps its table.
    expect(t.store.records.get(lobbyRecordKey("ABC234"))).toBeUndefined();
    expect(first.store.records.get("newgame1")).toMatchObject({ table: "t2" });
  });
});
