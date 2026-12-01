// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "../keys.js";
import { LobbyFlows } from "./lobby-start.js";
import { LobbyState } from "./lobby-state.js";

const seat = vi.hoisted(() => ({
  active: null as unknown,
  playRoomGame: vi.fn(),
  enterSeatGame: vi.fn(),
  leaveSeatGame: vi.fn(),
}));
const room = vi.hoisted(() => ({ startEpicTableRoomGame: vi.fn() }));

vi.mock("phaser", () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock("../../platform/seat-play.js", () => ({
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
  const st = new LobbyState();
  const host = { leave: vi.fn() };
  const flows = new LobbyFlows({
    st,
    api: {} as never,
    leases: {} as never,
    alive: () => alive.up,
    redraw: () => undefined,
    say: () => undefined,
    now: () => 0,
    later: () => undefined,
    host: host as never,
    table: {} as never,
  });
  return { flows, st, host, alive };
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

describe("LobbyFlows starting an Epic table", () => {
  it("sends nothing from a dead screen", async () => {
    const { flows, st, alive } = setup();
    st.room = {
      ...st.room,
      epic: { start: { id: "s1" }, hostsTable: "t1", tables: [{ id: "t1", seats: ["s1"], difficulty: "standard" }] },
    } as never;
    alive.up = false;
    await flows.maybeStartTable();
    expect(room.startEpicTableRoomGame).not.toHaveBeenCalled();
  });
});
