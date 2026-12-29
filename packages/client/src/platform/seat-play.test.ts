import { afterEach, describe, expect, test, vi } from "vitest";
import type { RoomSeat, RoomState } from "../live/room-state.js";
import { NO_ROOM } from "../live/room-state.js";
import type { SeatBackend } from "../live/seat-protocol.js";

// `seat-play` reads the app session and the room worker's module at import: neither is wanted here.
vi.mock("../session.js", () => ({
  appSession: () => ({}),
  swapSessionHost: () => ({ store: { dispose: () => undefined } }),
}));
const { refreshUnlocks, notifySaveDataChanged } = vi.hoisted(() => ({
  refreshUnlocks: vi.fn(async () => true),
  notifySaveDataChanged: vi.fn(),
}));
vi.mock("../progression/progression.js", () => ({ refreshUnlocks }));
vi.mock("../sync/save-data-changed.js", () => ({ notifySaveDataChanged }));
// A test that wants to hold a seat's store open sets `opening.next`; every other test opens at once.
const opening = vi.hoisted(() => ({
  next: null as null | ((store: { state: { status: string; error?: string } }) => Promise<void>),
  /** What open answers: false when it gave up and opened nothing. */
  opened: true,
}));
vi.mock("../store/session-store.js", () => ({
  SessionStore: class {
    state: { status: string; error?: string } = { status: "ready" };
    async open() {
      if (opening.next) await opening.next(this);
      return opening.opened;
    }
    dispose() {}
  },
}));
vi.mock("./live-watch.js", () => ({ postRoomCommand: () => true, setSeatLeaver: () => undefined }));
vi.mock("../view/seat-context.js", () => ({ setSeatGameUp: () => undefined }));
vi.mock("./room.js", () => ({ roomState: () => NO_ROOM, onRoomState: () => () => undefined, watchRoomGame: vi.fn() }));
const { playRoomGame, enterSeatGame, leaveSeatGame, activeSeat, SeatEntryAbandoned } = await import("./seat-play.js");

const seat = (id: string, extra: Partial<RoomSeat>): RoomSeat =>
  ({ id, mine: false, mismatch: false, takenOver: false, player: null, ...extra }) as RoomSeat;
const guest = (seats: RoomSeat[]): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  roomId: "R".repeat(12),
  started: true,
  seats,
});

function backend(): SeatBackend & { readonly players: string[][] } {
  const players: string[][] = [];
  return {
    players,
    open: async () => ({
      cardPool: {},
      snapshot: {
        version: 0,
        state: { players: [] },
        events: [],
        legal: null,
        record: {},
        saveError: null,
        config: null,
        change: { type: "open", commands: [] },
      } as never,
    }),
    propose: () => undefined,
    playPayment: async () => null,
    setPlayers: async (held) => {
      players.push([...held]);
      return {
        version: 0,
        state: { players: [] },
        events: [],
        legal: null,
        record: {},
        saveError: null,
        config: null,
        change: { type: "players" },
      } as never;
    },
    legalActions: async () => ({ kind: "gameOver" }),
    preview: async () => null,
    judgePayment: async () => {
      throw new Error("unused");
    },
    finish: async () => false,
    onEvent: () => undefined,
    dispose: () => undefined,
  };
}

function deps(state: RoomState, watch = vi.fn()) {
  const posted: { kind: string }[] = [];
  const made = backend();
  return {
    posted,
    made,
    watch,
    deps: {
      roomState: () => state,
      post: (message: { kind: string }) => {
        posted.push(message);
        return true;
      },
      makeBackend: () => made,
      packs: () => [],
      packsPending: () => false,
      packsLoaded: async () => undefined,
      watch,
    },
  };
}

