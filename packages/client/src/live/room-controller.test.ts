import { describe, expect, it, vi } from "vitest";
import { gidOfGame } from "./live-publisher.js";
import type { Command } from "@mc/engine";
import { ROOM_TICKET_LIFETIME_MS, type RoomDevice, type ServerMessage } from "@mc/sync-worker/room-protocol";
import type { RoomAccess } from "./room-access.js";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import type { SessionConfig, StateWithoutPool } from "../engine/host.js";
import { liveGameOf } from "./live-game.js";
import { MemoryRoomStore } from "./live-room-store.js";
import { LiveRoomController } from "./live-room-controller.js";
import type { LiveGameMessage, RoomFeedOut } from "./live-room-protocol.js";
import { unreadChatCount } from "../view/room-notices.js";
import { MemorySeatTokenStore } from "./room-seat-store.js";
import type { RoomState, SeatDeckEntry } from "./room-state.js";
import { RoomSession, type FeedPort } from "./room-session.js";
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
  open(): void {
    this.readyState = 1;
    this.onopen?.({});
  }
  /** The room's welcome for a lobby room. */
  welcome(role: "host" | "watcher", table?: { commands: number; ended: boolean; hasHeader: boolean }): void {
    this.open();
    this.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role, name: "Me" },
      caps: ["watch", "chat", "seats"],
      participants: [
        { id: "host1", role: "host", name: "Hosty", build: BUILD },
        { id: "me", role, name: "Me", build: BUILD },
      ],
      tables: table ? [{ id: "t1", hostConnected: true, ...table }] : [],
    });
  }
  get hello(): { name?: string; build?: unknown; seatTokens?: string[]; token?: string } {
    return this.sent[0] as never;
  }
  closeWith(code: number): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  get kinds(): string[] {
    return this.sent.map((m) => `${m.ch}:${m.kind}`);
  }
}

const BUILD = { appVersion: "1.0.0", contentVersion: "p1" };
const lobbyMessage = (seats: object[] = [{ id: "s1", label: "Spider-Man" }]) => ({
  v: 1,
  ch: "room",
  kind: "lobby",
  code: "ABC234",
  settings: { playMode: "strict", tableRules: {}, mods: [], multiSeat: false, chat: true, ...BUILD },
  seats,
});

const cmd = (n: number): Command => ({ type: "test", n }) as unknown as Command;
const config = { scenarioId: "rhino", seed: 1, watchable: true, players: [] } as unknown as SessionConfig;
const gameMessage = (gameKey: string, room?: string): Extract<LiveGameMessage, { kind: "game" }> => ({
  kind: "game",
  gameKey,
  ...(room ? { room } : {}),
  game: liveGameOf({
    writer: { appVersion: "1", contentVersion: "1" },
    config,
    createdAt: 1,
    initialState: {} as unknown as StateWithoutPool,
    commands: [],
    outcome: null,
  }),
});

const flush = async (): Promise<void> => {
  for (let i = 0; i < 16; i++) await Promise.resolve();
};

function setup(
  options: {
    seatStore?: MemorySeatTokenStore;
    store?: MemoryRoomStore;
    createRoom?: (deps: CreateRoomDeps) => Promise<CreateRoomResult>;
    onlineName?: string;
    now?: () => number;
    device?: RoomDevice;
    onResumeGame?: (gameId: string) => void;
    previousGameWon?: () => Promise<boolean>;
    onGameNotAdmitted?: (gid: string) => void;
    roomPasswordRequired?: (baseUrl: string) => Promise<boolean>;
    fetch?: typeof fetch;
    access?: RoomAccess;
  } = {},
) {
  FakeSocket.all = [];
  const states: RoomState[] = [];
  const answers: { id: number; decks: readonly SeatDeckEntry[] | null }[] = [];
  const salvaged: { header: unknown; commands: readonly unknown[] }[] = [];
  const campaign: unknown[] = [];
  const timers: { run: () => void; live: boolean; ms: number }[] = [];
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: (run, ms) => {
      const t = { run, live: true, ms };
      timers.push(t);
      return t;
    },
    clearTimer: (h) => {
      (h as { live: boolean }).live = false;
    },
    random: () => 0.5,
    ...(options.access ? { access: options.access } : {}),
  };
  const defaultCreate = async (_deps: CreateRoomDeps): Promise<CreateRoomResult> => ({
    ok: true,
    room: { roomId: "room00000001", hostToken: "h".repeat(32), table: "t1", code: "ABC234" },
  });
  const createRoom = vi.fn(options.createRoom ?? defaultCreate);
  const resolveRoomCode = vi.fn(async (_deps: CreateRoomDeps, _code: string) => ({
    ok: true as const,
    roomId: "room00000002",
  }));
  const seatStore = options.seatStore ?? new MemorySeatTokenStore();
  const controller = new LiveRoomController({
    syncUrl: "https://sync.example",
    watchBase: "https://web.example/",
    onStatus: () => undefined,
    socket,
    ...(options.now ? { now: options.now } : {}),
    ...(options.fetch ? { fetch: options.fetch } : {}),
    ...(options.store ? { store: options.store } : {}),
    ...(options.onGameNotAdmitted ? { onGameNotAdmitted: options.onGameNotAdmitted } : {}),
    room: {
      build: BUILD,
      ...(options.device ? { device: options.device } : {}),
      seatStore,
      ...(options.onlineName !== undefined ? { onlineName: options.onlineName } : {}),
      onState: (s) => states.push(s),
      onDecks: (id, decks) => answers.push({ id, decks }),
      ...(options.onResumeGame ? { onResumeGame: options.onResumeGame } : {}),
      ...(options.previousGameWon ? { previousGameWon: options.previousGameWon } : {}),
      onSalvage: (game) => salvaged.push(game),
      onCampaign: (message) => campaign.push(message),
      createRoom,
      resolveRoomCode,
      roomPasswordRequired: options.roomPasswordRequired ?? (async () => false),
    },
  });
  controller.setEnabled(true);
  return {
    controller,
    states,
    answers,
    salvaged,
    campaign,
    createRoom,
    resolveRoomCode,
    seatStore,
    timers,
    last: () => states[states.length - 1]!,
  };
}

describe("the device in a room", () => {
  const PHONE: RoomDevice = { platform: "android", form: "phone" };

  it("says it in the host's lobby hello, and omits it when this device could not be told", async () => {
    const t = setup({ device: PHONE });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.open();
    expect(FakeSocket.all[0]!.hello).toMatchObject({ device: PHONE });
    const none = setup();
    none.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.open();
    expect(Object.keys(FakeSocket.all[0]!.hello)).not.toContain("device");
  });

  it("says it in a guest's hello", async () => {
    const t = setup({ device: { platform: "ios", form: "tablet" } });
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Guesty" });
    await flush();
    FakeSocket.all[0]!.open();
    expect(FakeSocket.all[0]!.hello).toMatchObject({ device: { platform: "ios", form: "tablet" } });
  });

  it("puts each participant's device in the room state, and leaves it out for one that sent none", async () => {
    const t = setup({ device: PHONE });
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Guesty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.open();
    socket.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "me", role: "watcher", name: "Me", device: PHONE },
      caps: ["watch", "chat", "seats"],
      participants: [
        { id: "host1", role: "host", name: "Hosty", build: BUILD, device: { platform: "windows", form: "desktop" } },
        { id: "me", role: "watcher", name: "Me", build: BUILD, device: PHONE },
        { id: "old", role: "watcher", name: "Old", build: BUILD },
      ],
      tables: [],
    });
    expect(t.last().participants.map((p) => [p.name, p.device])).toEqual([
      ["Hosty", { platform: "windows", form: "desktop" }],
      ["Me", PHONE],
      ["Old", undefined],
    ]);
    expect("device" in t.last().participants[2]!).toBe(false);
  });
});

describe("hosting a room", () => {
  it("makes a lobby room and says hello with the name, build and the host token", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(t.createRoom.mock.calls[0]![0].lobby).toBe(true);
    const socket = FakeSocket.all[0]!;
    expect(socket.url).toBe("wss://sync.example/room/room00000001/ws");
    socket.open();
    expect(socket.hello).toMatchObject({ name: "Hosty", build: BUILD, token: "h".repeat(32) });
    expect(t.last()).toMatchObject({ role: "host", code: "ABC234", connection: "connecting" });
    expect(t.last().link).toBe("https://web.example/#join=ABC234");
  });

  it("refuses to connect without a name", () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "  " });
    expect(t.last()).toMatchObject({ connection: "ended", problem: "no-name" });
    expect(FakeSocket.all).toHaveLength(0);
  });

  it("holds the lobby, sets it, and judges seat requests", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host", { commands: 0, ended: false, hasHeader: false });
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man", requested: ["g1"] }]));
    expect(t.last().connection).toBe("connected");
    expect(t.last().seats[0]).toMatchObject({ id: "s1", requests: [{ participant: "g1", name: "" }] });
    t.controller.onRoomCommand({ kind: "room-lobby", settings: { multiSeat: true } });
    t.controller.onRoomCommand({ kind: "room-seat", op: "assign", seat: "s1", participant: "g1" });
    t.controller.onRoomCommand({ kind: "room-seat", op: "deny", seat: "s1", participant: "g2" });
    t.controller.onRoomCommand({ kind: "room-say", text: "hi" });
    expect(socket.kinds).toEqual(["room:hello", "room:lobby-set", "room:seat-assign", "room:seat-deny", "chat:say"]);
  });

  it("streams the started game over the lobby's own socket", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    expect(FakeSocket.all).toHaveLength(1);
    expect(socket.kinds.filter((k) => k.startsWith("game:"))).toEqual(["game:start", "game:commands"]);
    expect(t.last().started).toBe(true);
    // No second room was made for the game.
    expect(t.createRoom).toHaveBeenCalledTimes(1);
  });

  it("remembers the lobby room with the game, so a resume returns to it as host", async () => {
    const store = new MemoryRoomStore();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    expect(store.records.get("g1")).toMatchObject({ roomId: "room00000001", code: "ABC234", name: "Hosty" });

    const again = setup({ store });
    again.controller.onGameMessage(gameMessage("g1", "room00000001"));
    again.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    expect(again.createRoom).not.toHaveBeenCalled();
    expect(FakeSocket.all[0]!.url).toContain("room00000001");
    FakeSocket.all[0]!.open();
    expect(FakeSocket.all[0]!.hello).toMatchObject({ name: "Hosty", token: "h".repeat(32) });
  });

  it("ends the room when the token is no longer honoured", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("watcher");
    expect(t.last()).toMatchObject({ connection: "ended", problem: "gone" });
  });

  it("leaving ends the game's table and closes the room", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    t.controller.onRoomCommand({ kind: "room-leave" });
    expect(socket.sent.at(-1)).toMatchObject({ ch: "game", kind: "end" });
    expect(t.last().role).toBe("none");
  });

  it("keeps a blocked host's room for when they are unblocked", async () => {
    const store = new MemoryRoomStore();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host", { commands: 0, ended: false, hasHeader: false });
    await flush();
    const kept = [...store.records.values()];
    expect(kept).toMatchObject([{ roomId: "room00000001", hostToken: "h".repeat(32) }]);
    socket.closeWith(4403);
    expect(t.last()).toMatchObject({ connection: "ended", problem: "blocked" });
    t.controller.onRoomCommand({ kind: "room-leave", keepRoom: true });
    await flush();
    expect([...store.records.values()]).toEqual(kept);
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    FakeSocket.all[1]!.open();
    expect(FakeSocket.all[1]!.hello).toMatchObject({ token: "h".repeat(32) });
  });
});

