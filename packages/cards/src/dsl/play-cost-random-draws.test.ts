/**
 * The play-cost random-draw rules (`checkPlayCostRandomDraws`, `playedEventCostProblems`; #1235): the engine checks a
 * play's hand discards together and refuses outright the random-draw combinations it does not pay exactly (two draws
 * with different pools, a filtered draw beside another cost's each-player share, a reduction's draw before a later
 * reduction's picks), so content never reaches them: no random discard in a play cost reduction's cost, and no filter
 * on the random discard of a card's own cost to play.
 */

import type { AbilityCost, AbilityDefinition } from "@mc/engine";
import { PLAYABLE_CARDS } from "@mc/content";
import { describe, expect, it } from "vitest";
import { PLAYABLE_ABILITIES } from "../playable/index.js";
import {
  additionalCostToPlay,
  costIf,
  discardRandomFromHandCost,
  eachPlayerCost,
  eitherCost,
  exhaustThis,
  playedEventCostProblems,
  validateDefinition,
  youHaveTrait,
} from "./index.js";

const random = discardRandomFromHandCost(1);
const filtered = discardRandomFromHandCost(1, { categories: ["ally"] });
const each = eachPlayerCost({ discardFromHand: 1 });
const ETERNAL = "Eternal" as Parameters<typeof youHaveTrait>[0];
const reduction = (cost: AbilityCost): AbilityDefinition => ({
  trigger: { kind: "interrupt", forced: false, on: { on: "cardBeingPlayed", playerIs: "controller" } },
  playCostReduction: { amount: 1, fromHand: true },
  cost,
  effects: [],
});
const action = (cost: AbilityCost): AbilityDefinition => ({ trigger: { kind: "action" }, cost, effects: [] });
const problemsOf = (definition: AbilityDefinition) => validateDefinition(definition).join("\n");

describe("no-random-draw-on-reduction (#1235)", () => {
  it("refuses a random discard in a play cost reduction's cost, in any branch", () => {
    for (const cost of [
      random,
      filtered,
      { ...each, ...random },
      eitherCost(exhaustThis, random),
      costIf(youHaveTrait(ETERNAL), random, {}),
    ])
      expect(problemsOf(reduction(cost))).toContain("no-random-draw-on-reduction");
  });

  it("allows a reduction's each-player discard and an action's random discard, filtered or not", () => {
    expect(problemsOf(reduction(each))).toBe("");
    for (const cost of [random, filtered, { ...each, ...filtered }]) expect(problemsOf(action(cost))).toBe("");
  });
});

describe("unfiltered-random-draw-to-play (#1235)", () => {
  it("refuses a filtered random discard in an additional cost to play, in any branch", () => {
    for (const cost of [filtered, { ...each, ...filtered }, eitherCost(exhaustThis, filtered)])
      expect(problemsOf(additionalCostToPlay(cost))).toContain("unfiltered-random-draw-to-play");
  });

  it("allows an unfiltered random discard in an additional cost to play, beside an each-player discard", () => {
    for (const cost of [random, { ...each, ...random }]) expect(problemsOf(additionalCostToPlay(cost))).toBe("");
  });

  it("holds an event's played ability to it, and leaves a constant alone", () => {
    expect(playedEventCostProblems(action(filtered)).join("\n")).toContain("unfiltered-random-draw-to-play");
    expect(playedEventCostProblems(action({ ...each, ...random }))).toEqual([]);
    expect(playedEventCostProblems(additionalCostToPlay(random))).toEqual([]);
  });

  it("is met by every base-game event", () => {
    const problems: string[] = [];
    for (const card of PLAYABLE_CARDS as readonly any[]) {
      if (card.type !== "event") continue;
      for (const ref of card.abilities ?? []) {
        const definition = PLAYABLE_ABILITIES[ref.id];
        if (definition)
          for (const problem of playedEventCostProblems(definition)) problems.push(`${ref.id}: ${problem}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
