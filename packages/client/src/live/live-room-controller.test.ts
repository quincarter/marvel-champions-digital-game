import { describe, expect, it, vi } from "vitest";
import type { Command } from "@mc/engine";
import type { SessionConfig, StateWithoutPool } from "../engine/host.js";
import { liveGameOf } from "./live-game.js";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";
import { LiveRoomController } from "./live-room-controller.js";
import type { LiveGameMessage } from "./live-room-protocol.js";
import type { CreateRoomResult, RoomSocketDeps, WebSocketLike } from "./room-socket.js";
import type { LiveStatus } from "./live-publisher.js";
import { gidOfGame } from "./live-publisher.js";
import { flakyIdb } from "./fake-idb.js";
import { IdbRoomStore, MemoryRoomStore, type LiveRoomStore } from "./live-room-store.js";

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
  welcome(role: "host" | "watcher", table?: { commands: number; ended: boolean; hasHeader: boolean }): void {
    this.readyState = 1;
    this.onopen?.({});
    this.receive({
      v: 1,
      ch: "room",
      kind: "welcome",
      you: { id: "p", role },
      caps: [],
      participants: [],
      tables: table ? [{ id: "t1", hostConnected: true, ...table }] : [],
    });
  }
  closeWith(code: number): void {
    this.readyState = 3;
    this.onclose?.({ code });
  }
  get gameKinds(): string[] {
    return this.sent.filter((m) => m.ch === "game").map((m) => m.kind);
  }
}

const cmd = (n: number): Command => ({ type: "test", n }) as unknown as Command;
const config = { scenarioId: "rhino", seed: 1, watchable: true, players: [] } as unknown as SessionConfig;
const gameMessage = (gameKey: string, commands: Command[] = []): Extract<LiveGameMessage, { kind: "game" }> => ({
  kind: "game",
  gameKey,
  game: liveGameOf({
    writer: { appVersion: "1", contentVersion: "1" },
    config,
    createdAt: 1,
    initialState: {} as unknown as StateWithoutPool,
    commands,
    outcome: null,
  }),
});
const command = (gameKey: string, count: number): LiveGameMessage => ({
  kind: "command",
  gameKey,
  command: cmd(count),
  count,
});

let roomNumber = 0;
const roomOf = (): CreateRoomResult => {
  roomNumber++;
  const id = `room${String(roomNumber).padStart(8, "0")}`;
  return { ok: true, room: { roomId: id, hostToken: "h".repeat(32), table: "t1" } };
};