describe("joining a room", () => {
  it("resolves a code, says hello with name, build and stored seat tokens, and restores the seat", async () => {
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({ roomId: "room00000002", tokens: { s1: "T".repeat(32) }, savedAt: Date.now() });
    const t = setup({ seatStore });
    t.controller.onRoomCommand({ kind: "room-join", target: "abc-234", name: "Guesty" });
    await flush();
    expect(t.resolveRoomCode.mock.calls[0]![1]).toBe("ABC234");
    const socket = FakeSocket.all[0]!;
    socket.open();
    expect(socket.hello).toMatchObject({ name: "Guesty", build: BUILD, seatTokens: ["T".repeat(32)] });
    socket.welcome("watcher", { commands: 0, ended: false, hasHeader: false });
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man", holder: "me" }]));
    expect(t.last()).toMatchObject({ role: "guest", mySeats: ["s1"], code: "ABC234" });
    expect(t.last().seats[0]).toMatchObject({ mine: true });
  });

  it("takes a room id from a link without a lookup", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "abcdefghijkl", name: "G" });
    await flush();
    expect(t.resolveRoomCode).not.toHaveBeenCalled();
    expect(FakeSocket.all[0]!.url).toContain("abcdefghijkl");
  });

  it("reports an unknown code", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "nope", name: "G" });
    await flush();
    expect(t.last()).toMatchObject({ connection: "ended", problem: "not-found" });
  });

  it("stores a seat token the room gives and never shows it", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man", holder: "me" }]));
    socket.receive({ v: 1, ch: "room", kind: "seat-token", seat: "s1", token: "S".repeat(32) });
    await flush();
    expect((await t.seatStore.load("room00000002"))?.tokens).toEqual({ s1: "S".repeat(32) });
    expect(JSON.stringify(t.last())).not.toContain("S".repeat(32));
    // After a reconnect the new hello presents it.
    socket.closeWith(1006);
    t.timers.at(-1)!.run();
    FakeSocket.all[1]!.open();
    expect(FakeSocket.all[1]!.hello.seatTokens).toEqual(["S".repeat(32)]);
  });

  it("drops a token for a seat the lobby no longer gives me", async () => {
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({ roomId: "room00000002", tokens: { s1: "T".repeat(32) }, savedAt: Date.now() });
    const t = setup({ seatStore });
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man" }]));
    await flush();
    expect(await t.seatStore.load("room00000002")).toBeNull();
  });

  it("keeps a token while its seat is held by someone else, drops it when the seat is free or gone", async () => {
    const run = async (seats: object[]) => {
      const seatStore = new MemorySeatTokenStore();
      await seatStore.save({ roomId: "room00000002", tokens: { s1: "T".repeat(32) }, savedAt: Date.now() });
      const t = setup({ seatStore });
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      const socket = FakeSocket.all[0]!;
      socket.welcome("watcher");
      socket.receive(lobbyMessage(seats));
      await flush();
      return (await seatStore.load("room00000002"))?.tokens ?? null;
    };
    // The room could not save my rejoin: the seat still shows its old, disconnected holder, and my token may rule it.
    expect(await run([{ id: "s1", label: "A", holder: "ghost" }])).toEqual({ s1: "T".repeat(32) });
    // A connected other holder may be another tab of this browser, which opened the seat with this same token (#886).
    expect(await run([{ id: "s1", label: "A", holder: "host1" }])).toEqual({ s1: "T".repeat(32) });
    // A free seat or a missing seat: the token is stale.
    expect(await run([{ id: "s1", label: "A" }])).toBeNull();
    expect(await run([{ id: "s9", label: "B" }])).toBeNull();
  });

  it("a guest reclaims its seat in a room active for more than 12 hours", async () => {
    const seatStore = new MemorySeatTokenStore();
    const savedAt = Date.now() - 13 * 60 * 60 * 1000;
    await seatStore.save({ roomId: "room00000002", tokens: { s1: "T".repeat(32) }, savedAt });
    const t = setup({ seatStore });
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.open();
    expect(socket.hello).toMatchObject({ seatTokens: ["T".repeat(32)] });
    socket.welcome("watcher");
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man", holder: "me" }]));
    expect(t.last()).toMatchObject({ mySeats: ["s1"] });
    expect((await seatStore.load("room00000002"))?.tokens).toEqual({ s1: "T".repeat(32) });
  });

  it("surfaces refusals, with the seat asked for", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive(lobbyMessage());
    t.controller.onRoomCommand({ kind: "room-seat", op: "request", seat: "s1" });
    expect(socket.sent.at(-1)).toMatchObject({ kind: "seat-request", seat: "s1" });
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "build-mismatch" });
    expect(t.last().refusal).toMatchObject({ reason: "build-mismatch", seat: "s1", seq: 1 });
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "build-mismatch" });
    expect(t.last().refusal?.seq).toBe(2);
  });

  it("sends a pending request again after the room woke and forgot it", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const first = FakeSocket.all[0]!;
    first.welcome("watcher");
    first.receive(lobbyMessage());
    t.controller.onRoomCommand({ kind: "room-seat", op: "request", seat: "s1" });
    first.closeWith(1006);
    t.timers.at(-1)!.run();
    const second = FakeSocket.all[1]!;
    second.welcome("watcher");
    second.receive(lobbyMessage());
    expect(second.kinds).toContain("room:seat-request");
  });

  it("keeps chat, with my own lines marked", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive({
      v: 1,
      ch: "chat",
      kind: "backlog",
      lines: [{ from: "host1", name: "Hosty", text: "hello", at: 1 }],
    });
    t.controller.onRoomCommand({ kind: "room-say", text: "hi", cid: "c-1" });
    expect(socket.sent.at(-1)).toEqual({ v: 1, ch: "chat", kind: "say", text: "hi", cid: "c-1" });
    socket.receive({ v: 1, ch: "chat", kind: "said", from: "me", name: "Me", text: "hi", at: 2 });
    expect(t.last().chat.map((l) => [l.text, l.mine])).toEqual([
      ["hello", false],
      ["hi", true],
    ]);
  });

  it("closes on a refusal for a missing name", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.open();
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "name-required" });
    expect(t.last()).toMatchObject({ connection: "ended", problem: "no-name" });
  });

  describe("a locked room (#1454)", () => {
    const refuse = (socket: FakeSocket): void => {
      socket.open();
      socket.receive({ v: 1, ch: "room", kind: "refused", reason: "room-password" });
      socket.closeWith(1008);
    };

    // The door (#1454): a fetch that answers in turn, remembers what it was asked, and a clock the tests move.
    type Answer = { status: number; body?: unknown };
    const EXPIRES = 5_000_000;
    const ticketOf = (n: number, expiresAt = EXPIRES): Answer => ({
      status: 200,
      body: { ticket: `${expiresAt}.tick${n}`, expiresAt },
    });
    const wrong: Answer = { status: 401, body: { reason: "wrong-password" } };
    const busy: Answer = { status: 429, body: { reason: "room-busy", retryAfterMs: 2000 } };
    const doorSetup = (answers: Answer[], access?: RoomAccess) => {
      const queue = [...answers];
      const calls: { url: string; body: unknown }[] = [];
      const clock = { now: 1_000_000 };
      const fetchFn = (async (url: string, init?: RequestInit) => {
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        const answer = queue.shift() ?? answers.at(-1)!;
        return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status });
      }) as unknown as typeof fetch;
      const t = setup({ fetch: fetchFn, now: () => clock.now, ...(access ? { access } : {}) });
      return { t, calls, clock };
    };
    const helloOf = (socket: FakeSocket) => socket.hello as { roomTicket?: string; roomPassword?: string };
    /** A guest joins, is refused for the password, and types it. */
    const joinAndType = async (t: ReturnType<typeof setup>, password = "open sesame") => {
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      refuse(FakeSocket.all[0]!);
      t.controller.onRoomCommand({ kind: "room-password", password });
      await flush();
    };
    const liveTimers = (t: ReturnType<typeof setup>) => t.timers.filter((x) => x.live);

    it("offers the capability and asks; the typed password goes to the room's door and the hello carries the ticket", async () => {
      const { t, calls } = doorSetup([ticketOf(1)]);
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      const first = FakeSocket.all[0]!;
      refuse(first);
      expect((first.hello as { caps?: string[] }).caps).toContain("room-password");
      expect(Object.keys(first.hello)).not.toContain("roomTicket");
      expect(t.last()).toMatchObject({ connection: "connecting", roomPasswordAsk: "ask" });
      // The room's own close does not make the socket try the same hello again.
      expect(liveTimers(t)).toEqual([]);
      expect(FakeSocket.all).toHaveLength(1);

      t.controller.onRoomCommand({ kind: "room-password", password: "open sesame" });
      await flush();
      expect(t.last().roomPasswordAsk).toBeUndefined();
      expect(calls).toEqual([
        { url: "https://sync.example/room/room00000002/door", body: { password: "open sesame" } },
      ]);
      const second = FakeSocket.all[1]!;
      second.open();
      expect(helloOf(second).roomTicket).toBe(`${EXPIRES}.tick1`);
      expect(Object.keys(second.hello)).not.toContain("roomPassword");
      second.welcome("watcher");
      expect(t.last().connection).toBe("connected");
    });

    it("reuses the ticket on every reconnect inside its life, without going back to the door", async () => {
      const { t, calls } = doorSetup([ticketOf(1)]);
      await joinAndType(t);
      const second = FakeSocket.all[1]!;
      second.welcome("watcher");
      second.closeWith(1006);
      for (const timer of liveTimers(t)) timer.run();
      const third = FakeSocket.all[2]!;
      third.open();
      expect(helloOf(third).roomTicket).toBe(`${EXPIRES}.tick1`);
      expect(calls).toHaveLength(1);
    });

    it("goes back to the door with the remembered password, unasked, when the password changed under a held ticket", async () => {
      const { t, calls } = doorSetup([ticketOf(1), ticketOf(2, EXPIRES + 1)]);
      await joinAndType(t);
      FakeSocket.all[1]!.welcome("watcher");
      FakeSocket.all[1]!.closeWith(1006);
      expect(t.last().connection).toBe("reconnecting");
      for (const timer of liveTimers(t)) timer.run();
      refuse(FakeSocket.all[2]!);
      await flush();
      // No question: the player already typed it.
      expect(t.last().roomPasswordAsk).toBeUndefined();
      expect(calls.map((c) => c.body)).toEqual([{ password: "open sesame" }, { password: "open sesame" }]);
      const fourth = FakeSocket.all[3]!;
      fourth.open();
      expect(helloOf(fourth).roomTicket).toBe(`${EXPIRES + 1}.tick2`);
      fourth.welcome("watcher");
      expect(t.last().connection).toBe("connected");
    });

    it("goes back to the door when the ticket has lapsed: the lapsed ticket is not sent", async () => {
      const { t, calls, clock } = doorSetup([ticketOf(1), ticketOf(2, EXPIRES + 3_600_000)]);
      await joinAndType(t);
      FakeSocket.all[1]!.welcome("watcher");
      FakeSocket.all[1]!.closeWith(1006);
      clock.now = 1_000_000 + ROOM_TICKET_LIFETIME_MS + 1;
      for (const timer of liveTimers(t)) timer.run();
      const stale = FakeSocket.all[2]!;
      stale.open();
      expect(Object.keys(stale.hello)).not.toContain("roomTicket");
      stale.receive({ v: 1, ch: "room", kind: "refused", reason: "room-password" });
      stale.closeWith(1008);
      await flush();
      expect(calls).toHaveLength(2);
      expect(t.last().roomPasswordAsk).toBeUndefined();
      const fourth = FakeSocket.all[3]!;
      fourth.open();
      expect(helloOf(fourth).roomTicket).toBe(`${EXPIRES + 3_600_000}.tick2`);
    });

    it("sends its ticket whatever this device's clock says against the server's (an hour fast or slow)", async () => {
      // The door's `expiresAt` is behind (fast clock) or far ahead (slow clock) of this device's clock, 1_000_000.
      for (const expiresAt of [500_000, 1_000_000 + 40_000_000]) {
        const { t, calls } = doorSetup([ticketOf(1, expiresAt)]);
        await joinAndType(t);
        const second = FakeSocket.all[1]!;
        second.open();
        expect(helloOf(second).roomTicket).toBe(`${expiresAt}.tick1`);
        second.welcome("watcher");
        expect(t.last().connection).toBe("connected");
        expect(calls).toHaveLength(1);
      }
    });

    it("does not call a refusal of a hello that carried no ticket a refused fresh ticket: the door is asked again, not the player", async () => {
      const { t, calls, clock } = doorSetup([ticketOf(1), ticketOf(2)]);
      await joinAndType(t);
      FakeSocket.all[1]!.welcome("watcher");
      FakeSocket.all[1]!.closeWith(1006);
      clock.now += ROOM_TICKET_LIFETIME_MS;
      for (const timer of liveTimers(t)) timer.run();
      const stale = FakeSocket.all[2]!;
      stale.open();
      expect(Object.keys(stale.hello)).not.toContain("roomTicket");
      stale.receive({ v: 1, ch: "room", kind: "refused", reason: "room-password" });
      stale.closeWith(1008);
      await flush();
      expect(calls).toHaveLength(2);
      expect(t.last().roomPasswordAsk).toBeUndefined();
    });

    it("waits for the server's own password when the door asks for it (401 password), then knocks again", async () => {
      const access = new FakeRoomAccess();
      const { t, calls } = doorSetup([{ status: 401, body: { reason: "password" } }, ticketOf(1)], access);
      await joinAndType(t);
      expect(t.last().locked).toBe(true);
      expect(calls).toHaveLength(1);
      access.enter("https://sync.example");
      await flush();
      expect(t.last().locked).toBeFalsy();
      expect(calls).toHaveLength(2);
      FakeSocket.all[1]!.open();
      expect(helloOf(FakeSocket.all[1]!).roomTicket).toBe(`${EXPIRES}.tick1`);
    });

    it("ends blocked when the door says an admin blocked this address (403)", async () => {
      const { t } = doorSetup([{ status: 403, body: { reason: "blocked" } }]);
      await joinAndType(t);
      expect(t.last()).toMatchObject({ connection: "ended", problem: "blocked" });
    });

    it("asks again, saying it was wrong, when the door says the password is wrong; a right one then gets in", async () => {
      const { t, calls } = doorSetup([wrong, ticketOf(1)]);
      await joinAndType(t, "nope");
      expect(t.last()).toMatchObject({ roomPasswordAsk: "wrong" });
      expect(FakeSocket.all).toHaveLength(1);
      t.controller.onRoomCommand({ kind: "room-password", password: "right" });
      await flush();
      expect(calls.map((c) => c.body)).toEqual([{ password: "nope" }, { password: "right" }]);
      FakeSocket.all[1]!.open();
      expect(helloOf(FakeSocket.all[1]!).roomTicket).toBe(`${EXPIRES}.tick1`);
    });

    it("ends the join with its own reason when the door says too many tries, and does not reconnect", async () => {
      const { t, calls } = doorSetup([{ status: 429, body: { reason: "rate-limited", retryAfterMs: 9000 } }]);
      await joinAndType(t);
      expect(t.last()).toMatchObject({ connection: "ended", problem: "rate-limited" });
      expect(calls).toHaveLength(1);
      expect(liveTimers(t)).toEqual([]);
      expect(FakeSocket.all).toHaveLength(1);
    });

    it("says the room is busy while the door's wait runs, asks again by itself, and clears the line when in", async () => {
      const { t, calls } = doorSetup([busy, ticketOf(1)]);
      await joinAndType(t);
      expect(t.last()).toMatchObject({ roomBusy: true });
      expect(t.last().problem).toBeNull();
      expect(calls).toHaveLength(1);
      // The wait is what the door asked (2 s), plus jitter.
      const wait = liveTimers(t).at(-1)!;
      expect(wait.ms).toBeGreaterThanOrEqual(2000);
      expect(wait.ms).toBeLessThanOrEqual(3000);
      wait.run();
      await flush();
      expect(calls).toHaveLength(2);
      expect(t.last().roomBusy).toBeUndefined();
      FakeSocket.all[1]!.welcome("watcher");
      expect(t.last()).toMatchObject({ connection: "connected" });
      expect(t.last().roomBusy).toBeUndefined();
    });

    it("ends as a busy room, not a missing one, when the door stays busy through every retry", async () => {
      const { t, calls } = doorSetup([busy]);
      await joinAndType(t);
      for (let i = 0; i < 3; i++) {
        liveTimers(t).at(-1)!.run();
        await flush();
      }
      expect(calls).toHaveLength(4);
      expect(t.last()).toMatchObject({ connection: "ended", problem: "room-busy" });
      expect(t.last().roomBusy).toBeUndefined();
      expect(FakeSocket.all).toHaveLength(1);
    });

    it("stops waiting on a busy door when the player leaves", async () => {
      const { t, calls } = doorSetup([busy, ticketOf(1)]);
      await joinAndType(t);
      t.controller.onRoomCommand({ kind: "room-leave" });
      await flush();
      expect(liveTimers(t)).toEqual([]);
      expect(calls).toHaveLength(1);
      expect(FakeSocket.all).toHaveLength(1);
    });

    it("ends the join as a missing room, a closed one or an unreachable one when the door says so", async () => {
      for (const [answer, problem] of [
        [{ status: 404, body: { reason: "not-found" } }, "not-found"],
        [{ status: 409, body: { reason: "watch-only" } }, "not-found"],
        [{ status: 503, body: { reason: "disabled" } }, "disabled"],
        [{ status: 500 }, "unavailable"],
      ] as const) {
        const { t } = doorSetup([answer]);
        await joinAndType(t);
        expect(t.last()).toMatchObject({ connection: "ended", problem });
      }
    });

    it("asks again, saying it was wrong, when a ticket just got is refused: no loop between the door and the room", async () => {
      const { t, calls } = doorSetup([ticketOf(1)]);
      await joinAndType(t);
      refuse(FakeSocket.all[1]!);
      await flush();
      expect(t.last()).toMatchObject({ roomPasswordAsk: "wrong" });
      expect(calls).toHaveLength(1);
    });

    it("leaves as a refused join does when the player cancels", async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      refuse(FakeSocket.all[0]!);
      t.controller.onRoomCommand({ kind: "room-password", password: null });
      expect(t.last()).toMatchObject({ connection: "ended", problem: "room-password" });
      expect(t.last().roomPasswordAsk).toBeUndefined();
      expect(FakeSocket.all).toHaveLength(1);
    });

    it("keeps the password in memory only: not in a state, a store, any hello or the next room's door", async () => {
      const { t, calls } = doorSetup([ticketOf(1)]);
      await joinAndType(t, "hunter2-secret");
      FakeSocket.all[1]!.welcome("watcher");
      await flush();
      expect(JSON.stringify(t.states)).not.toContain("hunter2-secret");
      expect(JSON.stringify([...t.seatStore.records.values()])).not.toContain("hunter2-secret");
      expect(JSON.stringify(FakeSocket.all.map((socket) => socket.sent))).not.toContain("hunter2-secret");
      t.controller.onRoomCommand({ kind: "room-leave" });
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      const again = FakeSocket.all.at(-1)!;
      again.open();
      expect(Object.keys(again.hello)).not.toContain("roomTicket");
      expect(calls).toHaveLength(1);
    });

    it("shows the room's name and lock from the lobby", async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      const socket = FakeSocket.all[0]!;
      socket.welcome("watcher");
      socket.receive({ ...lobbyMessage(), name: "Friday night", locked: true });
      expect(t.last()).toMatchObject({ roomName: "Friday night", roomHasPassword: true });
      socket.receive(lobbyMessage());
      expect(t.last().roomName).toBeUndefined();
      expect(t.last().roomHasPassword).toBeUndefined();
      socket.receive({ ...lobbyMessage(), locked: true, passwordRequired: true });
      expect(t.last()).toMatchObject({ roomHasPassword: true, roomPasswordRequired: true });
      socket.receive(lobbyMessage());
      expect(t.last().roomPasswordRequired).toBeUndefined();
    });
  });

  describe("the host's own name and password (#1454)", () => {
    const hostWith = async (caps: string[]) => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      const socket = FakeSocket.all[0]!;
      socket.open();
      socket.receive({
        v: 1,
        ch: "room",
        kind: "welcome",
        you: { id: "me", role: "host", name: "Hosty" },
        caps,
        participants: [{ id: "me", role: "host", name: "Hosty", build: BUILD }],
        tables: [],
      });
      return { t, socket };
    };

    it("sends room-set, a field left out staying out, and reads the capability from the welcome", async () => {
      const { t, socket } = await hostWith(["watch", "chat", "seats", "room-password"]);
      expect(t.last().roomPasswords).toBe(true);
      t.controller.onRoomCommand({ kind: "room-set", name: "Friday night" });
      expect(socket.sent.at(-1)).toEqual({ v: 1, ch: "room", kind: "room-set", name: "Friday night" });
      t.controller.onRoomCommand({ kind: "room-set", password: "open sesame" });
      expect(socket.sent.at(-1)).toEqual({ v: 1, ch: "room", kind: "room-set", password: "open sesame" });
      t.controller.onRoomCommand({ kind: "room-set", name: null, password: null });
      expect(socket.sent.at(-1)).toEqual({ v: 1, ch: "room", kind: "room-set", name: null, password: null });
    });

    it("sends nothing to a server without room passwords", async () => {
      const { t, socket } = await hostWith(["watch", "chat", "seats"]);
      expect(t.last().roomPasswords).toBe(false);
      const before = socket.sent.length;
      t.controller.onRoomCommand({ kind: "room-set", name: "Friday night" });
      expect(socket.sent).toHaveLength(before);
    });

    it("shows a refusal for taking the password away where every room needs one", async () => {
      const { t, socket } = await hostWith(["watch", "room-password"]);
      socket.receive({ v: 1, ch: "room", kind: "refused", reason: "password-required" });
      expect(t.last().refusal).toMatchObject({ reason: "password-required" });
    });
  });

  describe("opening a room on a server that asks for a password in every room (#1454)", () => {
    const needsOne =
      (calls: CreateRoomDeps[]) =>
      async (deps: CreateRoomDeps): Promise<CreateRoomResult> => {
        calls.push(deps);
        return deps.password
          ? { ok: true, room: { roomId: "room00000001", hostToken: "h".repeat(32), table: "t1", code: "ABC234" } }
          : { ok: false, failure: "password-required" };
      };

    it("asks the host to choose one, then opens the room with it", async () => {
      const calls: CreateRoomDeps[] = [];
      const t = setup({ createRoom: needsOne(calls) });
      t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      expect(t.last()).toMatchObject({ roomPasswordAsk: "create" });
      expect(FakeSocket.all).toHaveLength(0);
      t.controller.onRoomCommand({ kind: "room-password", password: "open sesame" });
      await flush();
      expect(calls.map((deps) => deps.password)).toEqual([undefined, "open sesame"]);
      expect(t.last().roomPasswordAsk).toBeUndefined();
      expect(FakeSocket.all).toHaveLength(1);
      // The host's own session holds the room token, so its hello never carries the password.
      FakeSocket.all[0]!.open();
      expect(Object.keys(FakeSocket.all[0]!.hello)).not.toContain("roomPassword");
    });

    it("asks before the create when the server's health says every room needs one, and again if health was stale", async () => {
      const calls: CreateRoomDeps[] = [];
      const t = setup({ createRoom: needsOne(calls), roomPasswordRequired: async () => true });
      t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      expect(calls, "no create was refused first").toHaveLength(0);
      expect(t.last()).toMatchObject({ roomPasswordAsk: "create", roomPasswordRequired: true });
      t.controller.onRoomCommand({ kind: "room-password", password: "open sesame" });
      await flush();
      expect(calls.map((deps) => deps.password)).toEqual(["open sesame"]);
      expect(t.last()).toMatchObject({ roomPasswordRequired: true });

      const stale = setup({ createRoom: needsOne([]), roomPasswordRequired: async () => false });
      stale.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      expect(stale.last()).toMatchObject({ roomPasswordAsk: "create", roomPasswordRequired: true });
    });

    it("takes the lobby's word once it has arrived, so a rule turned off later offers Remove password again", async () => {
      const calls: CreateRoomDeps[] = [];
      const t = setup({ createRoom: needsOne(calls), roomPasswordRequired: async () => true });
      t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      t.controller.onRoomCommand({ kind: "room-password", password: "open sesame" });
      await flush();
      const socket = FakeSocket.all[0]!;
      socket.open();
      socket.receive({
        v: 1,
        ch: "room",
        kind: "welcome",
        you: { id: "me", role: "host", name: "Hosty" },
        caps: ["watch", "room-password"],
        participants: [{ id: "me", role: "host", name: "Hosty", build: BUILD }],
        tables: [],
      });
      expect(t.last().roomPasswordRequired).toBe(true);
      socket.receive({ ...lobbyMessage(), locked: true, passwordRequired: true });
      expect(t.last().roomPasswordRequired).toBe(true);
      socket.receive({ ...lobbyMessage(), locked: true });
      expect(t.last().roomPasswordRequired).toBeUndefined();
    });

    it("backs out without an error when the host cancels", async () => {
      const calls: CreateRoomDeps[] = [];
      const t = setup({ createRoom: needsOne(calls) });
      t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      t.controller.onRoomCommand({ kind: "room-password", password: null });
      await flush();
      expect(t.last()).toMatchObject({ connection: "ended", problem: "cancelled" });
      expect(calls).toHaveLength(1);
      expect(FakeSocket.all).toHaveLength(0);
    });
  });
});

