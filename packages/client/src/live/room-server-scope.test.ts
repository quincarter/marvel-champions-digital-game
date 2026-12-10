/** Room records belong to the server they were made on (#1395): never resumed, never sent a token, on another one. */
import { describe, expect, it, vi } from "vitest";
import { MemoryRoomStore, lobbyRecordKey } from "./live-room-store.js";
import { LiveRoomController } from "./live-room-controller.js";
import { ServerScopedRoomStore, onCurrentServer, serverStampFor } from "./room-server-scope.js";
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

const flush = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

function setup(store: MemoryRoomStore, syncUrl: string, officialUrl = OFFICIAL) {
  FakeSocket.all = [];
  const states: RoomState[] = [];
  const socket: RoomSocketDeps = {
    WebSocket: FakeSocket,
    setTimer: (run) => ({ run }),
    clearTimer: () => undefined,
    random: () => 0.5,
  };
  const createRoom = vi.fn(async (deps: CreateRoomDeps): Promise<CreateRoomResult> => ({
    ok: true,
    room: {
      roomId: `room-on-${(deps.baseUrl ?? "").includes("mine") ? "mine" : "official"}`,
      hostToken: "h".repeat(32),
      table: "t1",
      code: "ABC234",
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
      resolveRoomCode,
    },
  });
  controller.setEnabled(true);
  return { controller, createRoom, resolveRoomCode, states };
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
    expect(await store.load("g")).toMatchObject({ roomId: "r2" });
    current = OFFICIAL;
    expect(await store.load("g")).toBeNull();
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

  it("a custom server's record is not resumed on the official server", async () => {
    const store = new MemoryRoomStore();
    const hosted = setup(store, MINE);
    hosted.controller.onRoomCommand({ kind: "room-host", name: "Hosty" });
    await flush();
    expect(store.records.get(lobbyRecordKey("ABC234"))).toMatchObject({ server: MINE });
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
    expect(store.records.get(lobbyRecordKey("ABC234"))).toMatchObject({ server: MINE });
  });
});
