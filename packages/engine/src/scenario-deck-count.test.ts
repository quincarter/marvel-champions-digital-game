/**
 * #1191: a scenario deck made in play from set-aside cards ("Set aside the four environment cards ... to create the
 * Stabilized Powers deck", Super-Skrull 04a), and `ValueSpec scenarioDeckCount`, the cards remaining in it ("heal 2
 * damage for each card remaining in the Stabilized Powers deck").
 */

import { flat, type ScenarioSeparateDeck } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { playerId } from "./ids.js";
import { mustInstance } from "./query.js";
import { resolveValue } from "./select.js";
import { createGame } from "./setup.js";
import type { ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEnvironment, stubMainScheme } from "./testing/fixtures.js";
import { DEFAULT_CARDS, DEFAULT_DECK, defaultPick, settle, TREACHERY, VILLAIN } from "./testing/scenario.js";
import { stubIdentity } from "./testing/fixtures.js";

const NAME = "Stabilized Powers";
const POWERS = ["power-1", "power-2", "power-3", "power-4"].map((id) => stubEnvironment({ id }));
const BUILD = stubAbility("scheme.build", {
  trigger: { kind: "setup" },
  effects: [{ kind: "buildScenarioDeck", name: NAME, from: ["setAside"] }],
});
const SCHEME = stubMainScheme({
  id: "escapee",
  stages: [{ startingThreat: flat(0), targetThreat: flat(99), acceleration: flat(0), aSideAbilities: [BUILD.ref] }],
});
const HERO = stubIdentity({ id: "hero", hp: 10, atk: 1, thw: 1, def: 1, rec: 1, heroHandSize: 5, alterEgoHandSize: 5 });
const DECK: ScenarioSeparateDeck = {
  name: NAME,
  contents: { cardIds: POWERS.map((card) => card.id) },
  discardPile: "none",
  whenEmpty: "remainsEmpty",
};
const deps: EngineDeps = depsOf(BUILD);
const COUNT: ValueSpec = { kind: "scenarioDeckCount", name: NAME };

function game(withBuild: boolean): GameState {
  const result = createGame(
    {
      seed: 3,
      cards: [...DEFAULT_CARDS, HERO, SCHEME, ...POWERS],
      villainCardId: VILLAIN.id,
      mainSchemeCardId: SCHEME.id,
      encounterDeck: Array.from({ length: 10 }, () => TREACHERY.id),
      scenarioDecks: [DECK],
      ...(withBuild ? { setAside: POWERS.map((card) => card.id) } : {}),
      includeIdentitySets: false,
      players: [{ identityCardId: HERO.id, deck: DEFAULT_DECK }],
    },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return settle(result.state, defaultPick, deps);
}
const read = (state: GameState): number =>
  resolveValue(state, COUNT, { selfInstanceId: null, controllerId: playerId("p1"), event: null, bindings: {}, deps });

describe("#1191 a scenario deck made from set-aside cards, and scenarioDeckCount", () => {
  it("1A builds the deck from the four set-aside cards; scenarioDeckCount reads what is left", () => {
    const state = game(true);
    expect(state.scenarioDecks[NAME]!.deck.map((id) => mustInstance(state, id).cardId).sort()).toEqual(
      POWERS.map((card) => card.id as string),
    );
    expect(state.encounterSetAside).toEqual([]);
    expect(read(state)).toBe(4);
    const [top, ...rest] = state.scenarioDecks[NAME]!.deck;
    const drawn: GameState = {
      ...state,
      scenarioDecks: { ...state.scenarioDecks, [NAME]: { ...state.scenarioDecks[NAME]!, deck: rest } },
    };
    expect(top).toBeDefined();
    expect(read(drawn)).toBe(3);
  });

  it("counts 0 for a deck that was never built, or that the game does not have", () => {
    expect(read(game(false))).toBe(0);
    const unknown: ValueSpec = { kind: "scenarioDeckCount", name: "Nope" };
    expect(
      resolveValue(game(true), unknown, {
        selfInstanceId: null,
        controllerId: playerId("p1"),
        event: null,
        bindings: {},
        deps,
      }),
    ).toBe(0);
  });
});