describe("a guest following the game", () => {
  const logMessage = (commands: unknown[]): ServerMessage => ({
    v: 1,
    ch: "game",
    kind: "log",
    table: "t1",
    header: { h: 1 },
    commands,
    checksums: { "0": "c0" },
  });

  function fakePort() {
    const posted: RoomFeedOut[] = [];
    const port: FeedPort & { posted: RoomFeedOut[]; closed: boolean } = {
      posted,
      closed: false,
      onmessage: null,
      postMessage: (m) => void posted.push(m),
      close() {
        this.closed = true;
      },
    };
    return port;
  }

  it("gives a later watcher the whole game so far, then what follows", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher", { commands: 2, ended: false, hasHeader: true });
    socket.receive(logMessage([cmd(1), cmd(2)]));
    socket.receive({ v: 1, ch: "game", kind: "commands", table: "t1", from: 2, commands: [cmd(3)] });
    expect(t.last().started).toBe(true);

    const port = fakePort();
    t.controller.onRoomCommand({ kind: "room-follow", port: port as unknown as MessagePort });
    const log = port.posted.find((m) => m.kind === "server" && m.message.ch === "game");
    expect(log).toMatchObject({ message: { kind: "log", commands: [cmd(1), cmd(2), cmd(3)] } });

    socket.receive({ v: 1, ch: "game", kind: "commands", table: "t1", from: 3, commands: [cmd(4)] });
    expect(port.posted.at(-1)).toMatchObject({ message: { kind: "commands", from: 3 } });
    // Chat and tokens never reach the watcher.
    socket.receive({ v: 1, ch: "chat", kind: "said", from: "x", text: "chatline-xyz", at: 1 });
    socket.receive({ v: 1, ch: "room", kind: "seat-token", seat: "s1", token: "S".repeat(32) });
    expect(JSON.stringify(port.posted)).not.toContain("chatline-xyz");
    expect(JSON.stringify(port.posted)).not.toContain("S".repeat(32));
  });

  it("answers a resync with the game again, and reports a drop", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher", { commands: 1, ended: false, hasHeader: true });
    socket.receive(logMessage([cmd(1)]));
    const port = fakePort();
    t.controller.onRoomCommand({ kind: "room-follow", port: port as unknown as MessagePort });
    const before = port.posted.length;
    port.onmessage?.({ data: { kind: "resync" } });
    expect(port.posted.length).toBeGreaterThan(before);
    socket.closeWith(1006);
    expect(port.posted.at(-1)).toEqual({ kind: "connection", connected: false });
  });

  it("refuses a follow port when this device is not a guest", async () => {
    const t = setup();
    const port = fakePort();
    t.controller.onRoomCommand({ kind: "room-follow", port: port as unknown as MessagePort });
    expect(port.closed).toBe(true);
  });
});

