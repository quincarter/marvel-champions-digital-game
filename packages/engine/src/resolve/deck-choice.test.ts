/**
 * `EffectSpec chooseDeck` ("look at the top card of any deck", Jessica Drew 04031b; issue #1289) and the deck list it
 * offers (`decksToChoose`). RRG 1.8 "Deck" (p. 15); FFG ruling on Cosmo (Boggs): "any non-villain or non-main scheme
 * deck, such as Red Skull's side-scheme deck"; RRG 1.8 "In Play and Out of Play" (p. 23) for the Holding Cell; the
 * MojoMania insert (p. 11) for the show deck; FFG ruling, January 17, 2026 (5), for the active villain's encounter deck.
 * Synthetic cards only.
 */
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "../abilities.js";
import type { Command } from "../commands.js";
import { applyCommand } from "../engine.js";
import type { InstanceId } from "../ids.js";
import { legalActions } from "../legal.js";
import { activeEncounterDeckId, mustPlayer } from "../query.js";
import type { EffectSpec } from "../spec.js";
import type { GameState, ScenarioDeckState } from "../state.js";
import { depsOf, stubAbility } from "../testing/abilities.js";
import { stubSupport } from "../testing/fixtures.js";
import { gameAtFirstTurn, P1, P2, playerCardIntoPlay } from "../testing/wave3.js";
import { displayNameOf } from "../visibility.js";
import { decksToChoose } from "./deck-choice.js";

const LOOK: AbilityDefinition = {
  trigger: { kind: "action" },
  effects: [
    { kind: "chooseDeck", slot: "deck", chooser: { kind: "controller" }, top: 1 },
    { kind: "lookAt", cards: { kind: "ref", ref: { kind: "slot", slot: "deck" } }, viewer: { kind: "controller" } },
  ] satisfies readonly EffectSpec[],
};
const LOOK_ABILITY = stubAbility("spyglass.action", LOOK);
const SPYGLASS = stubSupport({ id: "spyglass", cost: 0, abilities: [LOOK_ABILITY.ref] });
const deps: EngineDeps = depsOf(LOOK_ABILITY);

function table(players: 1 | 2 = 2) {
  const placed = playerCardIntoPlay(
    gameAtFirstTurn({ cards: [SPYGLASS], deps, players, deck: [SPYGLASS.id] }),
    SPYGLASS.id,
  );
  const use: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: placed.id,
    abilityId: LOOK_ABILITY.ref.id,
    payment: [],
  };
  return { ...placed, use };
}

/** A scenario deck holding `deck`, with the given flags. */
const scenarioDeck = (deck: readonly InstanceId[], flags: Partial<ScenarioDeckState> = {}): ScenarioDeckState => ({
  deck,
  discard: [],
  discardPile: "own",
  whenEmpty: "remainsEmpty",
  contents: {},
  ...flags,
});

/** Moves the encounter deck's top `n` cards out of it (test surgery), to stand in for other decks' cards. */
function takeEncounterCards(state: GameState, n: number): { readonly state: GameState; readonly ids: InstanceId[] } {
  const deckId = activeEncounterDeckId(state);
  const deck = state.encounterDecks[deckId]!;
  return {
    ids: deck.deck.slice(0, n) as InstanceId[],
    state: { ...state, encounterDecks: { ...state.encounterDecks, [deckId]: { ...deck, deck: deck.deck.slice(n) } } },
  };
}

const answer = (state: GameState, ids: readonly string[]): GameState => {
  const choice = state.pendingChoice!;
  const result = applyCommand(
    state,
    { type: "resolveChoice", playerId: choice.playerId, choiceId: choice.choiceId, selectedOptionIds: ids },
    deps,
  );
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
};
const run = (state: GameState, command: Command): GameState => {
  const result = applyCommand(state, command, deps);
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
};
const offered = (state: GameState, sourceId: InstanceId): boolean => {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`expected a turn, got ${actions.kind}`);
  return actions.legal.some((a) => a.action.kind === "useAbility" && a.action.instanceId === sourceId);
};

