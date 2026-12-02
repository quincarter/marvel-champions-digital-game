// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";
import { epicStarts, LobbyFlows } from "./lobby-start.js";
import { LobbyState } from "./lobby-state.js";
import { introReplay } from "../replay-entry.js";

const seat = vi.hoisted(() => ({
  active: null as unknown,
  playRoomGame: vi.fn(),
  enterSeatGame: vi.fn(),
  leaveSeatGame: vi.fn(),
  Abandoned: class extends Error {},
}));
const room = vi.hoisted(() => ({ startEpicTableRoomGame: vi.fn() }));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../platform/seat-play.js", () => ({
  SeatEntryAbandoned: seat.Abandoned,
  activeSeat: () => seat.active,
  playRoomGame: seat.playRoomGame,
  enterSeatGame: seat.enterSeatGame,
  leaveSeatGame: seat.leaveSeatGame,
}));
vi.mock("../../platform/room.js", () => ({
  roomState: () => ({ role: "guest", seats: [], chat: [] }),
  startEpicGame: vi.fn(),
  startEpicTableRoomGame: room.startEpicTableRoomGame,
  startCompetitive: vi.fn(),
  startRoomGame: vi.fn(),
  watchTable: vi.fn(),
}));
vi.mock("./lobby-api.js", () => ({ recordCall: vi.fn() }));
vi.mock("../replay-entry.js", () => ({ introReplay: vi.fn() }));
vi.mock("../../session.js", () => ({ appSession: () => ({ store: { state: { status: "ready", game: null } } }) }));

function setup(alive = { up: true }) {
  return setupWith(new LobbyState(), alive);
}

function setupWith(st: LobbyState, alive = { up: true }) {
  const host = { leave: vi.fn() };
  const said: string[] = [];
  const later = vi.fn();
  const flows = new LobbyFlows({
    st,
    api: {} as never,
    leases: {} as never,
    alive: () => alive.up,
    redraw: () => undefined,
    say: (text) => said.push(text),
    now: () => 0,
    later,
    host: host as never,
    table: {} as never,
  });
  return { flows, st, host, alive, said, later };
}

beforeEach(() => {
  seat.active = null;
  vi.clearAllMocks();
});

describe("LobbyFlows opening a seat", () => {
  function deferredSeat(hostObject: object) {
    seat.playRoomGame.mockResolvedValue({ ok: true, kind: "seat", host: hostObject });
    let finish: (store: unknown) => void = () => undefined;
    seat.enterSeatGame.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    return (store: unknown) => finish(store);
  }
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("a player who left while the seat installed gets no board and no seat left on the session", async () => {
    const mine = { dispose: vi.fn() };
    const finish = deferredSeat(mine);
    const { flows, host, alive } = setup();
    const opening = flows.openGame();
    await tick();
    alive.up = false;
    seat.active = mine;
    finish({ state: { game: null } });
    await opening;
    expect(host.leave).not.toHaveBeenCalled();
    expect(seat.leaveSeatGame).toHaveBeenCalledTimes(1);
  });

  it("never takes down a newer session's seat", async () => {
    const mine = { dispose: vi.fn() };
    const finish = deferredSeat(mine);
    const { flows, host, alive } = setup();
    const opening = flows.openGame();
    await tick();
    alive.up = false;
    seat.active = { another: "seat" };
    finish({ state: { game: null } });
    await opening;
    expect(host.leave).not.toHaveBeenCalled();
    expect(seat.leaveSeatGame).not.toHaveBeenCalled();
  });

  it("hands the seat entry the lobby's liveness, so the entry cleans up its own seat when the player leaves", async () => {
    deferredSeat({ dispose: vi.fn() });
    const { flows, alive } = setup();
    void flows.openGame();
    await tick();
    const owner = seat.enterSeatGame.mock.calls[0]![3] as { isCurrent: () => boolean };
    expect(owner.isCurrent()).toBe(true);
    alive.up = false;
    expect(owner.isCurrent()).toBe(false);
  });

  it("an abandoned entry shows nothing and schedules no retry, even with the lobby still up", async () => {
    seat.playRoomGame.mockResolvedValue({ ok: true, kind: "seat", host: { dispose: vi.fn() } });
    seat.enterSeatGame.mockRejectedValue(new seat.Abandoned());
    const { flows, host, said, later } = setup();
    await flows.openGame();
    expect(host.leave).not.toHaveBeenCalled();
    expect(later).not.toHaveBeenCalled();
    // Only the "opening" line from before the entry.
    expect(said).toHaveLength(1);
  });

  it("a player still here goes on to the board", async () => {
    const finish = deferredSeat({ dispose: vi.fn() });
    const { flows, host } = setup();
    const opening = flows.openGame();
    await tick();
    finish({ state: { game: null } });
    await opening;
    expect(host.leave).toHaveBeenCalledWith(SCENES.board, {});
  });
});