describe("review fixes (issue #880)", () => {
  async function guestWithRequest() {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive(lobbyMessage());
    t.controller.onRoomCommand({ kind: "room-seat", op: "request", seat: "s1" });
    return { t, socket };
  }
  const requests = (socket: FakeSocket) => socket.kinds.filter((k) => k === "room:seat-request").length;

  it("stops asking for a seat the host denied, even after a reconnect", async () => {
    const { t, socket } = await guestWithRequest();
    socket.receive({ v: 1, ch: "room", kind: "seat-denied", seat: "s1" });
    socket.closeWith(1006);
    t.timers.at(-1)!.run();
    const second = FakeSocket.all[1]!;
    second.welcome("watcher");
    second.receive(lobbyMessage());
    expect(second.kinds).not.toContain("room:seat-request");
  });

  it("sends a request again when a lobby arrives that no longer lists it, with no reconnect (a woken room)", async () => {
    const { socket } = await guestWithRequest();
    expect(requests(socket)).toBe(1);
    socket.receive(lobbyMessage());
    expect(requests(socket)).toBe(2);
  });

  it("does not send again a request the lobby lists, or one a refusal named", async () => {
    const { t, socket } = await guestWithRequest();
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man", requested: ["me"] }]));
    expect(requests(socket)).toBe(1);
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "seat-taken" });
    expect(t.last().refusal).toMatchObject({ reason: "seat-taken", seat: "s1" });
    socket.receive(lobbyMessage());
    expect(requests(socket)).toBe(1);
  });

  describe("the guest's watcher is told when the session ends", () => {
    const fake = () => {
      const posted: RoomFeedOut[] = [];
      const port: FeedPort = { onmessage: null, postMessage: (m) => void posted.push(m), close: () => undefined };
      return { posted, port: port as unknown as MessagePort };
    };

    it("when the room can no longer be reached", async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      const { posted, port } = fake();
      t.controller.onRoomCommand({ kind: "room-follow", port });
      // Never welcomed, closed with "no such room": the session ends.
      FakeSocket.all[0]!.closeWith(1011);
      expect(posted.at(-1)).toEqual({ kind: "gone" });
      expect(t.last()).toMatchObject({ connection: "ended", problem: "not-found" });
    });

    it("when the room closes it arrives as its own message", async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      FakeSocket.all[0]!.welcome("watcher");
      const { posted, port } = fake();
      t.controller.onRoomCommand({ kind: "room-follow", port });
      FakeSocket.all[0]!.receive({ v: 1, ch: "room", kind: "closed", reason: "idle" });
      expect(posted.some((m) => m.kind === "server" && m.message.kind === "closed")).toBe(true);
    });

    it("when the player leaves the room", async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      FakeSocket.all[0]!.welcome("watcher");
      const { posted, port } = fake();
      t.controller.onRoomCommand({ kind: "room-follow", port });
      t.controller.onRoomCommand({ kind: "room-leave" });
      expect(posted.at(-1)).toEqual({ kind: "gone" });
    });

    it("and attaching sends a welcome with who is here and what the table holds", async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      FakeSocket.all[0]!.welcome("watcher", { commands: 0, ended: false, hasHeader: false });
      const { posted, port } = fake();
      t.controller.onRoomCommand({ kind: "room-follow", port });
      const welcome = posted.find((m) => m.kind === "server" && m.message.kind === "welcome");
      expect(welcome).toMatchObject({
        message: { participants: [{ role: "host" }, { role: "watcher" }], tables: [{ id: "t1", hasHeader: false }] },
      });
    });
  });

  it("backs off between reconnects forced by a gap in the log", async () => {
    const clock = { now: 1_000 };
    const t = setup({ now: () => clock.now });
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const gap = { v: 1, ch: "game", kind: "commands", table: "t1", from: 9, commands: [cmd(1)] };
    const log = { v: 1, ch: "game", kind: "log", table: "t1", header: {}, commands: [], checksums: {} };
    const table = { commands: 0, ended: false, hasHeader: true };
    FakeSocket.all[0]!.welcome("watcher", table);
    FakeSocket.all[0]!.receive(log);
    FakeSocket.all[0]!.receive(gap);
    const first = t.timers.at(-1)!;
    first.run();
    // The new connection never gets a log before the next gap: the wait grows.
    FakeSocket.all[1]!.welcome("watcher", table);
    FakeSocket.all[1]!.receive(log);
    FakeSocket.all[1]!.receive(gap);
    expect(t.timers.at(-1)!.ms).toBeGreaterThan(first.ms);
    // A gap long after that starts again from the shortest wait.
    clock.now += 120_000;
    t.timers.at(-1)!.run();
    FakeSocket.all[2]!.welcome("watcher", table);
    FakeSocket.all[2]!.receive(log);
    FakeSocket.all[2]!.receive(gap);
    expect(t.timers.at(-1)!.ms).toBe(first.ms);
  });

  it("holds the game until a lobby room still being made exists, never making a plain room", async () => {
    let release!: (r: CreateRoomResult) => void;
    const t = setup({ createRoom: () => new Promise<CreateRoomResult>((resolve) => (release = resolve)) });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    release({ ok: true, room: { roomId: "room00000001", hostToken: "h".repeat(32), table: "t1", code: "ABC234" } });
    await flush();
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    expect(t.createRoom).toHaveBeenCalledTimes(1);
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    expect(FakeSocket.all[0]!.kinds).toContain("game:start");
    expect(t.last().started).toBe(true);
  });

  it("joins a hosted lobby on the game message, before any command", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    expect(FakeSocket.all[0]!.kinds).toContain("game:start");
  });

  it("never attaches a game that was not started in the hosted room (a later single-player game)", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    // No room tag, then another room's tag: neither joins this lobby.
    t.controller.onGameMessage(gameMessage("solo"));
    t.controller.onGameMessage({ kind: "command", gameKey: "solo", command: cmd(1), count: 1 });
    await flush();
    await flush();
    expect(FakeSocket.all[0]!.kinds).not.toContain("game:start");
    expect(t.last().started).toBe(false);
    t.controller.onGameMessage(gameMessage("other", "someotherroom"));
    await flush();
    expect(FakeSocket.all[0]!.kinds).not.toContain("game:start");
  });

  it("leaving the room ends the game's stream into it", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    t.controller.onRoomCommand({ kind: "room-leave" });
    expect(t.last().role).toBe("none");
    t.controller.onGameMessage(gameMessage("solo"));
    t.controller.onGameMessage({ kind: "command", gameKey: "solo", command: cmd(1), count: 1 });
    await flush();
    expect(FakeSocket.all[0]!.kinds).not.toContain("game:start:solo");
  });

  it("a resume that finds the room holding another table says so with its own gid and keeps its record, so the next resume is join-only too", async () => {
    const store = new MemoryRoomStore();
    await store.save({
      roomId: "room00000001",
      hostToken: "h".repeat(32),
      createdAt: Date.now(),
      code: "ABC234",
      gameKey: "g1",
      name: "Hosty",
      gid: "gid-saved",
    });
    const said: string[] = [];
    // Twice over: the automatic rejoin after a reload, then the Open from the Briefing.
    for (let round = 0; round < 2; round++) {
      const t = setup({ store, onGameNotAdmitted: (gid) => said.push(gid) });
      t.controller.onGameMessage(gameMessage("g1"));
      await flush();
      const socket = FakeSocket.all[0]!;
      socket.welcome("host", { commands: 3, ended: false, hasHeader: true, gid: "gid-other" } as never);
      await flush();
      t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
      await flush();
      // Never a header over the table the room holds, and the record is still there for the next resume.
      expect(socket.kinds.filter((k) => k.startsWith("game:start") || k === "game:log")).toEqual([]);
      expect(store.records.get("g1")).toMatchObject({ roomId: "room00000001", gid: "gid-saved" });
    }
    expect(said).toEqual(["gid-saved", "gid-saved"]);
  });

  it.each([
    ["a checkpoint past the host's log", { count: 20, sum: "ahead" }],
    ["a different sum", { count: 0, sum: "different" }],
  ])(
    "a resume meeting its own table with %s sends a same-game repair, not a not-admitted signal",
    async (_name, checkpoint) => {
      const store = new MemoryRoomStore();
      const own = gidOfGame("g1", 1);
      await store.save({
        roomId: "room00000001",
        hostToken: "h".repeat(32),
        createdAt: Date.now(),
        code: "ABC234",
        gameKey: "g1",
        name: "Hosty",
        gid: own,
      });
      const said: string[] = [];
      for (let round = 0; round < 2; round++) {
        const t = setup({ store, onGameNotAdmitted: (gid) => said.push(gid) });
        t.controller.onGameMessage(gameMessage("g1"));
        await flush();
        const socket = FakeSocket.all[0]!;
        socket.welcome("host", { commands: 20, ended: false, hasHeader: true, gid: own, checkpoint } as never);
        await flush();
        expect(socket.sent.filter((m) => m.kind === "start")).toEqual([expect.objectContaining({ gid: own })]);
        expect(socket.sent.find((m) => m.kind === "start")).not.toHaveProperty("lobbyRev");
        expect(store.records.get("g1")).toMatchObject({ roomId: "room00000001", gid: own });
      }
      expect(said).toEqual([]);
    },
  );

  it("resumes a lobby room on the game message with a name, and never with an empty one", async () => {
    const store = new MemoryRoomStore();
    const base = { roomId: "room00000001", hostToken: "h".repeat(32), createdAt: Date.now(), code: "ABC234" };
    await store.save({ ...base, gameKey: "g1", name: "" });
    const named = setup({ store, onlineName: "Saved" });
    named.controller.onGameMessage(gameMessage("g1"));
    await flush();
    expect(named.createRoom).not.toHaveBeenCalled();
    FakeSocket.all[0]!.open();
    expect(FakeSocket.all[0]!.hello).toMatchObject({ name: "Saved", token: "h".repeat(32) });

    await store.save({ ...base, gameKey: "g2" });
    const nameless = setup({ store });
    nameless.controller.onGameMessage(gameMessage("g2"));
    nameless.controller.onGameMessage({ kind: "command", gameKey: "g2", command: cmd(1), count: 1 });
    await flush();
    await flush();
    // No name to say hello with: the stale lobby record is dropped and the lobby room is not resumed.
    expect(FakeSocket.all).toHaveLength(0);
    expect(nameless.createRoom).not.toHaveBeenCalled();
    expect(store.records.has("g2")).toBe(false);
  });

  it("sweeps stale seat token records when a session starts", async () => {
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({ roomId: "old000000000", tokens: { s1: "x" }, savedAt: 1 });
    await seatStore.save({ roomId: "new000000000", tokens: { s1: "x" }, savedAt: Date.now() });
    const t = setup({ seatStore });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect([...seatStore.records.keys()]).toEqual(["new000000000"]);
  });
});

