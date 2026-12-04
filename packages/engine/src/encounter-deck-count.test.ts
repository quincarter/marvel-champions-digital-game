/**
 * #1199: `ValueSpec encounterDeckCount`, the cards remaining in the encounter deck. Deep (community pack Namor): "While
 * there are 15 or fewer cards remaining in the encounter deck, this card gains …" is a constant whose `while` compares
 * it with 15, so it switches on at 15 and off again above it. The discard pile is never counted.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { activeEncounterDeckId, characterProfile, mustPlayer } from "./query.js";
import type { ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const yourIdentity = { categories: ["identity"], controller: "you" } as const;
const deep = (count: ValueSpec) =>
  ({ kind: "compare", left: count, op: "atMost", right: { kind: "const", value: 15 } }) as const;
/** "Deep: your identity gets +1 ATK" (the encounter deck), and "+10 ATK" read from this card's own deck (`of`). */
const DEEP = stubAbility("deep.constant", {
  trigger: {
    kind: "constant",
    modifiers: [
      { stat: "atk", amount: 1, target: yourIdentity, while: deep({ kind: "encounterDeckCount" }) },
      {
        stat: "atk",
        amount: 10,
        target: yourIdentity,
        while: deep({ kind: "encounterDeckCount", of: { kind: "self" } }),
      },
    ],
  },
  effects: [],
} as AbilityDefinition);
const TRENCH = stubSupport({ id: "trench", cost: 0, abilities: [DEEP.ref] });
const deps: EngineDeps = depsOf(DEEP);

function setup(): { state: GameState; hero: InstanceId; baseAtk: number } {
  const state = gameAtFirstTurn({ cards: [TRENCH], deps, deck: [TRENCH.id] });
  const hero = mustPlayer(state, P1).identity.instanceId;
  const baseAtk = characterProfile(state, hero, deps)!.atk;
  return { state: playerCardIntoPlay(state, TRENCH.id).state, hero, baseAtk };
}

/** Test surgery: leaves `remaining` cards in the active encounter deck, the rest moved to its discard pile. */
function deckOf(state: GameState, remaining: number): GameState {
  const id = activeEncounterDeckId(state);
  const { deck, discard } = state.encounterDecks[id]!;
  if (deck.length < remaining) throw new Error(`only ${deck.length} cards in the encounter deck`);
  return {
    ...state,
    encounterDecks: {
      ...state.encounterDecks,
      [id]: { deck: deck.slice(0, remaining), discard: [...discard, ...deck.slice(remaining)] },
    },
  };
}

describe("#1199 `encounterDeckCount`", () => {
  it("a Deep constant is off at 16 cards, on at 15 and below, and off again once the deck has more than 15", () => {
    const { state, hero, baseAtk } = setup();
    const atk = (s: GameState) => characterProfile(s, hero, deps)!.atk - baseAtk;
    expect(atk(deckOf(state, 16))).toBe(0);
    expect(atk(deckOf(state, 15))).toBe(11);
    expect(atk(deckOf(state, 0))).toBe(11);
    // Off again once a card goes back from the discard pile to the deck (15 → 16).
    const on = deckOf(state, 15);
    const id = activeEncounterDeckId(on);
    const { deck, discard } = on.encounterDecks[id]!;
    const refilled: GameState = {
      ...on,
      encounterDecks: { ...on.encounterDecks, [id]: { deck: [...deck, discard[0]!], discard: discard.slice(1) } },
    };
    expect(atk(refilled)).toBe(0);
  });
});