describe("playRoomGame", () => {
  test("a guest with a seat that may act gets a seat host, told which heroes it holds, following over a room feed", async () => {
    const {
      deps: d,
      made,
      posted,
    } = deps(guest([seat("s1", { mine: true, player: "p2" }), seat("s2", { player: "p1" })]));
    const result = await playRoomGame(d as never);
    expect(result.ok && result.kind).toBe("seat");
    expect(posted.map((m) => m.kind)).toEqual(["room-follow"]);
    expect(made.players).toEqual([["p2"]]);
    if (result.ok) {
      result.host.dispose();
      expect(posted.map((m) => m.kind)).toEqual(["room-follow", "room-unfollow"]);
      // By its own name: the view opened in its place has another, and its feed stays (#886).
      const [follow, unfollow] = posted as unknown as { feedId?: number }[];
      expect(follow!.feedId).toBeTypeOf("number");
      expect(unfollow!.feedId).toBe(follow!.feedId);
    }
  });

  test("a guest with no seat, or only a mismatched or taken-over one, gets the watch view", async () => {
    for (const seats of [
      [seat("s1", { player: "p1" })],
      [seat("s1", { mine: true, player: "p1", mismatch: true })],
      [seat("s1", { mine: true, player: "p1", takenOver: true })],
    ]) {
      const watch = vi.fn(async () => ({ ok: true as const, host: {} as never }));
      const { deps: d, posted } = deps(guest(seats), watch);
      const result = await playRoomGame(d as never);
      expect(result).toEqual({ ok: true, kind: "watch", host: {} });
      expect(watch).toHaveBeenCalledOnce();
      expect(posted).toEqual([]);
    }
  });

  test("a watch that fails is passed on, and not being a guest in a room is a failure", async () => {
    const watch = vi.fn(async () => ({ ok: false as const, message: "watch.link.gone" as const }));
    const { deps: d } = deps(guest([]), watch);
    expect(await playRoomGame(d as never)).toEqual({ ok: false, message: "watch.link.gone" });
    const { deps: none } = deps(NO_ROOM);
    expect((await playRoomGame(none as never)).ok).toBe(false);
  });

  test("a seat whose game cannot be opened gives the feed back to the room worker", async () => {
    const { deps: d, made, posted } = deps(guest([seat("s1", { mine: true, player: "p1" })]));
    made.open = async () => {
      throw new Error("boom");
    };
    const result = await playRoomGame(d as never);
    expect(result.ok).toBe(false);
    expect(posted.map((m) => m.kind)).toEqual(["room-follow", "room-unfollow"]);
  });

  test("a guest's finished row that is written prompts the sync now and the unlock check once the own store is back", async () => {
    let finish: (record: unknown) => void = () => undefined;
    const fakeHost = {
      finishRoomPlay: vi.fn(async () => true),
      setPlayers: async () => ({}),
      dispose: () => undefined,
    };
    await enterSeatGame(
      fakeHost as never,
      () => () => undefined,
      (listener) => {
        finish = listener as never;
        return () => undefined;
      },
    );
    finish({ role: "guest" });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fakeHost.finishRoomPlay).toHaveBeenCalledOnce();
    expect(notifySaveDataChanged).toHaveBeenCalledWith("game");
    expect(refreshUnlocks).not.toHaveBeenCalled();
    leaveSeatGame();
    expect(refreshUnlocks).toHaveBeenCalledOnce();
  });
});