describe("seat decks in a room (each player brings their own deck)", () => {
  const SUMMARY = {
    hero: "01001a",
    heroName: "Spider-Man",
    aspects: ["justice"],
    name: "Spidey Justice",
    cards: 40,
    mods: [],
  };
  const DECK = {
    name: "Spidey Justice",
    hero: "01001a",
    heroName: "Spider-Man",
    aspects: ["justice"],
    cards: [{ cardId: "01010", quantity: 3 }],
    mods: [],
  };

  async function inLobby(role: "host" | "guest", seats: object[], options: Parameters<typeof setup>[0] = {}) {
    const t = setup(options);
    if (role === "host") t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    else t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "Me" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome(role === "host" ? "host" : "watcher");
    socket.receive(lobbyMessage(seats));
    return { t, socket };
  }

  it("shows each seat's deck summary in the state, never a card list", async () => {
    const { t } = await inLobby("guest", [
      { id: "s1", holder: "me", deck: SUMMARY },
      { id: "s2", holder: "host1", deck: { ...SUMMARY, heroName: "She-Hulk", preset: true } },
      { id: "s3" },
    ]);
    expect(t.last().seats.map((s) => s.deck)).toEqual([
      SUMMARY,
      { ...SUMMARY, heroName: "She-Hulk", preset: true },
      null,
    ]);
    expect(t.last().seats.map((s) => s.mine)).toEqual([true, false, false]);
    expect(JSON.stringify(t.last())).not.toContain("01010");
  });

  it("sends my deck for a seat as seat-deck, and a host preset the same way", async () => {
    const { t, socket } = await inLobby("host", [{ id: "s1" }, { id: "s2" }]);
    t.controller.onRoomCommand({ kind: "room-deck", seat: "s1", deck: DECK });
    t.controller.onRoomCommand({ kind: "room-deck", seat: "s2", deck: DECK });
    expect(socket.sent.filter((m) => m.kind === "seat-deck")).toEqual([
      { v: 1, ch: "room", kind: "seat-deck", seat: "s1", deck: DECK },
      { v: 1, ch: "room", kind: "seat-deck", seat: "s2", deck: DECK },
    ]);
  });

  it("tells only the holder why their deck was refused, until they change it", async () => {
    const seats = [
      { id: "s1", holder: "me", deck: SUMMARY },
      { id: "s2", holder: "host1", deck: SUMMARY },
    ];
    const { t, socket } = await inLobby("guest", seats);
    socket.receive({ v: 1, ch: "room", kind: "deck-refused", seat: "s1", code: "illegal", reason: "28 of 40 cards." });
    expect(t.last().seats[0]!.deckProblem).toEqual({ code: "illegal", reason: "28 of 40 cards." });
    expect(t.last().seats[1]!.deckProblem).toBeNull();
    // The deck changed in the lobby: the old verdict no longer applies.
    socket.receive(lobbyMessage([{ ...seats[0]!, deck: { ...SUMMARY, cards: 41 } }, seats[1]!]));
    expect(t.last().seats[0]!.deckProblem).toBeNull();
    // Refused again, then I choose again (even the same list): the problem goes at once.
    socket.receive({ v: 1, ch: "room", kind: "deck-refused", seat: "s1", code: "mod-version", reason: "Version." });
    expect(t.last().seats[0]!.deckProblem).toMatchObject({ code: "mod-version" });
    t.controller.onRoomCommand({ kind: "room-deck", seat: "s1", deck: DECK });
    expect(t.last().seats[0]!.deckProblem).toBeNull();
  });

  it("gives the host the full lists for its Start, and keeps them out of the state", async () => {
    const { t, socket } = await inLobby("host", [{ id: "s1", deck: SUMMARY }]);
    t.controller.onRoomCommand({ kind: "room-decks-request", id: 7 });
    expect(socket.kinds.slice(-2)).toEqual(["room:seat-facts-request", "room:seat-decks-request"]);
    // A host preset on a free seat: nobody to ask, so the lists go straight to Start.
    const entries = [{ seat: "s1", preset: true, deck: DECK }];
    socket.receive({ v: 1, ch: "room", kind: "seat-decks", decks: entries });
    await flush();
    expect(t.answers).toEqual([{ id: 7, decks: entries }]);
    expect(JSON.stringify(t.states)).not.toContain("01010");
  });

  describe("each holder's previous game at Start (Git Gud, Q48)", () => {
    const SEATS = [
      { id: "s1", holder: "me", deck: SUMMARY },
      { id: "s2", holder: "g1", deck: SUMMARY },
    ];
    const entry = (seat: string, holder: string, fact: object = {}) => ({
      seat,
      holder,
      preset: false,
      deck: DECK,
      ...fact,
    });
    const decks = (list: object[]) => ({ v: 1, ch: "room", kind: "seat-decks", decks: list });
    const asks = (socket: FakeSocket) => socket.sent.filter((m) => m.kind === "seat-facts-request");
    const pollTimer = (t: ReturnType<typeof setup>) => t.timers.filter((x) => x.live && x.ms === 250).at(-1);
    /** g1, a guest holding s2, is in the room. */
    const withGuest = (socket: FakeSocket) =>
      socket.receive({
        v: 1,
        ch: "room",
        kind: "roster",
        participants: [
          { id: "me", role: "host", name: "Me", build: BUILD },
          { id: "g1", role: "watcher", name: "Gee", build: BUILD },
        ],
        watchers: 0,
      });

    it("answers the host's ask with my history read now, for every seat I hold, never from memory", async () => {
      let won = false;
      const reads = vi.fn(async () => won);
      const { socket } = await inLobby(
        "guest",
        [
          { id: "s1", holder: "me", deck: SUMMARY },
          { id: "s2", holder: "me", deck: SUMMARY },
          { id: "s3", holder: "host1", deck: SUMMARY },
        ],
        { previousGameWon: reads },
      );
      await flush();
      // Nothing is said until the host asks.
      expect(reads).not.toHaveBeenCalled();
      const facts = () => socket.sent.filter((m) => m.kind === "seat-fact");
      socket.receive({ v: 1, ch: "room", kind: "fact-request", req: 5 });
      await flush();
      expect(facts()).toEqual([
        { v: 1, ch: "room", kind: "seat-fact", seat: "s1", won: false, req: 5 },
        { v: 1, ch: "room", kind: "seat-fact", seat: "s2", won: false, req: 5 },
      ]);
      // A game finished since: the next ask reads it afresh.
      won = true;
      socket.receive({ v: 1, ch: "room", kind: "fact-request", req: 6 });
      await flush();
      expect(
        facts()
          .slice(2)
          .map((m) => [m.seat, m.won, m.req]),
      ).toEqual([
        ["s1", true, 6],
        ["s2", true, 6],
      ]);
    });

    it("says nothing when my read fails, and answers the next ask once it works", async () => {
      let fail = true;
      const { socket } = await inLobby("guest", [{ id: "s1", holder: "me", deck: SUMMARY }], {
        previousGameWon: async () => {
          if (fail) throw new Error("idb");
          return true;
        },
      });
      const facts = () => socket.sent.filter((m) => m.kind === "seat-fact");
      socket.receive({ v: 1, ch: "room", kind: "fact-request", req: 1 });
      await flush();
      expect(facts()).toEqual([]);
      fail = false;
      socket.receive({ v: 1, ch: "room", kind: "fact-request", req: 2 });
      await flush();
      expect(facts()).toEqual([{ v: 1, ch: "room", kind: "seat-fact", seat: "s1", won: true, req: 2 }]);
    });

    it("answers for the seats I hold after a reconnect, as the new lobby lists them", async () => {
      const { t, socket } = await inLobby("guest", [{ id: "s1", holder: "me", deck: SUMMARY }], {
        previousGameWon: async () => true,
      });
      socket.closeWith(1006);
      t.timers
        .filter((x) => x.live)
        .at(-1)!
        .run();
      const second = FakeSocket.all[1]!;
      second.welcome("watcher");
      second.receive(
        lobbyMessage([
          { id: "s1", holder: "host1" },
          { id: "s2", holder: "me", deck: SUMMARY },
        ]),
      );
      second.receive({ v: 1, ch: "room", kind: "fact-request", req: 3 });
      await flush();
      expect(second.sent.filter((m) => m.kind === "seat-fact")).toEqual([
        { v: 1, ch: "room", kind: "seat-fact", seat: "s2", won: true, req: 3 },
      ]);
    });

    it("waits for the other holders to answer this ask, and puts my own history on my seats", async () => {
      const { t, socket } = await inLobby("host", SEATS, { previousGameWon: async () => true, now: () => 1000 });
      withGuest(socket);
      t.controller.onRoomCommand({ kind: "room-decks-request", id: 3 });
      expect(asks(socket)).toEqual([{ v: 1, ch: "room", kind: "seat-facts-request", req: 1000 }]);
      // g1 has not answered yet: Start looks again rather than taking the room's old word.
      socket.receive(decks([entry("s1", "me"), entry("s2", "g1", { wonPreviousGame: true, factReq: 999 })]));
      await flush();
      expect(t.answers).toEqual([]);
      pollTimer(t)!.run();
      await flush();
      expect(socket.kinds.at(-1)).toBe("room:seat-decks-request");
      socket.receive(decks([entry("s1", "me"), entry("s2", "g1", { wonPreviousGame: false, factReq: 1000 })]));
      await flush();
      expect(t.answers).toEqual([
        {
          id: 3,
          decks: [
            entry("s1", "me", { wonPreviousGame: true }),
            entry("s2", "g1", { wonPreviousGame: false, factReq: 1000 }),
          ],
        },
      ]);
    });

    it("gives up on a holder who does not answer in time, and drops what they said before", async () => {
      let clock = 1000;
      const { t, socket } = await inLobby("host", SEATS, { now: () => clock });
      withGuest(socket);
      t.controller.onRoomCommand({ kind: "room-decks-request", id: 4 });
      socket.receive(decks([entry("s1", "me"), entry("s2", "g1", { wonPreviousGame: true, factReq: 999 })]));
      await flush();
      clock += 3000;
      pollTimer(t)!.run();
      await flush();
      socket.receive(decks([entry("s1", "me"), entry("s2", "g1", { wonPreviousGame: true, factReq: 999 })]));
      await flush();
      // Their win was from before: it might be stale, so Start reads "did not win" (Q48's default).
      expect(t.answers).toEqual([{ id: 4, decks: [entry("s1", "me"), entry("s2", "g1", { factReq: 999 })] }]);
    });

    it("keeps the decks it has when a look again goes unanswered", async () => {
      let clock = 1000;
      const { t, socket } = await inLobby("host", SEATS, { now: () => clock });
      withGuest(socket);
      t.controller.onRoomCommand({ kind: "room-decks-request", id: 5 });
      socket.receive(decks([entry("s1", "me"), entry("s2", "g1")]));
      await flush();
      pollTimer(t)!.run();
      await flush();
      clock += 3000;
      // The second fetch times out.
      t.timers
        .filter((x) => x.live)
        .at(-1)!
        .run();
      await flush();
      expect(t.answers).toEqual([{ id: 5, decks: [entry("s1", "me"), entry("s2", "g1")] }]);
    });

    it('does not wait for a holder who is not in the room: they read "did not win"', async () => {
      const { t, socket } = await inLobby("host", SEATS, { now: () => 1000 });
      t.controller.onRoomCommand({ kind: "room-decks-request", id: 6 });
      socket.receive(decks([entry("s1", "me"), entry("s2", "g1", { wonPreviousGame: true, factReq: 999 })]));
      await flush();
      expect(t.answers).toEqual([{ id: 6, decks: [entry("s1", "me"), entry("s2", "g1", { factReq: 999 })] }]);
    });

    it("asks with a higher number each Start, so a slow answer to an earlier Start never passes", async () => {
      const { t, socket } = await inLobby("host", [{ id: "s1", deck: SUMMARY }], { now: () => 1000 });
      t.controller.onRoomCommand({ kind: "room-decks-request", id: 1 });
      socket.receive(decks([{ seat: "s1", preset: true, deck: DECK }]));
      await flush();
      t.controller.onRoomCommand({ kind: "room-decks-request", id: 2 });
      expect(asks(socket).map((m) => m.req)).toEqual([1000, 1001]);
    });
  });

  it("answers null when the room never answers, and for a guest, and sends nothing for a guest", async () => {
    const host = await inLobby("host", [{ id: "s1" }]);
    host.t.controller.onRoomCommand({ kind: "room-decks-request", id: 1 });
    const timer = host.t.timers.filter((x) => x.live).at(-1)!;
    timer.run();
    await flush();
    expect(host.t.answers).toEqual([{ id: 1, decks: null }]);
    const guest = await inLobby("guest", [{ id: "s1" }]);
    guest.t.controller.onRoomCommand({ kind: "room-decks-request", id: 2 });
    await flush();
    expect(guest.t.answers).toEqual([{ id: 2, decks: null }]);
    expect(guest.socket.kinds).not.toContain("room:seat-decks-request");
    // A guest never acts on a decks message either (the room only ever sends it to the host).
    guest.socket.receive({ v: 1, ch: "room", kind: "seat-decks", decks: [] });
    expect(guest.t.answers).toHaveLength(1);
  });

  it("sends deck-refused only from the host", async () => {
    const host = await inLobby("host", [{ id: "s1" }]);
    host.t.controller.onRoomCommand({ kind: "room-deck-refuse", seat: "s1", code: "no-deck", reason: "None." });
    expect(host.socket.sent.at(-1)).toEqual({
      v: 1,
      ch: "room",
      kind: "deck-refused",
      seat: "s1",
      code: "no-deck",
      reason: "None.",
    });
    const guest = await inLobby("guest", [{ id: "s1" }]);
    guest.t.controller.onRoomCommand({ kind: "room-deck-refuse", seat: "s1", code: "no-deck", reason: "None." });
    expect(guest.socket.kinds).not.toContain("room:deck-refused");
  });
});