describe("LobbyFlows opening a watch", () => {
  it("a hand-over a competing transition refuses stops saying it is opening and tries again later", async () => {
    seat.playRoomGame.mockResolvedValue({ ok: true, kind: "watch", host: { dispose: vi.fn() } });
    vi.mocked(introReplay).mockResolvedValue(false);
    const { flows, st, later } = setup();
    Object.assign(st, { room: { ...st.room, mySeats: [], seats: [] } });
    await flows.openGame();
    expect(st.opening).toBe(false);
    expect(later).toHaveBeenCalledTimes(1);
  });

  it("an accepted hand-over leaves the lobby opening and schedules nothing", async () => {
    seat.playRoomGame.mockResolvedValue({ ok: true, kind: "watch", host: { dispose: vi.fn() } });
    vi.mocked(introReplay).mockResolvedValue(true);
    const { flows, st, later } = setup();
    Object.assign(st, { room: { ...st.room, mySeats: [], seats: [] } });
    await flows.openGame();
    expect(st.opening).toBe(true);
    expect(later).not.toHaveBeenCalled();
  });
});

describe("LobbyFlows starting an Epic table", () => {
  const epicRoom = (st: LobbyState, startId = "s1") => {
    st.room = {
      ...st.room,
      epic: {
        start: { id: startId },
        hostsTable: "t1",
        tables: [{ id: "t1", seats: ["s1"], difficulty: "standard" }],
      },
    } as never;
  };
  function deferredStart() {
    let settle: (result: unknown) => void = () => undefined;
    room.startEpicTableRoomGame.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    return (result: unknown) => settle(result);
  }
  const failed = { ok: false, reason: "decks", refused: [] };

  beforeEach(() => epicStarts.reset());

  it("sends nothing from a dead screen", async () => {
    const { flows, st, alive } = setup();
    epicRoom(st);
    alive.up = false;
    await flows.maybeStartTable();
    expect(room.startEpicTableRoomGame).not.toHaveBeenCalled();
  });

  it("a start that fails after the player left can be tried again when they come back to the same start", async () => {
    const finish = deferredStart();
    const first = setup();
    epicRoom(first.st);
    const attempt = first.flows.maybeStartTable();
    first.alive.up = false;
    finish(failed);
    await attempt;
    expect(first.host.leave).not.toHaveBeenCalled();
    // The lobby's state outlives the visit (`lobbyStateFor`): the next visit reads the same `st`.
    const again = deferredStart();
    const second = setupWith(first.st);
    const retry = second.flows.maybeStartTable();
    expect(room.startEpicTableRoomGame).toHaveBeenCalledTimes(2);
    again({ ok: true });
    await retry;
    expect(second.host.leave).toHaveBeenCalledWith(SCENES.setupDeal);
  });

  it("a second visit never deals a table whose start is still in flight, and a dealt start is never dealt again", async () => {
    const finish = deferredStart();
    const first = setup();
    epicRoom(first.st);
    const attempt = first.flows.maybeStartTable();
    first.alive.up = false;
    const second = setupWith(first.st);
    second.st.starting = false;
    await second.flows.maybeStartTable();
    expect(room.startEpicTableRoomGame).toHaveBeenCalledTimes(1);
    finish({ ok: true });
    await attempt;
    second.st.starting = false;
    await second.flows.maybeStartTable();
    expect(room.startEpicTableRoomGame).toHaveBeenCalledTimes(1);
  });

  it("a lobby that skipped a start another visit held tries it itself when that attempt fails (#1106 review)", async () => {
    const finish = deferredStart();
    const first = setup();
    epicRoom(first.st);
    const stopFirst = first.flows.followEpicStarts();
    const attempt = first.flows.maybeStartTable();
    // A leaves (its teardown stops following), and B enters while A's attempt is still in flight.
    first.alive.up = false;
    stopFirst();
    const second = setupWith(first.st);
    const stopSecond = second.flows.followEpicStarts();
    try {
      await second.flows.maybeStartTable();
      expect(room.startEpicTableRoomGame).toHaveBeenCalledTimes(1);
      // A's attempt fails; no further room-state event reaches B.
      const again = deferredStart();
      finish(failed);
      await attempt;
      await Promise.resolve();
      expect(room.startEpicTableRoomGame).toHaveBeenCalledTimes(2);
      again({ ok: true });
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(second.host.leave).toHaveBeenCalledWith(SCENES.setupDeal);
      expect(first.host.leave).not.toHaveBeenCalled();
    } finally {
      stopSecond();
    }
  });

  it("a lobby that is gone, or whose start was dealt, does not try again on a release", async () => {
    const finish = deferredStart();
    const first = setup();
    epicRoom(first.st);
    const stop = first.flows.followEpicStarts();
    const attempt = first.flows.maybeStartTable();
    first.alive.up = false;
    finish(failed);
    await attempt;
    await Promise.resolve();
    stop();
    expect(room.startEpicTableRoomGame).toHaveBeenCalledTimes(1);
  });

  it("a stale attempt's release never clears a newer attempt's claim", () => {
    const stale = epicStarts.claim("s1")!;
    epicStarts.settle("s1", stale, false);
    const newer = epicStarts.claim("s1")!;
    expect(newer).not.toBe(stale);
    epicStarts.settle("s1", stale, false);
    expect(epicStarts.inFlight.get("s1")).toBe(newer);
    expect(epicStarts.claim("s1")).toBeNull();
    epicStarts.settle("s1", newer, true);
    expect(epicStarts.inFlight.has("s1")).toBe(false);
    expect(epicStarts.claim("s1")).toBeNull();
  });
});
