import type { CardId } from "@mc/content";
import { cardOf, getInstance, type GameEvent, type GameState, type InstanceId, type ZoneId } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { LocalEngineHost } from "../engine/local-host.js";
import { startCrowdedGame } from "../store/dev-crowded-game.js";
import { SessionStore } from "../store/session-store.js";
import { carrySchemePeaks, recordSchemePeaks, sideSchemeMeterMax } from "./scheme-peak-threat.js";

const ID = "scheme-1" as InstanceId;
/** Only its identity matters: the peaks are kept against the table object. */
const table = (): GameState => ({}) as GameState;
const placed = (amount: number): GameEvent => ({
  type: "threatPlaced",
  schemeInstanceId: ID,
  amount,
  sourceInstanceId: null,
});
const removed = (amount: number): GameEvent => ({
  type: "threatRemoved",
  schemeInstanceId: ID,
  amount,
  sourceInstanceId: null,
});
const moved = (from: ZoneId, to: ZoneId): GameEvent => ({
  type: "cardMoved",
  instanceId: ID,
  cardId: "01107" as CardId,
  from,
  to,
});
const maxAfter = (events: readonly GameEvent[], printed: number, threat: number): number => {
  const after = table();
  recordSchemePeaks([{ events, after }]);
  return sideSchemeMeterMax(after, ID, printed, threat);
};

describe("what a side scheme's bar is measured against (issue #1655)", () => {
  test("a scheme printed with 4 that has 2 left is at half", () => {
    expect(maxAfter([placed(4), removed(2)], 4, 2)).toBe(4);
  });

  test("threat placed on top of the printed value stays in the measure as it comes off", () => {
    expect(maxAfter([placed(2), placed(3), removed(3)], 2, 2)).toBe(5);
  });

  test("threat added after some came off only counts when it goes past the most it held", () => {
    expect(maxAfter([placed(5), removed(3), placed(1)], 2, 3)).toBe(5);
    expect(maxAfter([placed(5), removed(1), placed(4)], 2, 8)).toBe(8);
  });

  test("a scheme that left play and came back starts over", () => {
    const out = moved({ kind: "villainArea" }, { kind: "victoryDisplay" });
    const back = moved({ kind: "victoryDisplay" }, { kind: "villainArea" });
    expect(maxAfter([placed(9), out, back, placed(3)], 3, 3)).toBe(3);
  });

  test("a table from the middle of a command does not count threat placed after it", () => {
    const [middle, after] = [table(), table()];
    recordSchemePeaks([{ events: [placed(3), removed(1), placed(6)], states: [{ at: 1, state: middle }], after }]);
    expect(sideSchemeMeterMax(middle, ID, 2, 2)).toBe(3);
    expect(sideSchemeMeterMax(after, ID, 2, 8)).toBe(8);
  });

  test("a table drawn from another keeps its peaks", () => {
    const [from, to] = [table(), table()];
    recordSchemePeaks([{ events: [placed(7)], after: from }]);
    expect(sideSchemeMeterMax(carrySchemePeaks(from, to), ID, 2, 1)).toBe(7);
  });

  test("with nothing recorded it is the printed or the current threat, whichever is more", () => {
    expect(sideSchemeMeterMax(table(), ID, 4, 2)).toBe(4);
    expect(sideSchemeMeterMax(table(), ID, 4, 6)).toBe(6);
  });

  test("the session store records it: a scheme that took more than its printed threat reads full, then drains", async () => {
    const store = new SessionStore(new LocalEngineHost());
    await startCrowdedGame(store);
    const game = store.state.game!;
    // Breakin' & Takin': 2 printed, and its When Revealed places 1 more for each of the three players.
    const id = game.villainArea.find((candidate) => cardOf(game, candidate)?.name === "Breakin' & Takin'")!;
    expect(getInstance(game, id)!.threat).toBe(5);
    expect(sideSchemeMeterMax(game, id, 2, 2)).toBe(5);
  }, 120_000);
});