describe("closing and resuming a lobby room (#901 review)", () => {
  it("a host who confirms closing asks the room to close for everyone; a plain leave and a guest do not", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host");
    t.controller.onRoomCommand({ kind: "room-leave", closeRoom: true });
    expect(socket.kinds).toContain("room:room-close");
    expect(t.last().role).toBe("none");

    const plain = setup();
    plain.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const s2 = FakeSocket.all[0]!;
    s2.welcome("host");
    plain.controller.onRoomCommand({ kind: "room-leave" });
    expect(s2.kinds).not.toContain("room:room-close");

    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const s3 = FakeSocket.all[0]!;
    s3.welcome("watcher");
    guest.controller.onRoomCommand({ kind: "room-leave", closeRoom: true });
    expect(s3.kinds).not.toContain("room:room-close");
  });

  it("a host who closes mid-game has sent every command before the close, so guests hold the whole log (#904)", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(2), count: 2 });
    // Close room pressed right after a move: a streaming game sends each command as it lands, so the move is already on the
    // socket, ahead of the close.
    t.controller.onRoomCommand({ kind: "room-leave", closeRoom: true });
    const game = socket.kinds.filter((k) => k.startsWith("game:") || k === "room:room-close");
    expect(game[game.length - 1]).toBe("room:room-close");
    const sent = socket.sent.filter((m) => m.kind === "commands").flatMap((m) => m["commands"] as unknown[]);
    expect(sent).toEqual([cmd(1), cmd(2)]);
  });

  it("shows a room the host closed as closed-host", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive({ v: 1, ch: "room", kind: "closed", reason: "host" });
    expect(t.last()).toMatchObject({ connection: "ended", problem: "closed-host" });
  });

  describe("a guest's game when the room closes under it (#904)", () => {
    const game = (commands: unknown[] = [{ type: "a" }, { type: "b" }], extra: object = {}) => ({
      v: 1,
      ch: "game",
      kind: "log",
      table: "t1",
      header: { h: 1 },
      commands,
      checksums: {},
      ...extra,
    });
    const guest = async () => {
      const t = setup();
      t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
      await flush();
      const socket = FakeSocket.all[0]!;
      socket.welcome("watcher", { commands: 2, ended: false, hasHeader: true });
      return { t, socket };
    };

    it("hands over the header and every command it holds, ahead of the ended state", async () => {
      const { t, socket } = await guest();
      socket.receive(game());
      socket.receive({ v: 1, ch: "game", kind: "commands", table: "t1", from: 2, commands: [{ type: "c" }] });
      const before = t.states.length;
      socket.receive({ v: 1, ch: "room", kind: "closed", reason: "host" });
      expect(t.salvaged).toEqual([{ header: { h: 1 }, commands: [{ type: "a" }, { type: "b" }, { type: "c" }] }]);
      expect(t.states.length).toBeGreaterThan(before);
      expect(t.last()).toMatchObject({ connection: "ended", problem: "closed-host" });
    });

    it.each([
      ["admin", "closed-admin"],
      ["removed", "removed"],
    ])("a room closed with %s by the server's admin hands it over too", async (reason, problem) => {
      const { t, socket } = await guest();
      socket.receive(game());
      socket.receive({ v: 1, ch: "room", kind: "closed", reason });
      expect(t.salvaged).toHaveLength(1);
      expect(t.last()).toMatchObject({ connection: "ended", problem });
    });

    it.each([
      ["server", "blocked"],
      ["room", "blocked-room"],
    ])("a player blocked from the %s keeps the game, and is not tried again", async (reason, problem) => {
      const { t, socket } = await guest();
      socket.receive(game());
      socket.onclose?.({ code: 4403, reason });
      expect(t.salvaged).toHaveLength(1);
      expect(t.last()).toMatchObject({ connection: "ended", problem });
      expect(t.timers.filter((timer) => timer.live)).toEqual([]);
    });

    it("hands over nothing when the game is over, still arriving, or there was none", async () => {
      const over = await guest();
      over.socket.receive(game());
      over.socket.receive({ v: 1, ch: "game", kind: "end", table: "t1", outcome: { won: true } });
      over.socket.receive({ v: 1, ch: "room", kind: "closed", reason: "host" });
      expect(over.t.salvaged).toEqual([]);

      const arriving = await guest();
      arriving.socket.receive(game([{ type: "a" }], { total: 3 }));
      arriving.socket.receive({ v: 1, ch: "room", kind: "closed", reason: "idle" });
      expect(arriving.t.salvaged).toEqual([]);

      const none = await guest();
      none.socket.receive({ v: 1, ch: "room", kind: "closed", reason: "host" });
      expect(none.t.salvaged).toEqual([]);
    });

    it("a guest leaving by itself keeps nothing, and a host is never handed one", async () => {
      const { t, socket } = await guest();
      socket.receive(game());
      t.controller.onRoomCommand({ kind: "room-leave" });
      expect(t.salvaged).toEqual([]);

      const host = setup();
      host.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
      await flush();
      FakeSocket.all[0]!.welcome("host");
      FakeSocket.all[0]!.receive({ v: 1, ch: "room", kind: "closed", reason: "host" });
      expect(host.salvaged).toEqual([]);
    });
  });

  it("a resumed host presents its own stored seat tokens in the hello", async () => {
    FakeSocket.all = [];
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({ roomId: "room00000001", tokens: { s1: "S".repeat(32) }, savedAt: Date.now() });
    const session = new RoomSession("host", "Hosty", {
      syncUrl: "https://sync.example",
      linkBase: "https://web.example/",
      build: BUILD,
      seatStore,
      onState: () => undefined,
      socket: {
        WebSocket: FakeSocket,
        setTimer: () => ({}),
        clearTimer: () => undefined,
        random: () => 0.5,
      },
    });
    session.resumeHost("room00000001", "h".repeat(32), "ABC234");
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.open();
    expect(socket.hello).toMatchObject({ token: "h".repeat(32), seatTokens: ["S".repeat(32)] });
  });

  it("a resumed host in a room active for more than 12 hours still presents its seat tokens", async () => {
    FakeSocket.all = [];
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({
      roomId: "room00000001",
      tokens: { s1: "S".repeat(32) },
      savedAt: Date.now() - 13 * 60 * 60 * 1000,
    });
    const session = new RoomSession("host", "Hosty", {
      syncUrl: "https://sync.example",
      linkBase: "https://web.example/",
      build: BUILD,
      seatStore,
      onState: () => undefined,
      socket: { WebSocket: FakeSocket, setTimer: () => ({}), clearTimer: () => undefined, random: () => 0.5 },
    });
    session.resumeHost("room00000001", "h".repeat(32), "ABC234");
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.open();
    expect(socket.hello).toMatchObject({ seatTokens: ["S".repeat(32)] });
  });
});