function setup(
  createResults: CreateRoomResult[] = [],
  store?: LiveRoomStore,
  now = () => 1_000,
  onStartRefused?: (gid: string) => void,
) {
  FakeSocket.all = [];
  const statuses: LiveStatus[] = [];
  const timers: { run: () => void; live: boolean }[] = [];
  const access = new FakeRoomAccess();
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: (run) => {
      const t = { run, live: true };
      timers.push(t);
      return t;
    },
    clearTimer: (h) => {
      (h as { live: boolean }).live = false;
    },
    random: () => 0.5,
    access,
  };
  const queue = [...createResults];
  const createRoom = vi.fn(async () => queue.shift() ?? roomOf());
  const onEnabledChange = vi.fn();
  const onResync = vi.fn();
  const controller = new LiveRoomController({
    syncUrl: "https://sync.example",
    watchBase: "https://web.example/",
    onStatus: (s) => statuses.push(s),
    onEnabledChange,
    onResync,
    ...(onStartRefused ? { onStartRefused } : {}),
    createRoom,
    socket,
    ...(store ? { store, now } : {}),
  });
  controller.setEnabled(true);
  return { controller, statuses, timers, createRoom, onEnabledChange, onResync, access };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("live room controller", () => {
  it("holds the game and opens a room on the first command", async () => {
    const { controller, createRoom, statuses } = setup();
    controller.onGameMessage(gameMessage("g1"));
    await settle();
    expect(createRoom).not.toHaveBeenCalled();
    controller.onGameMessage(command("g1", 1));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(1);
    FakeSocket.all[0]!.welcome("host");
    expect(FakeSocket.all[0]!.gameKinds).toEqual(["start", "commands"]);
    expect(statuses.at(-1)?.watchUrl).toContain("#watch=room");
  });

  it("names the server of a game on a self-hosted one in its watch link (#1456)", async () => {
    const { controller, statuses } = setup();
    controller.setSyncUrl("http://192.168.1.5:8787");
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    expect(statuses.at(-1)?.watchUrl).toMatch(/#watch=room\d+&server=http%3A%2F%2F192\.168\.1\.5%3A8787$/);
  });

  it("a start refused for this game ends the stream and reports its gid; another game's or an untagged one does not", async () => {
    const onStartRefused = vi.fn();
    const { controller } = setup([], undefined, undefined, onStartRefused);
    const held = gameMessage("g1");
    controller.onGameMessage({ ...held, game: { ...held.game, lobbyRev: 3 } });
    controller.onGameMessage(command("g1", 1));
    await settle();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host");
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "lobby-changed" });
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "lobby-changed", gid: "g-other" });
    expect(onStartRefused).not.toHaveBeenCalled();
    socket.receive({ v: 1, ch: "room", kind: "refused", reason: "lobby-changed", gid: gidOfGame("g1", 1) });
    expect(onStartRefused).toHaveBeenCalledTimes(1);
    expect(onStartRefused).toHaveBeenCalledWith(gidOfGame("g1", 1));
  });

  it("opens the room at once for a game whose first command came before this worker had loaded", async () => {
    const { controller, createRoom, statuses } = setup([], new MemoryRoomStore());
    controller.onGameMessage({ ...gameMessage("g1", [cmd(1), cmd(2)]), played: true });
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
    FakeSocket.all[0]!.welcome("host");
    expect(FakeSocket.all[0]!.sent.find((m) => m.kind === "commands")).toMatchObject({
      from: 0,
      commands: [{ n: 1 }, { n: 2 }],
    });
    expect(statuses.at(-1)?.watchUrl).toContain("#watch=room");
    // The next command goes to that room.
    controller.onGameMessage(command("g1", 3));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all[0]!.sent.at(-1)).toMatchObject({ kind: "commands", from: 2, commands: [{ n: 3 }] });
  });

  it("opens nothing for a saved game that is only looked at, and leaves its room's record for when it is played", async () => {
    const store = new MemoryRoomStore();
    await store.save({ gameKey: "g1", roomId: "oldroom00001", hostToken: "k".repeat(32), createdAt: 1_000 });
    const { controller, createRoom } = setup([], store);
    controller.onGameMessage(gameMessage("g1", [cmd(1), cmd(2)]));
    await settle();
    controller.onGameMessage(gameMessage("g2"));
    await settle();
    expect(createRoom).not.toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(0);
    expect((await store.load("g1"))?.roomId).toBe("oldroom00001");
  });

  it("makes no plain room for a lobby room's game that was played before its room is back", async () => {
    const { controller, createRoom } = setup([], new MemoryRoomStore());
    controller.onGameMessage({ ...gameMessage("g1", [cmd(1)]), room: "room00000001", played: true });
    await settle();
    expect(createRoom).not.toHaveBeenCalled();
  });

  it("applies a rewind before the room exists to the held game", async () => {
    const { controller } = setup();
    controller.onGameMessage(gameMessage("g1", [cmd(1), cmd(2), cmd(3)]));
    controller.onGameMessage({ kind: "rewind", gameKey: "g1", to: 1 });
    controller.onGameMessage(command("g1", 2));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    const commands = FakeSocket.all[0]!.sent.find((m) => m.kind === "commands")!;
    expect(commands.commands).toEqual([cmd(1), cmd(2)]);
  });

  it("makes exactly one new room when the token turns out to be a watcher's", async () => {
    const { controller, createRoom } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("watcher");
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(2);
    FakeSocket.all[1]!.welcome("watcher");
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(2);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it("a room that is gone (1011) is replaced once, fed the same log", async () => {
    const { controller, createRoom } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.closeWith(1011);
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(2);
    FakeSocket.all[1]!.welcome("host");
    expect(FakeSocket.all[1]!.gameKinds).toEqual(["start", "commands"]);
  });

  it("a watched game waits for its server's password, whenever that is asked for, and then streams on (#1457)", async () => {
    const locked = { ok: false, failure: "password", refused: null } as const;
    const { controller, createRoom, statuses, timers, access } = setup([locked]);
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    expect(statuses.at(-1)?.locked).toBe("https://sync.example");
    expect(timers, "no retry that is sure to be refused").toHaveLength(0);
    access.enter("https://sync.example");
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(2);
    FakeSocket.all[0]!.welcome("host");
    expect(statuses.at(-1)).toMatchObject({ connected: true, locked: null });

    FakeSocket.all[0]!.closeWith(4401);
    await settle();
    expect(statuses.at(-1)).toMatchObject({ connected: false, locked: "https://sync.example" });
    controller.onGameMessage(command("g1", 2));
    access.enter("https://sync.example", "another");
    await settle();
    FakeSocket.all[1]!.welcome("host");
    expect(statuses.at(-1)).toMatchObject({ connected: true, locked: null });
    expect(createRoom, "the same room").toHaveBeenCalledTimes(2);

    FakeSocket.all[1]!.closeWith(4401);
    await settle();
    controller.setEnabled(false);
    expect(statuses.at(-1)?.locked, "the game is not streamed any more").toBeNull();
    expect(access.waiting).toBe(0);
  });

  it("stops when replaced as host, and later commands open nothing", async () => {
    const { controller, createRoom, statuses } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    FakeSocket.all[0]!.closeWith(4000);
    controller.onGameMessage(command("g1", 2));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(1);
    expect(statuses.at(-1)).toEqual({ watchUrl: null, watchers: 0, connected: false, locked: null });
  });

  it("stops when the room closes, with no stale reopen on the next command", async () => {
    const { controller, createRoom } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    FakeSocket.all[0]!.receive({ v: 1, ch: "room", kind: "closed", reason: "idle" });
    controller.onGameMessage(command("g1", 2));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
  });

  it("makes no other room when the server's admin has blocked this player", async () => {
    const { controller, createRoom } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    FakeSocket.all[0]!.closeWith(4403);
    controller.onGameMessage(command("g1", 2));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("switching off tells the room the table is over and drops everything", async () => {
    const { controller, onEnabledChange, statuses } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    controller.setEnabled(false);
    expect(FakeSocket.all[0]!.sent.at(-1)).toMatchObject({ kind: "end", outcome: null });
    expect(onEnabledChange).toHaveBeenLastCalledWith(false);
    expect(statuses.at(-1)?.watchUrl).toBeNull();
    controller.onGameMessage(command("g1", 2));
    await settle();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("a non-watchable game on the table ends the old room and clears the status", async () => {
    const { controller, statuses } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    controller.onGameMessage({ kind: "none" });
    expect(FakeSocket.all[0]!.sent.at(-1)).toMatchObject({ kind: "end", outcome: null });
    expect(statuses.at(-1)).toEqual({ watchUrl: null, watchers: 0, connected: false, locked: null });
    controller.onGameMessage(command("g1", 2));
    await settle();
    expect(FakeSocket.all).toHaveLength(1);
  });

  it("a different game key ends the old room and gets its own", async () => {
    const { controller, createRoom } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    FakeSocket.all[0]!.welcome("host");
    controller.onGameMessage(gameMessage("g2"));
    expect(FakeSocket.all[0]!.sent.at(-1)).toMatchObject({ kind: "end", outcome: null });
    controller.onGameMessage(command("g2", 1));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(2);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it("the same game key again keeps the room and reconciles the log", async () => {
    const { controller, createRoom } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    controller.onGameMessage(command("g1", 2));
    await settle();
    const socket = FakeSocket.all[0]!;
    socket.welcome("host");
    socket.sent.length = 0;
    controller.onGameMessage(gameMessage("g1", [cmd(1), cmd(2), cmd(3)]));
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(1);
    expect(socket.sent).toHaveLength(1);
    expect(socket.sent[0]).toMatchObject({ kind: "commands", from: 2, commands: [{ n: 3 }] });
  });

  it("asks the engine worker to resync on a gap", async () => {
    const { controller, onResync } = setup();
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    controller.onGameMessage(command("g1", 4));
    expect(onResync).toHaveBeenCalledTimes(1);
  });

  it("retries a failed room creation with backoff, but not a rate limit", async () => {
    const { controller, createRoom, timers } = setup([{ ok: false, failure: "unavailable" }]);
    controller.onGameMessage(gameMessage("g1"));
    controller.onGameMessage(command("g1", 1));
    await settle();
    expect(timers).toHaveLength(1);
    timers[0]!.run();
    await settle();
    expect(createRoom).toHaveBeenCalledTimes(2);
    expect(FakeSocket.all).toHaveLength(1);

    const rejected = setup([{ ok: false, failure: "rejected" }]);
    rejected.controller.onGameMessage(gameMessage("g1"));
    rejected.controller.onGameMessage(command("g1", 1));
    await settle();
    expect(rejected.timers).toHaveLength(0);
    expect(rejected.createRoom).toHaveBeenCalledTimes(1);

    const limited = setup([{ ok: false, failure: "rate-limited" }]);
    limited.controller.onGameMessage(gameMessage("g1"));
    limited.controller.onGameMessage(command("g1", 1));
    await settle();
    expect(limited.timers).toHaveLength(0);
    expect(limited.createRoom).toHaveBeenCalledTimes(1);
  });

  describe("after an app reload", () => {
    const record = { gameKey: "g1", roomId: "oldroom00001", hostToken: "k".repeat(32), createdAt: 1_000 };

    it("a fresh controller resuming the same game returns to its room as host, with watchers kept", async () => {
      const store = new MemoryRoomStore();
      await store.save(record);
      const { controller, createRoom, statuses } = setup([], store);
      controller.onGameMessage(gameMessage("g1", [cmd(1), cmd(2)]));
      controller.onGameMessage(command("g1", 3));
      await settle();
      expect(createRoom).not.toHaveBeenCalled();
      expect(FakeSocket.all[0]!.url).toContain("/room/oldroom00001/ws");
      FakeSocket.all[0]!.welcome("host", { commands: 2, ended: false, hasHeader: true });
      // The room already holds the first two commands: only the new one goes out.
      expect(FakeSocket.all[0]!.gameKinds).toEqual(["commands"]);
      expect(FakeSocket.all[0]!.sent.find((m) => m.kind === "commands")).toMatchObject({
        from: 2,
        commands: [{ n: 3 }],
      });
      FakeSocket.all[0]!.receive({ v: 1, ch: "room", kind: "roster", participants: [], watchers: 2 });
      expect(statuses.at(-1)).toMatchObject({ watchUrl: expect.stringContaining("#watch=oldroom00001"), watchers: 2 });
    });

    it("a failed read of the saved room is retried, not turned into a second room", async () => {
      const store = new MemoryRoomStore();
      await store.save(record);
      const load = vi.spyOn(store, "load").mockRejectedValueOnce(new Error("idb busy"));
      const { controller, createRoom, timers } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      await settle();
      expect(createRoom).not.toHaveBeenCalled();
      expect(timers).toHaveLength(1);
      timers[0]!.run();
      await settle();
      expect(load).toHaveBeenCalledTimes(2);
      expect(createRoom).not.toHaveBeenCalled();
      expect(FakeSocket.all[0]!.url).toContain("/room/oldroom00001/ws");
    });

    it("a failed open of the room store is retried through the same store and resumes the saved room", async () => {
      const { factory, records, control } = flakyIdb();
      records.set("g1", record);
      vi.stubGlobal("indexedDB", factory);
      try {
        control.failOpens = 1;
        const { controller, createRoom, timers } = setup([], new IdbRoomStore());
        controller.onGameMessage(gameMessage("g1"));
        controller.onGameMessage(command("g1", 1));
        for (let i = 0; i < 5; i++) await settle();
        expect(createRoom).not.toHaveBeenCalled();
        expect(timers).toHaveLength(1);
        timers[0]!.run();
        for (let i = 0; i < 5; i++) await settle();
        expect(control.opens).toBe(2);
        expect(createRoom).not.toHaveBeenCalled();
        expect(FakeSocket.all[0]!.url).toContain("/room/oldroom00001/ws");
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("fails closed when the saved room cannot be read at all", async () => {
      const store = new MemoryRoomStore();
      await store.save(record);
      vi.spyOn(store, "load").mockRejectedValue(new Error("idb gone"));
      const { controller, createRoom, timers } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      for (let i = 0; i < 10; i++) {
        await settle();
        for (const t of timers.filter((x) => x.live)) {
          t.live = false;
          t.run();
        }
      }
      expect(createRoom).not.toHaveBeenCalled();
      expect(FakeSocket.all).toHaveLength(0);
    });

    it("a genuinely absent record still creates a room", async () => {
      const store = new MemoryRoomStore();
      const { controller, createRoom } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      await settle();
      expect(createRoom).toHaveBeenCalledTimes(1);
    });

    it("falls back to a new room, overwriting the record, when the old room no longer honours the token", async () => {
      const store = new MemoryRoomStore();
      await store.save(record);
      const { controller, createRoom } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      await settle();
      FakeSocket.all[0]!.welcome("watcher");
      await settle();
      expect(createRoom).toHaveBeenCalledTimes(1);
      expect((await store.load("g1"))?.roomId).not.toBe("oldroom00001");
    });

    it("falls back to a new room when the old room is gone (1011)", async () => {
      const store = new MemoryRoomStore();
      await store.save(record);
      const { controller, createRoom } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      await settle();
      FakeSocket.all[0]!.closeWith(1011);
      await settle();
      expect(createRoom).toHaveBeenCalledTimes(1);
    });

    it("ignores and clears a record older than the room's idle limit", async () => {
      const store = new MemoryRoomStore();
      await store.save(record);
      const { controller, createRoom } = setup([], store, () => 1_000 + 13 * 60 * 60 * 1000);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      await settle();
      expect(createRoom).toHaveBeenCalledTimes(1);
      expect((await store.load("g1"))?.roomId).not.toBe("oldroom00001");
    });

    it("reuses a room created over 12 hours ago while the host kept publishing into it", async () => {
      const hour = 60 * 60 * 1000;
      const store = new MemoryRoomStore();
      let clock = 1_000;
      const first = setup([], store, () => clock);
      first.controller.onGameMessage(gameMessage("g1"));
      first.controller.onGameMessage(command("g1", 1));
      await settle();
      const room = await store.load("g1");
      for (let h = 1; h <= 13; h++) {
        clock = 1_000 + h * hour;
        first.controller.onGameMessage(command("g1", 1 + h));
      }
      await settle();
      expect((await store.load("g1"))?.lastActiveAt).toBe(1_000 + 13 * hour);

      FakeSocket.all.length = 0;
      const second = setup([], store, () => clock + 60_000);
      second.controller.onGameMessage(gameMessage("g1"));
      second.controller.onGameMessage(command("g1", 20));
      await settle();
      expect(second.createRoom).not.toHaveBeenCalled();
      expect(FakeSocket.all[0]!.url).toContain(`/room/${room!.roomId}/ws`);
    });

    it("publishes a new room's link only after its record is saved, retrying a failed save on the same room", async () => {
      const store = new MemoryRoomStore();
      const save = vi.spyOn(store, "save").mockRejectedValueOnce(new Error("quota"));
      const { controller, createRoom, timers, statuses } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      for (let i = 0; i < 5; i++) await settle();
      // Not saved: no socket, no link, nothing stored.
      expect(createRoom).toHaveBeenCalledTimes(1);
      expect(FakeSocket.all).toHaveLength(0);
      expect(statuses.some((s) => s.watchUrl)).toBe(false);
      expect(await store.load("g1")).toBeNull();
      expect(timers).toHaveLength(1);
      timers[0]!.run();
      for (let i = 0; i < 5; i++) await settle();
      expect(save).toHaveBeenCalledTimes(2);
      expect(createRoom).toHaveBeenCalledTimes(1);
      const saved = await store.load("g1");
      expect(FakeSocket.all).toHaveLength(1);
      expect(FakeSocket.all[0]!.url).toContain(`/room/${saved!.roomId}/ws`);
      FakeSocket.all[0]!.welcome("host");
      expect(statuses.at(-1)?.watchUrl).toContain(`#watch=${saved!.roomId}`);

      // A reload right after resumes that same room.
      const again = setup([], store);
      again.controller.onGameMessage(gameMessage("g1"));
      again.controller.onGameMessage(command("g1", 2));
      await settle();
      expect(again.createRoom).not.toHaveBeenCalled();
      expect(FakeSocket.all[0]!.url).toContain(`/room/${saved!.roomId}/ws`);
    });

    it("a save that is deferred holds the link back until it lands", async () => {
      const store = new MemoryRoomStore();
      let land!: () => void;
      const real = store.save.bind(store);
      vi.spyOn(store, "save").mockImplementation(
        (r) => new Promise<void>((resolve) => (land = () => void real(r).then(resolve))),
      );
      const { controller } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      for (let i = 0; i < 3; i++) await settle();
      expect(FakeSocket.all).toHaveLength(0);
      land();
      for (let i = 0; i < 3; i++) await settle();
      expect(FakeSocket.all).toHaveLength(1);
    });

    it("fails closed, never publishing, when the save keeps failing", async () => {
      const store = new MemoryRoomStore();
      vi.spyOn(store, "save").mockRejectedValue(new Error("idb gone"));
      const { controller, createRoom, timers, statuses } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      for (let i = 0; i < 12; i++) {
        await settle();
        for (const t of timers.filter((x) => x.live)) {
          t.live = false;
          t.run();
        }
      }
      expect(createRoom).toHaveBeenCalledTimes(1);
      expect(FakeSocket.all).toHaveLength(0);
      expect(statuses.some((s) => s.watchUrl)).toBe(false);
    });

    it("the start's gid comes from the game's identity, so a record write that failed first cannot lose it", async () => {
      const store = new MemoryRoomStore();
      vi.spyOn(store, "save").mockRejectedValueOnce(new Error("disk full"));
      const { controller, timers } = setup([], store);
      const held = gameMessage("g1");
      controller.onGameMessage(held);
      controller.onGameMessage(command("g1", 1));
      for (let i = 0; i < 5; i++) await settle();
      timers[0]!.run();
      for (let i = 0; i < 5; i++) await settle();
      FakeSocket.all[0]!.welcome("host");
      const start = FakeSocket.all[0]!.sent.find((m) => m.kind === "start") as { gid?: string };
      const created = (held as { game: { createdAt: number } }).game.createdAt;
      expect(start.gid).toBe(gidOfGame("g1", created));
    });

    it("saves a new room's record, and clears it when the game is left or the room closes", async () => {
      const store = new MemoryRoomStore();
      const { controller } = setup([], store);
      controller.onGameMessage(gameMessage("g1"));
      controller.onGameMessage(command("g1", 1));
      await settle();
      expect((await store.load("g1"))?.hostToken).toHaveLength(32);
      FakeSocket.all[0]!.welcome("host");
      controller.onGameMessage({ kind: "none" });
      await settle();
      expect(await store.load("g1")).toBeNull();

      controller.onGameMessage(gameMessage("g2"));
      controller.onGameMessage(command("g2", 1));
      await settle();
      expect(await store.load("g2")).not.toBeNull();
      FakeSocket.all.at(-1)!.welcome("host");
      FakeSocket.all.at(-1)!.receive({ v: 1, ch: "room", kind: "closed", reason: "ended" });
      await settle();
      expect(await store.load("g2")).toBeNull();
    });
  });
});
