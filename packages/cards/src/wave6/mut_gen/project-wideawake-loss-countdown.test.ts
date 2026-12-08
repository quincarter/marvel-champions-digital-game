import { lossCountdowns, type GameState, type InstanceId } from "@mc/engine";
import { describe, expect, it } from "vitest";
import { CORE_HERO_FOR_ASPECT } from "../../testing/cross-hero.js";
import { firstLegal, P1, patchInstance, playerOf, runWith, toHero, type Picker } from "../../testing/harness.js";
import { driveEventsPicking } from "../../testing/staging.js";
import { WAVE6_DEPS } from "../index.js";
import { inPlay, putSetAsideAllyInPlay, tuckBySurgery, wideawakeGame } from "./project-wideawake-testing.js";

/** Issue #1343: the table warns as cards pile up under Operation Zero Tolerance, read off its own loss condition. */
describe("lossCountdowns: Operation Zero Tolerance (32104)", () => {
  it("counts the facedown cards under the scheme against 3 more than the number of players", () => {
    const state = wideawakeGame();
    const ozt = inPlay(state, "32104")[0]!;
    expect(lossCountdowns(state, WAVE6_DEPS)).toEqual([
      {
        instanceId: ozt,
        cardId: "32104",
        abilityId: "32104.operation-zero-tolerance-constant",
        pile: { kind: "tucked", hostInstanceId: ozt },
        direction: "up",
        current: 0,
        threshold: 4,
        members: [],
        measure: expect.any(String),
      },
    ]);
    const two = tuckBySurgery(state, ozt, playerOf(state, P1).deck.slice(0, 2));
    const under = playerOf(state, P1).deck.slice(0, 2);
    expect(lossCountdowns(two, WAVE6_DEPS)[0]).toMatchObject({ current: 2, threshold: 4, members: under });
  });

  /**
   * What the table's callout reads (`client/src/view/loss-callout.ts`): an ally an enemy defeats leaves play for a
   * discard pile, and the Forced Response tucks it from there, all in one command, so the callout can tell the card
   * was seen face up although it now lies facedown.
   */
  it("a defeated ally goes from play to a discard pile, then under the scheme, in the same command", () => {
    const hero = runWith(
      WAVE6_DEPS,
      wideawakeGame({ players: [{ starterDeckId: CORE_HERO_FOR_ASPECT.protection }], seed: 3 }),
      toHero(P1),
    ); // seed-dependent (the villain boost), as the scheme's own tests
    const put = putSetAsideAllyInPlay(hero, "32090", P1);
    const state: GameState = patchInstance(put.state, put.id, { damage: 2 });
    const ally: InstanceId = put.id;
    const defending: Picker = (s) => (s.pendingChoice?.prompt.kind === "declareDefender" ? [ally] : firstLegal(s));
    const { state: after, events } = driveEventsPicking(WAVE6_DEPS, state, defending, {
      type: "endTurn",
      playerId: P1,
    });
    const ozt = inPlay(after, "32104")[0]!;
    const moves = events.filter((e) => e.type === "cardMoved" && e.instanceId === ally);
    expect(moves.map((e) => (e.type === "cardMoved" ? [e.from.kind, e.to.kind] : []))).toEqual([
      ["playArea", "encounterDiscard"],
      ["encounterDiscard", "tucked"],
    ]);
    expect(lossCountdowns(after, WAVE6_DEPS)[0]).toMatchObject({ instanceId: ozt, current: 1, threshold: 4 });
  });
});