describe("decksToChoose", () => {
  it("offers the encounter deck and each player's deck, the chooser's own first, labelled for the chooser", () => {
    const { state, id } = table();
    const p2Name = displayNameOf(state, mustPlayer(state, P2).identity.instanceId);
    const decks = decksToChoose(state, P2, id, 1);
    expect(decks.map((d) => d.label)).toEqual([
      "The encounter deck",
      "Your deck",
      `${displayNameOf(state, mustPlayer(state, P1).identity.instanceId)}'s deck`,
    ]);
    expect(decks.map((d) => d.key)).toEqual([
      `encounter:${activeEncounterDeckId(state)}`,
      `player:${P2}`,
      `player:${P1}`,
    ]);
    expect(decks[1]!.top).toEqual([mustPlayer(state, P2).deck[0]]);
    expect(decksToChoose(state, P1, id, 1)[2]!.label).toBe(`${p2Name}'s deck`);
    expect(decksToChoose(state, P1, id, 3)[0]!.top).toHaveLength(3);
  });

  it("offers identity separate decks and scenario decks; not the Holding Cell, the show deck to a player card, or an empty deck", () => {
    const base = table();
    const taken = takeEncounterCards(base.state, 4);
    const [a, b, c, d] = taken.ids as [InstanceId, InstanceId, InstanceId, InstanceId];
    const state: GameState = {
      ...taken.state,
      players: taken.state.players.map((p) =>
        p.playerId === P2
          ? { ...p, separateDecks: { Invocation: { deck: [a], discard: [] }, Ninja: { deck: [], discard: [] } } }
          : p,
      ),
      scenarioDecks: {
        "side-scheme deck": scenarioDeck([b]),
        "Experimental Weapons": scenarioDeck([], { discard: [c] }),
        "Holding Cell": scenarioDeck([c], { topCardInPlay: true }),
        show: scenarioDeck([d], { closedToPlayerCards: true }),
      },
    };
    const p2Name = displayNameOf(state, mustPlayer(state, P2).identity.instanceId);
    const labels = decksToChoose(state, P1, base.id, 1).map((deck) => deck.label);
    expect(labels).toEqual([
      "The encounter deck",
      "Your deck",
      `${p2Name}'s deck`,
      `${p2Name}'s Invocation deck`,
      "The side-scheme deck",
    ]);
    // The show deck is closed to player card effects only: an effect with no player card source may look at it.
    expect(decksToChoose(state, P1, null, 1).map((deck) => deck.label)).toContain("The show deck");
    expect(decksToChoose(state, P1, null, 1).find((deck) => deck.key === "scenario:side-scheme deck")!.top).toEqual([
      b,
    ]);
  });

  it("'each' offers every undefeated villain's encounter deck, labelled by villain; 'active' only the active one's", () => {
    const base = table();
    const taken = takeEncounterCards(base.state, 2);
    const [villain] = taken.state.villains;
    const state: GameState = {
      ...taken.state,
      villains: [...taken.state.villains, { ...villain!, encounterDeckId: "second" as never }],
      encounterDecks: { ...taken.state.encounterDecks, second: { deck: taken.ids, discard: [] } },
      encounterDeckOrder: [...taken.state.encounterDeckOrder, "second" as never],
    };
    const name = displayNameOf(state, villain!.instanceId);
    const each = decksToChoose(state, P1, base.id, 1, "each").filter((deck) => deck.key.startsWith("encounter:"));
    expect(each.map((deck) => deck.label)).toEqual([`${name}'s encounter deck`, `${name}'s encounter deck`]);
    expect(each[1]!.top).toEqual([taken.ids[0]]);
    const active = decksToChoose(state, P1, base.id, 1).filter((deck) => deck.key.startsWith("encounter:"));
    expect(active.map((deck) => deck.label)).toEqual(["The encounter deck"]);
  });
});

describe("EffectSpec chooseDeck", () => {
  it("asks which deck, binds its top card, and the look shows that card; nothing moves", () => {
    const base = table();
    const taken = takeEncounterCards(base.state, 1);
    const [card] = taken.ids as [InstanceId];
    const state: GameState = { ...taken.state, scenarioDecks: { "side-scheme deck": scenarioDeck([card]) } };
    const asked = run(state, base.use);
    expect(asked.pendingChoice?.prompt.kind).toBe("chooseOption");
    const labels = asked.pendingChoice!.options.map((o) => o.label);
    expect(labels.at(-1)).toBe("The side-scheme deck");
    // Each option names its deck by key, never by its place in the list.
    expect(asked.pendingChoice!.options.at(-1)?.optionId).toBe("scenario:side-scheme deck");

    const looking = answer(asked, ["scenario:side-scheme deck"]);
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([card]);
    const done = answer(looking, []);
    expect(done.pendingChoice).toBeNull();
    expect(done.scenarioDecks["side-scheme deck"]!.deck).toEqual([card]);
  });

  it("with one deck to look at, binds it without asking", () => {
    const base = table(1);
    const deckId = activeEncounterDeckId(base.state);
    const state: GameState = {
      ...base.state,
      players: base.state.players.map((p) => ({ ...p, deck: [] })),
      encounterDecks: { ...base.state.encounterDecks, [deckId]: { ...base.state.encounterDecks[deckId]!, deck: [] } },
      scenarioDecks: {},
    };
    const deck = mustPlayer(base.state, P1).deck;
    const onlyOwn: GameState = { ...state, players: state.players.map((p) => ({ ...p, deck })) };
    const looking = run(onlyOwn, base.use);
    expect(looking.pendingChoice?.prompt).toEqual({ kind: "lookAt" });
    expect(looking.pendingChoice?.options.map((o) => o.optionId)).toEqual([deck[0]]);
  });

  it("with no deck to look at, the ability is not offered and is refused", () => {
    const base = table(1);
    const deckId = activeEncounterDeckId(base.state);
    const state: GameState = {
      ...base.state,
      players: base.state.players.map((p) => ({ ...p, deck: [] })),
      encounterDecks: { ...base.state.encounterDecks, [deckId]: { ...base.state.encounterDecks[deckId]!, deck: [] } },
      scenarioDecks: {},
    };
    expect(offered(state, base.id)).toBe(false);
    const result = applyCommand(state, base.use, deps);
    expect(result.ok).toBe(false);
    expect(offered(base.state, base.id)).toBe(true);
  });
});