describe("live chat count and the host's setup step (issue #880)", () => {
  it("counts only chat lines that arrive live, never the backlog", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    socket.receive({ v: 1, ch: "chat", kind: "backlog", lines: [{ from: "host1", text: "old", at: 1 }] });
    expect(t.last().chatLive).toBe(0);
    socket.receive({ v: 1, ch: "chat", kind: "said", from: "host1", name: "Hosty", text: "new", at: 2 });
    expect(t.last().chatLive).toBe(1);
    expect(t.last().chat).toHaveLength(2);
    expect(unreadChatCount(t.last(), 0)).toBe(1);
    // Its server's admin takes the new line out: the older one, long read, is not unread for it.
    socket.receive({ v: 1, ch: "chat", kind: "backlog", lines: [{ from: "host1", text: "old", at: 1 }] });
    expect(unreadChatCount(t.last(), 0)).toBe(0);
  });

  it("a host sends its setup step to the room, a guest never does", async () => {
    const host = setup();
    host.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const hostSocket = FakeSocket.all[0]!;
    hostSocket.welcome("host");
    host.controller.onRoomCommand({ kind: "room-activity", step: "table", scenario: "Rhino" });
    expect(hostSocket.sent.at(-1)).toMatchObject({
      ch: "room",
      kind: "host-activity",
      step: "table",
      scenario: "Rhino",
    });
    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const guestSocket = FakeSocket.all.at(-1)!;
    guestSocket.welcome("watcher");
    const before = guestSocket.sent.length;
    guest.controller.onRoomCommand({ kind: "room-activity", step: "scenario" });
    expect(guestSocket.sent).toHaveLength(before);
  });

  it("shows the host's step to a guest, clears it on idle, and forgets it when the socket drops", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    expect(t.last().hostActivity).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "host-activity", step: "table", scenario: "Rhino" });
    expect(t.last().hostActivity).toEqual({ step: "table", scenario: "Rhino" });
    socket.receive({ v: 1, ch: "room", kind: "host-activity", step: "idle" });
    expect(t.last().hostActivity).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "host-activity", step: "decks" });
    socket.closeWith(1006);
    expect(t.last().hostActivity).toBeNull();
  });
  it("a host sends its villain phase cursor to the room, a guest never does", async () => {
    const host = setup();
    host.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const hostSocket = FakeSocket.all[0]!;
    hostSocket.welcome("host");
    host.controller.onRoomCommand({ kind: "room-villain-cursor", key: "2", at: 3, state: "playing" });
    expect(hostSocket.sent.at(-1)).toMatchObject({
      ch: "room",
      kind: "villain-cursor",
      table: "t1",
      key: "2",
      at: 3,
      state: "playing",
    });
    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const guestSocket = FakeSocket.all.at(-1)!;
    guestSocket.welcome("watcher");
    const before = guestSocket.sent.length;
    guest.controller.onRoomCommand({ kind: "room-villain-cursor", key: "2", at: 3, state: "playing" });
    expect(guestSocket.sent).toHaveLength(before);
  });

  it("shows the host's villain phase cursor to a guest, clears it on none, and forgets it when the socket drops", async () => {
    const t = setup();
    t.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all[0]!;
    socket.welcome("watcher");
    expect(t.last().villainCursor).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "villain-cursor", table: "t1", key: "2", at: 4, state: "playing" });
    expect(t.last().villainCursor).toEqual({ key: "2", at: 4, state: "playing" });
    socket.receive({ v: 1, ch: "room", kind: "villain-cursor", table: "t1", key: "-", at: 0, state: "none" });
    expect(t.last().villainCursor).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "villain-cursor", table: "t1", key: "2", at: 5, state: "closed" });
    // Another table's cursor is not this table's.
    socket.receive({ v: 1, ch: "room", kind: "villain-cursor", table: "t2", key: "9", at: 1, state: "playing" });
    expect(t.last().villainCursor).toEqual({ key: "2", at: 5, state: "closed" });
    socket.closeWith(1006);
    expect(t.last().villainCursor).toBeNull();
  });

  it("carries the host's table plan into the state, clears it on null and on a dropped socket, and ignores guests sending one", async () => {
    const plan = { scenarioId: "rhino", modularSetIds: ["bomb_scare"], difficulty: "expert" as const, heroicLevel: 2 };
    const host = setup();
    host.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const hostSocket = FakeSocket.all[0]!;
    hostSocket.welcome("host");
    host.controller.onRoomCommand({ kind: "room-table-plan", plan });
    expect(hostSocket.sent.at(-1)).toEqual({ v: 1, ch: "room", kind: "table-plan", plan });

    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all.at(-1)!;
    socket.welcome("watcher");
    expect(guest.last().tablePlan).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "table-plan", plan });
    expect(guest.last().tablePlan).toEqual(plan);
    socket.receive({ v: 1, ch: "room", kind: "table-plan", plan: null });
    expect(guest.last().tablePlan).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "table-plan", plan });
    socket.closeWith(1006);
    expect(guest.last().tablePlan).toBeNull();
    const before = socket.sent.length;
    guest.controller.onRoomCommand({ kind: "room-table-plan", plan });
    expect(socket.sent).toHaveLength(before);
  });
});

describe("the campaign copy", () => {
  it("is sent by the host only, carried into the state, kept across a drop and cleared with the room's campaign", async () => {
    const host = setup();
    host.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const hostSocket = FakeSocket.all[0]!;
    hostSocket.welcome("host");
    host.controller.onRoomCommand({ kind: "room-campaign-copy", runId: "r1", rev: 2, record: "{}" });
    expect(hostSocket.sent.at(-1)).toEqual({
      v: 1,
      ch: "room",
      kind: "campaign-copy",
      runId: "r1",
      rev: 2,
      record: "{}",
    });

    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all.at(-1)!;
    socket.welcome("watcher");
    expect(guest.last().campaignCopy).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "campaign-copy", runId: "r1", rev: 3, record: "three" });
    expect(guest.last().campaignCopy).toEqual({ runId: "r1", rev: 3, record: "three" });
    socket.receive({ v: 1, ch: "room", kind: "campaign-copy", runId: "r1", rev: 2, record: "two" });
    expect(guest.last().campaignCopy).toEqual({ runId: "r1", rev: 3, record: "three" });
    socket.closeWith(1006);
    expect(guest.last().campaignCopy).toEqual({ runId: "r1", rev: 3, record: "three" });
    // A reconnect after the host swapped runs: the new run's low rev replaces the old run's high one.
    socket.receive({ v: 1, ch: "room", kind: "campaign-copy", runId: "r2", rev: 1, record: "b" });
    expect(guest.last().campaignCopy).toEqual({ runId: "r2", rev: 1, record: "b" });
    const before = socket.sent.length;
    guest.controller.onRoomCommand({ kind: "room-campaign-copy", runId: "r1", rev: 4, record: "mine" });
    expect(socket.sent).toHaveLength(before);
  });
});

describe("the between-scenarios messages", () => {
  const between = {
    runId: "r1",
    rev: 2,
    step: "aftermath" as const,
    prompts: [{ key: "k", options: ["a"] }],
    proposals: [],
    locked: [],
    seats: [{ seatNumber: 1, seat: "h1" }],
  };

  it("the host sends the state and results; a guest's requests carry its own ref; neither sends the other's", async () => {
    const host = setup();
    host.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const hostSocket = FakeSocket.all[0]!;
    hostSocket.welcome("host");
    host.controller.onRoomCommand({ kind: "room-campaign-between", ...between });
    expect(hostSocket.sent.at(-1)).toEqual({ v: 1, ch: "room", kind: "campaign-between", ...between });
    host.controller.onRoomCommand({
      kind: "room-campaign-result",
      runId: "r1",
      rev: 2,
      ref: 4,
      seat: "h2",
      to: "p1",
      refused: "stale",
    });
    expect(hostSocket.sent.at(-1)).toEqual({
      v: 1,
      ch: "room",
      kind: "campaign-result",
      runId: "r1",
      rev: 2,
      ref: 4,
      seat: "h2",
      to: "p1",
      refused: "stale",
    });
    const sent = hostSocket.sent.length;
    host.controller.onRoomCommand({
      kind: "room-campaign-answer",
      runId: "r1",
      rev: 2,
      ref: 1,
      key: "k",
      picked: ["a"],
    });
    expect(hostSocket.sent).toHaveLength(sent);
    // The relayed guest requests reach the host as events, never as state.
    const relayed = {
      v: 1,
      ch: "room",
      kind: "campaign-mark",
      runId: "r1",
      rev: 2,
      ref: 3,
      seat: "h2",
      proposalKey: "p",
      mark: "fine",
    };
    hostSocket.receive(relayed);
    expect(host.campaign).toEqual([relayed]);

    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all.at(-1)!;
    socket.welcome("watcher");
    guest.controller.onRoomCommand({
      kind: "room-campaign-answer",
      runId: "r1",
      rev: 2,
      ref: 1,
      key: "k",
      picked: ["a"],
    });
    expect(socket.sent.at(-1)).toEqual({
      v: 1,
      ch: "room",
      kind: "campaign-answer",
      runId: "r1",
      rev: 2,
      ref: 1,
      key: "k",
      picked: ["a"],
    });
    const before = socket.sent.length;
    guest.controller.onRoomCommand({ kind: "room-campaign-between", ...between });
    guest.controller.onRoomCommand({ kind: "room-campaign-result", runId: "r1", rev: 2, ref: 1, seat: "h1", to: "p1" });
    expect(socket.sent).toHaveLength(before);
    const result = { v: 1, ch: "room", kind: "campaign-result", runId: "r1", rev: 2, ref: 1, seat: "h1", to: "p1" };
    socket.receive(result);
    expect(guest.campaign).toEqual([result]);
  });

  it("the latest state is carried into the room state, kept across a drop, and cleared with the room's campaign", async () => {
    const guest = setup();
    guest.controller.onRoomCommand({ kind: "room-join", target: "ABC234", name: "G" });
    await flush();
    const socket = FakeSocket.all.at(-1)!;
    socket.welcome("watcher");
    expect(guest.last().campaignBetween).toBeNull();
    socket.receive({ v: 1, ch: "room", kind: "campaign-between", ...between, rev: 3 });
    expect(guest.last().campaignBetween).toMatchObject({ runId: "r1", rev: 3, step: "aftermath", locked: [] });
    // A lower rev of the same run is older; an equal one replaces (the state changes many times within a rev).
    socket.receive({ v: 1, ch: "room", kind: "campaign-between", ...between, rev: 2, step: "edit" });
    expect(guest.last().campaignBetween?.rev).toBe(3);
    socket.receive({ v: 1, ch: "room", kind: "campaign-between", ...between, rev: 3, step: "briefing" });
    expect(guest.last().campaignBetween?.step).toBe("briefing");
    // A state that is not shaped like one is dropped, not shown.
    socket.receive({ v: 1, ch: "room", kind: "campaign-between", ...between, rev: 9, prompts: [{ nope: true }] });
    expect(guest.last().campaignBetween?.rev).toBe(3);
    socket.closeWith(1006);
    expect(guest.last().campaignBetween?.step).toBe("briefing");
    // Another run replaces it whatever its rev.
    socket.receive({ v: 1, ch: "room", kind: "campaign-between", ...between, runId: "r2", rev: 1 });
    expect(guest.last().campaignBetween).toMatchObject({ runId: "r2", rev: 1 });
    // A lobby that names no campaign holds none.
    socket.receive(lobbyMessage());
    expect(guest.last().campaignBetween).toBeNull();
  });
});