describe("a seat entry cleans up only the seat it installed", () => {
  interface Held {
    readonly store: { state: { status: string; error?: string } };
    readonly resolve: () => void;
    readonly reject: (cause: unknown) => void;
  }
  function holdOpens(): Held[] {
    const held: Held[] = [];
    opening.next = (store) => new Promise<void>((resolve, reject) => held.push({ store, resolve, reject }));
    return held;
  }
  const seatHost = () => ({ finishRoomPlay: vi.fn(), setPlayers: async () => ({}), dispose: vi.fn() });
  const none = () => () => undefined;
  const enter = (host: object, owner?: Parameters<typeof enterSeatGame>[3]) =>
    enterSeatGame(host as never, none, none, owner);

  afterEach(() => {
    leaveSeatGame();
    opening.next = null;
    opening.opened = true;
  });

  test("an earlier entry whose game reports failed after a later one replaced it leaves the later seat up", async () => {
    const held = holdOpens();
    const a = seatHost();
    const b = seatHost();
    const first = enter(a);
    const second = enter(b);
    expect(a.dispose).toHaveBeenCalledOnce();
    expect(activeSeat()).toBe(b);
    held[0]!.store.state = { status: "failed", error: "no game" };
    held[0]!.resolve();
    await expect(first).rejects.toThrow();
    expect(activeSeat()).toBe(b);
    expect(b.dispose).not.toHaveBeenCalled();
    held[1]!.resolve();
    await expect(second).resolves.toBeDefined();
    expect(activeSeat()).toBe(b);
  });

  test("an earlier entry whose open rejects after a later one replaced it leaves the later seat up", async () => {
    const held = holdOpens();
    const a = seatHost();
    const b = seatHost();
    const first = enter(a);
    const second = enter(b);
    held[0]!.reject(new Error("boom"));
    await expect(first).rejects.toThrow("boom");
    expect(activeSeat()).toBe(b);
    expect(b.dispose).not.toHaveBeenCalled();
    held[1]!.resolve();
    await expect(second).resolves.toBeDefined();
  });

  test("a failure of the only entry still puts its own seat away", async () => {
    const held = holdOpens();
    const a = seatHost();
    const first = enter(a);
    held[0]!.reject(new Error("boom"));
    await expect(first).rejects.toThrow("boom");
    expect(activeSeat()).toBeNull();
    expect(a.dispose).toHaveBeenCalledOnce();
  });

  test("an owner that goes away while the store opens puts its seat away at once, and the entry settles", async () => {
    holdOpens();
    const a = seatHost();
    const visit = new AbortController();
    const first = enter(a, { signal: visit.signal });
    expect(activeSeat()).toBe(a);
    visit.abort();
    expect(activeSeat()).toBeNull();
    expect(a.dispose).toHaveBeenCalledOnce();
    // The held open never settles: the entry does not wait on it.
    await expect(first).rejects.toBeInstanceOf(SeatEntryAbandoned);
  });

  test("an aborted owner never takes down a newer entry's seat", async () => {
    const held = holdOpens();
    const a = seatHost();
    const b = seatHost();
    const visit = new AbortController();
    const first = enter(a, { signal: visit.signal });
    const second = enter(b);
    visit.abort();
    await expect(first).rejects.toBeInstanceOf(SeatEntryAbandoned);
    expect(activeSeat()).toBe(b);
    expect(b.dispose).not.toHaveBeenCalled();
    held[1]!.resolve();
    await expect(second).resolves.toBeDefined();
  });

  test("an open that gave up while its owner is still here puts the seat away and settles as abandoned (#1106 review)", async () => {
    // The seat's store opened nothing (the session went to another store first): its state is no game of this entry's.
    opening.opened = false;
    const a = seatHost();
    const visit = new AbortController();
    await expect(enter(a, { signal: visit.signal })).rejects.toBeInstanceOf(SeatEntryAbandoned);
    expect(visit.signal.aborted).toBe(false);
    expect(activeSeat()).toBeNull();
    expect(a.dispose).toHaveBeenCalledOnce();
  });

  test("an owner no longer current once the store opens gets no seat", async () => {
    const held = holdOpens();
    const a = seatHost();
    let current = true;
    const first = enter(a, { isCurrent: () => current });
    current = false;
    held[0]!.resolve();
    await expect(first).rejects.toBeInstanceOf(SeatEntryAbandoned);
    expect(activeSeat()).toBeNull();
    expect(a.dispose).toHaveBeenCalledOnce();
  });

  test("an owner already gone installs nothing and closes the host it was handed", async () => {
    const a = seatHost();
    const visit = new AbortController();
    visit.abort();
    await expect(enter(a, { signal: visit.signal })).rejects.toBeInstanceOf(SeatEntryAbandoned);
    expect(activeSeat()).toBeNull();
    expect(a.dispose).toHaveBeenCalledOnce();
  });
});
