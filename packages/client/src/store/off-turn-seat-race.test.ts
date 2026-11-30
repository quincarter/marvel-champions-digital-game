/**
 * Taking a seat off turn waits on the host for that seat's actions. A shortcut can press again, or the table can move
 * on (a peek, a cancel, a new update or game, the seat changing hands in a room) before the answer lands (#1079
 * review): the newest request wins, and a late or failed answer changes nothing. Played on the off-turn dev game
 * (`dev-off-turn-game.ts`): Spider-Man's turn, Deadpool offered Mulligan.
 */
import { afterEach, describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";
import { setSeatContextSource, setSeatGameUp } from "../view/seat-context.js";
import { startOffTurnDevGame } from "./dev-off-turn-game.js";
import { SessionStore } from "./session-store.js";

afterEach(() => {
  setSeatContextSource(null);
  setSeatGameUp(false);
});

async function offTurnStore(): Promise<{ store: SessionStore; host: LocalEngineHost; p1: string; p2: string }> {
  const host = new LocalEngineHost();
  const store = new SessionStore(host);
  await startOffTurnDevGame(store);
  for (let i = 0; i < 50 && store.state.offTurnSeats.length === 0; i++) await new Promise((r) => setTimeout(r, 10));
  const [p1, p2] = store.state.game!.players.map((player) => player.playerId as string);
  expect(store.state.offTurnSeats).toEqual([p2]);
  return { store, host, p1: p1!, p2: p2! };
}

/** Holds each `legalActions` answer until released, in whatever order the test releases them. */
function holdAnswers(host: LocalEngineHost): Array<() => void> {
  const real = host.legalActions.bind(host);
  const gates: Array<() => void> = [];
  host.legalActions = (async (playerId: never) => {
    const answer = await real(playerId);
    await new Promise<void>((resolve) => gates.push(resolve));
    return answer;
  }) as LocalEngineHost["legalActions"];
  return gates;
}

const until = async (check: () => boolean): Promise<void> => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((r) => setTimeout(r, 5));
};

const seat = (over: Partial<RoomSeat>): RoomSeat => ({
  id: "s1",
  label: "Hero",
  holder: "x",
  holderName: "Someone",
  holderConnected: true,
  mismatch: false,
  mine: false,
  player: "p1",
  takenOver: false,
  away: false,
  requests: [],
  requestedByMe: false,
  deck: null,
  deckProblem: null,
  ...over,
});

const roomHolding = (mine: { p1: boolean; p2: boolean }): RoomState => ({
  ...NO_ROOM,
  role: "host",
  connection: "connected",
  seats: [seat({ id: "s1", player: "p1", mine: mine.p1 }), seat({ id: "s2", player: "p2", mine: mine.p2 })],
});

describe("SessionStore.takeOffTurnSeat under quick presses", () => {
  test("of two requests, the newer one decides when it is answered last", async () => {
    const { store, host, p2 } = await offTurnStore();
    const gates = holdAnswers(host);
    const first = store.takeOffTurnSeat(p2 as never);
    const second = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 2);
    gates[0]!();
    // The older answer lands first: superseded, so nothing changes yet.
    expect(await first).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
    expect(store.seatTakePending).toBe(true);
    gates[1]!();
    expect(await second).toBe(true);
    expect(store.state.offTurnSeat).toBe(p2);
    expect(store.seatTakePending).toBe(false);
  });

  test("of two requests, the newer one decides when it is answered first", async () => {
    const { store, host, p2 } = await offTurnStore();
    const gates = holdAnswers(host);
    const first = store.takeOffTurnSeat(p2 as never);
    const second = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 2);
    gates[1]!();
    expect(await second).toBe(true);
    const legal = store.state.legal;
    gates[0]!();
    expect(await first).toBe(false);
    // The older answer, landing last, leaves the newer one's state exactly as it was.
    expect(store.state.legal).toBe(legal);
  });

  test("a cancel (Back) before the answer lands drops it", async () => {
    const { store, host, p1, p2 } = await offTurnStore();
    const gates = holdAnswers(host);
    const taking = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 1);
    expect(store.seatTakePending).toBe(true);
    expect(store.cancelSeatTake()).toBe(true);
    expect(store.seatTakePending).toBe(false);
    gates[0]!();
    expect(await taking).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
    expect(store.state.perspectiveId).toBe(p1);
  });

  test("a peek made while the answer is on its way keeps the board where the peek put it", async () => {
    const { store, host, p1, p2 } = await offTurnStore();
    const gates = holdAnswers(host);
    const taking = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 1);
    store.peekAtSeat(p2 as never);
    gates[0]!();
    expect(await taking).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
    expect(store.state.peekSeat).toBe(p2);
    expect(store.state.perspectiveId).toBe(p1);
  });

  test("the seat changing hands in a room while the answer is on its way: the answer changes nothing", async () => {
    const { store, host, p1, p2 } = await offTurnStore();
    setSeatGameUp(true);
    let room = roomHolding({ p1: true, p2: true });
    setSeatContextSource(() => room);
    const gates = holdAnswers(host);
    const taking = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 1);
    // Deadpool is handed to another player; the engine has no update for that.
    room = roomHolding({ p1: true, p2: false });
    const legal = store.state.legal;
    gates[0]!();
    expect(await taking).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
    expect(store.state.perspectiveId).toBe(p1);
    expect(store.state.legal).toBe(legal);
  });

  test("a new game started while the answer is on its way (the same version again) drops it", async () => {
    const { store, host, p2 } = await offTurnStore();
    const gates = holdAnswers(host);
    const taking = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 1);
    host.legalActions = LocalEngineHost.prototype.legalActions.bind(host);
    await startOffTurnDevGame(store);
    const version = store.state.version;
    gates[0]!();
    expect(await taking).toBe(false);
    expect(store.state.version).toBe(version);
    expect(store.state.offTurnSeat).toBeNull();
  });

  test("a failed answer changes nothing, says so, and is not thrown", async () => {
    const { store, host, p1, p2 } = await offTurnStore();
    host.legalActions = (async () => {
      throw new Error("worker gone");
    }) as unknown as LocalEngineHost["legalActions"];
    expect(await store.takeOffTurnSeat(p2 as never)).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
    expect(store.state.perspectiveId).toBe(p1);
    expect(store.state.error).toMatch(/try again/i);
    expect(store.seatTakePending).toBe(false);
  });
});
