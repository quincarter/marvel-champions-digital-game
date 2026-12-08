import { isLossCountdownCondition, lossConditionsOf } from "@mc/engine";
import { describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";

/**
 * Issue #1343: every card-text loss that counts up or down gets a callout as it nears. This lists every ability in the
 * pool that loses the game, split into the ones read as a countdown and the rest, so a new scenario's loss condition
 * shows up here and is a deliberate choice either way.
 */
describe("loss countdowns across the card pool", () => {
  const losing = Object.entries(POOL_DEPS.abilities)
    .map(([id, definition]) => ({ id, conditions: lossConditionsOf(definition) }))
    .filter((entry) => entry.conditions.length > 0);

  test("these abilities are read as loss countdowns", () => {
    const counted = losing.filter((e) => e.conditions.some(isLossCountdownCondition)).map((e) => e.id);
    expect(counted.sort()).toMatchInlineSnapshot(`
      [
        "16073b.the-grand-collection-constant",
        "21100b.avengers-tower-forced-response",
        "27117b.lower-manhattan-constant",
        "27118b.midtown-manhattan-constant",
        "27119b.upper-manhattan-constant",
        "32104.operation-zero-tolerance-constant",
        "32126b.when-completed",
        "32127b.when-completed",
        "32128b.when-completed",
        "32129b.when-completed",
        "34030.consume-the-world-forced-response",
        "39003b.the-champion-constant",
        "40078b.mutant-massacre-constant-2",
        "50089b.extract-captives-constant-3",
        "50090b.alert-level-constant-2",
        "50181b.medical-officers-aid-constant",
        "50182b.surveillance-officers-aid-constant",
        "50183b.tactical-officers-aid-constant",
        "52036.grow-invulnerable-constant",
        "65037.shifting-corridors-constant",
      ]
    `);
  });

  test("these lose another way and get no countdown", () => {
    const other = losing.filter((e) => !e.conditions.some(isLossCountdownCondition)).map((e) => e.id);
    expect(other.sort()).toMatchInlineSnapshot(`
      [
        "39026a.wheel-of-genres-forced-response",
        "50104b.upgrading-adaptoids-forced-interrupt",
        "60134b.battle-in-the-bodega-constant",
        "60135b.bull-in-a-china-shop-constant",
        "60136b.hung-out-to-dry-constant",
        "60137b.pawn-shop-showdown-constant-2",
        "60138b.a-slice-of-the-pizza-dough-constant",
      ]
    `);
  });
});
