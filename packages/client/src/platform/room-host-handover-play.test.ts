/**
 * Room play across a host hand-over, at the `platform/room.ts` level (#884, docs/host-migration.md 2.13): the events the
 * room worker posts, the session swap's states, log growth and the end, for the device that hands the game over and the
 * one that takes it. Each device is a fresh copy of the module (it keeps one tracker), so each runs its own sequence.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomPlayRecord } from "../engine/room-play.js";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";

const h = vi.hoisted(() => ({
  publish: null as null | ((s: unknown) => void),
  writes: [] as { gameId: string; record: RoomPlayRecord }[],
  gameId: "save-1" as string | null,
  saved: null as unknown,
}));

vi.mock("./live-watch.js", () => ({
  postRoomCommand: () => true,
  onCampaignRelay: () => () => {},
  setRoomHostListener: () => {},
  setRoomResumeGameListener: () => {},
  setRoomDecksListener: () => {},
  setChatPopoutListener: () => {},
  setChatSentListener: () => {},
  setRoomStateListener: (l: (s: unknown) => void) => {
    h.publish = l;
  },
  setSealedListener: () => {},
}));
vi.mock("../session.js", () => ({
  appSession: () => ({
    store: { state: { gameId: h.gameId, status: "playing" } },
    host: {
      recordRoomPlay: async (gameId: string, record: RoomPlayRecord) => {
        h.writes.push({ gameId, record });
      },
      listSaves: async () => (h.saved ? [{ id: h.gameId, roomPlay: h.saved }] : []),
    },
  }),
}));
vi.mock("../live/room-deck-check-client.js", () => ({
  RoomDeckWorker: class {
    destroy() {}
  },
}));

const seat = (id: string, player: string): RoomSeat => ({
  id,
  label: "",
  deck: null,
  deckProblem: null,
  holder: "me",
  holderName: "Me",
  holderConnected: true,
  mismatch: false,
  mine: true,
  player,
  takenOver: false,
  away: false,
  requests: [],
  requestedByMe: false,
});

const room = (over: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  connection: "connected",
  roomId: "room-1",
  tableId: "t1",
  gid: "g1",
  me: { id: "me", name: "Me" },
  rev: 7,
  started: true,
  settings: { playMode: "host", cheats: false } as unknown as RoomState["settings"],
  seats: [seat("s1", "p1")],
  ...over,
});

const changed = (mine: boolean, count: number) =>
  ({ kind: "room-host-changed", slot: "t1", gen: 2, host: mine ? "me" : "", mine, count }) as const;

async function load() {
  vi.resetModules();
  await import("./room.js");
  const tracker = await import("../live/room-play-tracker.js");
  const room = await import("./room.js");
  return { emit: tracker.emitRoomHostEvent, onFinished: room.onRoomPlayFinished, leaveRoom: room.leaveRoom };
}

const last = () => h.writes.at(-1)!.record;
const flush = () => vi.waitFor(() => expect(h.writes.length).toBeGreaterThan(0));

beforeEach(() => {
  h.writes.length = 0;
  h.gameId = "save-1";
  h.saved = null;
});

describe("room play across a host hand-over", () => {
  it("the successor writes one finished host row with its stretch and the same gameKey", async () => {
    const { emit, onFinished } = await load();
    const finished: RoomPlayRecord[] = [];
    onFinished((record) => finished.push(record));
    h.publish!(room({ role: "guest" }));
    expect(h.writes).toEqual([]);
    emit(changed(true, 40));
    // The session swap: a brief state with no role, then the new host session resumes the game.
    h.publish!({ ...NO_ROOM, roomId: "room-1" });
    h.publish!(room({ role: "host" }));
    await flush();
    expect(last()).toMatchObject({ role: "host", handedOver: { from: "me", atCount: 40 } });
    emit({ kind: "room-log-count", count: 100 });
    h.publish!(room({ role: "host", gameOver: true }));
    await vi.waitFor(() => expect(last().hosted).toEqual({ commands: 60, total: 100, stretches: [[40, null]] }));
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({ role: "host", gameKey: "room-1:t1:g1" });
    expect(h.writes.every((w) => w.record.role === "host" && w.gameId === "save-1")).toBe(true);
  });

  it("the demoted host keeps a save marked handedOverTo, and its finish is a guest copy of the same game", async () => {
    const { emit, onFinished } = await load();
    const finished: RoomPlayRecord[] = [];
    onFinished((record) => finished.push(record));
    h.publish!(room({ role: "host" }));
    await flush();
    expect(last().hosted).toBeUndefined();
    emit({ kind: "room-log-count", count: 40 });
    emit(changed(false, 40));
    await vi.waitFor(() => expect(last().handedOverTo).toEqual({ atCount: 40 }));
    expect(last()).toMatchObject({ role: "guest", hosted: { commands: 40, stretches: [[0, 40]] } });
    h.publish!({ ...NO_ROOM, roomId: "room-1" });
    h.publish!(room({ role: "guest" }));
    h.publish!(room({ role: "guest", gameOver: true }));
    expect(finished).toHaveLength(1);
    expect(finished[0]).toMatchObject({ role: "guest", gameKey: "room-1:t1:g1", handedOverTo: { atCount: 40 } });
    await vi.waitFor(() => expect(last().role).toBe("guest"));
    expect(h.writes.every((w) => w.gameId === "save-1")).toBe(true);
  });

  it("a real leave drops a game that changed hands, so it is not carried into the next one", async () => {
    const { emit, onFinished, leaveRoom } = await load();
    const finished: RoomPlayRecord[] = [];
    onFinished((record) => finished.push(record));
    h.publish!(room({ role: "guest" }));
    emit(changed(true, 40));
    h.publish!(room({ role: "host" }));
    leaveRoom();
    h.publish!(room({ role: "host", gameOver: true }));
    expect(finished).toEqual([]);
  });

  it("a game with no hand-over writes what it did before: no hosted share, no hand-over marks", async () => {
    const { emit, onFinished } = await load();
    const finished: RoomPlayRecord[] = [];
    onFinished((record) => finished.push(record));
    h.publish!(room({ role: "host" }));
    emit({ kind: "room-log-count", count: 30 });
    h.publish!(room({ role: "host" }));
    emit({ kind: "room-log-count", count: 80 });
    h.publish!(room({ role: "host", gameOver: true }));
    await vi.waitFor(() => expect(finished).toHaveLength(1));
    for (const record of [...h.writes.map((w) => w.record), ...finished]) {
      expect(record.role).toBe("host");
      expect(record).not.toHaveProperty("hosted");
      expect(record).not.toHaveProperty("handedOver");
      expect(record).not.toHaveProperty("handedOverTo");
    }
  });

  it("a guest that sees another device change hands is not changed itself", async () => {
    const { emit, onFinished } = await load();
    const finished: RoomPlayRecord[] = [];
    onFinished((record) => finished.push(record));
    h.publish!(room({ role: "guest" }));
    emit({ ...changed(false, 40), host: "someone" });
    h.publish!(room({ role: "guest", gameOver: true }));
    expect(finished).toHaveLength(1);
    expect(finished[0]).not.toHaveProperty("hosted");
    expect(finished[0]).not.toHaveProperty("handedOverTo");
  });
});
