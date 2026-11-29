/**
 * Taking a seat off turn waits on the host for that seat's actions. A shortcut can press again (or peek, or go Back)
 * before the answer lands (#1079 review): the latest seat change wins, and a late or failed answer changes nothing.
 * Played on the off-turn dev game (`dev-off-turn-game.ts`): Spider-Man's turn, Deadpool offered Mulligan.
 */
import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startOffTurnDevGame } from "./dev-off-turn-game.js";
import { SessionStore } from "./session-store.js";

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

describe("SessionStore.takeOffTurnSeat under quick presses", () => {
  test("of two requests, the newer one decides, whichever answer lands last", async () => {
    const { store, host, p2 } = await offTurnStore();
    const gates = holdAnswers(host);
    const first = store.takeOffTurnSeat(p2 as never);
    const second = store.takeOffTurnSeat(p2 as never);
    await until(() => gates.length === 2);
    gates[1]!();
    expect(await second).toBe(true);
    expect(store.state.offTurnSeat).toBe(p2);
    // The older answer lands after a Back: it must not take the seat again.
    store.leaveOffTurnSeat();
    gates[0]!();
    expect(await first).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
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

  test("a failed answer changes nothing and is not thrown", async () => {
    const { store, host, p1, p2 } = await offTurnStore();
    host.legalActions = (async () => {
      throw new Error("worker gone");
    }) as unknown as LocalEngineHost["legalActions"];
    expect(await store.takeOffTurnSeat(p2 as never)).toBe(false);
    expect(store.state.offTurnSeat).toBeNull();
    expect(store.state.perspectiveId).toBe(p1);
  });
});