describe("rejoining the room in the address after a reload", () => {
  it("a hosted lobby room is saved under its code, with no game", async () => {
    const store = new MemoryRoomStore();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(await store.load("room:ABC234")).toMatchObject({
      roomId: "room00000001",
      hostToken: "h".repeat(32),
      code: "ABC234",
      name: "Hosty",
    });
  });

  it("a reloaded host comes back to the same room with its host token", async () => {
    const store = new MemoryRoomStore();
    const first = setup({ store });
    first.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    // The page reloads: a new worker, the same IndexedDB.
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "abc-234", name: "Hosty" });
    await flush();
    expect(t.createRoom).not.toHaveBeenCalled();
    expect(t.resolveRoomCode).not.toHaveBeenCalled();
    const socket = FakeSocket.all[0]!;
    expect(socket.url).toBe("wss://sync.example/room/room00000001/ws");
    socket.open();
    expect(socket.hello).toMatchObject({ name: "Hosty", token: "h".repeat(32) });
    expect(t.last()).toMatchObject({ role: "host", code: "ABC234" });
  });

  it("a guest with no host record rejoins by code with its stored seat tokens", async () => {
    const seatStore = new MemorySeatTokenStore();
    await seatStore.save({ roomId: "room00000002", tokens: { s1: "T".repeat(32) }, savedAt: Date.now() });
    const t = setup({ seatStore, store: new MemoryRoomStore() });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Guesty" });
    await flush();
    expect(t.resolveRoomCode.mock.calls[0]![1]).toBe("ABC234");
    const socket = FakeSocket.all[0]!;
    socket.open();
    expect(socket.hello).toMatchObject({ name: "Guesty", seatTokens: ["T".repeat(32)] });
    socket.welcome("watcher", { commands: 0, ended: false, hasHeader: false });
    socket.receive(lobbyMessage([{ id: "s1", label: "Spider-Man", holder: "me" }]));
    expect(t.last()).toMatchObject({ role: "guest", mySeats: ["s1"] });
  });

  it("a host room that is gone ends the session and drops its record", async () => {
    const store = new MemoryRoomStore();
    const hosted = setup({ store });
    hosted.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    t.resolveRoomCode.mockResolvedValueOnce({ ok: false as never, failure: "not-found" } as never);
    FakeSocket.all[0]!.closeWith(1011);
    await flush();
    // The host token is no use; as a guest the code is not found either.
    expect(t.last()).toMatchObject({ connection: "ended", problem: "not-found" });
    expect(await store.load("room:ABC234")).toBeNull();
  });

  it("asks for a name first: no name ends with no-name and opens nothing", async () => {
    const t = setup({ store: new MemoryRoomStore() });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: " " });
    await flush();
    expect(t.last()).toMatchObject({ connection: "ended", problem: "no-name" });
    expect(FakeSocket.all).toHaveLength(0);
  });

  it("a stale host record (past the room idle limit) is dropped and the code is joined as a guest", async () => {
    const store = new MemoryRoomStore();
    await store.save({
      gameKey: "room:ABC234",
      roomId: "room00000001",
      hostToken: "h".repeat(32),
      createdAt: 0,
      code: "ABC234",
    });
    const t = setup({ store, now: () => 13 * 60 * 60 * 1000 });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    expect(await store.load("room:ABC234")).toBeNull();
    expect(t.resolveRoomCode).toHaveBeenCalled();
  });

  it("a host leaving drops its lobby record", async () => {
    const store = new MemoryRoomStore();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    t.controller.onRoomCommand({ kind: "room-leave", closeRoom: true });
    await flush();
    expect(await store.load("room:ABC234")).toBeNull();
  });
});

describe("a host reloading in the middle of its room's game", () => {
  it("saves the game in progress on the room's code record, and drops it when the game leaves the room", async () => {
    const store = new MemoryRoomStore();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    expect(store.records.get("room:ABC234")).toMatchObject({ liveGameKey: "g1", hostToken: "h".repeat(32) });
    t.controller.onGameMessage({ kind: "none" });
    await flush();
    expect(store.records.get("room:ABC234")?.liveGameKey).toBeUndefined();
    expect(store.records.get("room:ABC234")?.hostToken).toBe("h".repeat(32));
  });

  it("a rejoin names the save to resume, before the room answers, and the resumed game reattaches to the same room", async () => {
    const store = new MemoryRoomStore();
    const first = setup({ store });
    first.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    first.controller.onGameMessage(gameMessage("g1", "room00000001"));
    first.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();

    // The page reloads: a new worker over the same storage.
    const resumed: string[] = [];
    const t = setup({ store, onResumeGame: (id) => resumed.push(id) });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    expect(resumed).toEqual(["g1"]);
    // The save is then resumed: its game message joins the rejoined room as the host, with no second room.
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    expect(t.createRoom).not.toHaveBeenCalled();
    expect(FakeSocket.all.filter((s) => s.url.includes("room00000001"))).toHaveLength(1);
    FakeSocket.all[0]!.open();
    expect(FakeSocket.all[0]!.hello).toMatchObject({ name: "Hosty", token: "h".repeat(32) });
    expect(store.records.get("g1")).toMatchObject({ roomId: "room00000001", code: "ABC234" });
  });

  it("a rejoin in the lobby, with no game in progress, names no save", async () => {
    const store = new MemoryRoomStore();
    const first = setup({ store });
    first.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const resumed: string[] = [];
    const t = setup({ store, onResumeGame: (id) => resumed.push(id) });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    expect(resumed).toEqual([]);
  });
});

describe("review fixes for the reload rejoin", () => {
  it("another tab taking the host socket (replaced) leaves the saved records for that tab", async () => {
    const store = new MemoryRoomStore();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    t.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    expect(store.records.has("g1")).toBe(true);
    FakeSocket.all[0]!.closeWith(4000);
    await flush();
    expect(t.last()).toMatchObject({ connection: "ended", problem: "replaced" });
    expect(store.records.has("room:ABC234")).toBe(true);
    expect(store.records.has("g1")).toBe(true);
  });

  it("a host token the room no longer knows falls back to joining the code as a guest", async () => {
    const store = new MemoryRoomStore();
    const first = setup({ store });
    first.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    const t = setup({ store });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.closeWith(1011);
    await flush();
    expect(t.resolveRoomCode).toHaveBeenCalled();
    expect(t.last().role).toBe("guest");
    expect(store.records.has("room:ABC234")).toBe(false);
  });

  it("host activity in the lobby refreshes the record stamp, at most once a minute", async () => {
    const store = new MemoryRoomStore();
    let at = 1_000;
    const t = setup({ store, now: () => at });
    t.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(store.records.get("room:ABC234")?.lastActiveAt).toBe(1_000);
    at = 30_000;
    t.controller.onRoomCommand({ kind: "room-say", text: "hi" });
    await flush();
    expect(store.records.get("room:ABC234")?.lastActiveAt).toBe(1_000);
    at = 90_000;
    t.controller.onRoomCommand({ kind: "room-say", text: "hi again" });
    await flush();
    expect(store.records.get("room:ABC234")?.lastActiveAt).toBe(90_000);
  });
});

describe("giving up a mid-game rejoin", () => {
  async function hostedGame() {
    const store = new MemoryRoomStore();
    const first = setup({ store });
    first.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    first.controller.onGameMessage(gameMessage("g1", "room00000001"));
    first.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();
    expect(store.records.get("room:ABC234")?.liveGameKey).toBe("g1");
    return store;
  }

  it("Cancel before the save finishes loading: the save later never reattaches, and both records are gone", async () => {
    const store = await hostedGame();
    const t = setup({ store, onResumeGame: () => undefined });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    const sockets = FakeSocket.all.length;
    t.controller.onRoomCommand({ kind: "room-leave" });
    await flush();
    expect(store.records.has("room:ABC234")).toBe(false);
    expect(store.records.has("g1")).toBe(false);
    // The save finishes loading after the player left: nothing connects, no room is made, no session is back.
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    await flush();
    expect(FakeSocket.all).toHaveLength(sockets);
    expect(t.createRoom).not.toHaveBeenCalled();
    expect(t.last().role).toBe("none");
  });

  it("Cancel after the game reattached: the leave drops the room record, the game record and the lobby record", async () => {
    const store = await hostedGame();
    const t = setup({ store, onResumeGame: () => undefined });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    expect(store.records.get("g1")?.code).toBe("ABC234");
    t.controller.onRoomCommand({ kind: "room-leave" });
    await flush();
    await flush();
    expect(store.records.has("room:ABC234")).toBe(false);
    expect(store.records.has("g1")).toBe(false);
  });
});

describe("a rejected host token during a mid-game rejoin", () => {
  it("falls back to a guest, and the save that loads meanwhile never reattaches as host", async () => {
    const store = new MemoryRoomStore();
    const first = setup({ store });
    first.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    FakeSocket.all[0]!.welcome("host", { commands: 0, ended: false, hasHeader: false });
    first.controller.onGameMessage(gameMessage("g1", "room00000001"));
    first.controller.onGameMessage({ kind: "command", gameKey: "g1", command: cmd(1), count: 1 });
    await flush();

    const named: string[] = [];
    const t = setup({ store, onResumeGame: (id) => named.push(id) });
    t.controller.onRoomCommand({ kind: "room-rejoin", code: "ABC234", name: "Hosty" });
    await flush();
    // The save is named before the room answers; the host welcome is slow, then the room rejects the token (gone).
    expect(named).toEqual(["g1"]);
    expect(t.last()).toMatchObject({ role: "host", connection: "connecting" });
    FakeSocket.all[0]!.closeWith(1011);
    await flush();
    expect(t.last().role).toBe("guest");
    // The local save finishes loading only now: it must not reconnect as the host of the room that refused it.
    const sockets = FakeSocket.all.length;
    t.controller.onGameMessage(gameMessage("g1", "room00000001"));
    await flush();
    await flush();
    expect(t.last().role).toBe("guest");
    expect(FakeSocket.all.filter((s) => s.url.includes("room00000001") && s.sent.some((m) => m.token))).toHaveLength(0);
    expect(FakeSocket.all.length).toBe(sockets);
    expect(t.createRoom).not.toHaveBeenCalled();
  });
});
