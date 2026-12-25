/**
 * `ChoicePrompt chooseCards.sameCopies` (issue #1677): a search that must find a card and finds only copies of one card
 * in one deck is marked, so the client can take one without asking. A look at the top cards, a search that may take
 * nothing and a search that finds different cards are the player's to answer.
 */
import { describe, expect, it } from "vitest";
import { applyCommand } from "./engine.js";
import type { EffectSpec } from "./spec.js";
import type { InstanceId } from "./ids.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

type ChooseCards = Extract<EffectSpec, { kind: "chooseCards" }>;
const you = { kind: "controller" } as const;

interface Table {
  /** How many of the deck's cards are the copied card, and how many are not (12 of each unless given). */
  readonly copies?: number;
  readonly others?: number;
  /** Moves half of the deck to the discard pile before the ability is used. */
  readonly halfDiscarded?: boolean;
  /** Puts the hand back in the deck, so only the deck holds copies. */
  readonly emptyHand?: boolean;
  /** Puts every copy in the discard pile. */
  readonly copiesDiscarded?: boolean;
}

/** The prompt of the first choice `effect` asks. */
function promptOf(
  effect: EffectSpec,
  { copies = 12, others = 12, halfDiscarded = false, emptyHand = false, copiesDiscarded = false }: Table = {},
) {
  const ability = stubAbility("searcher.action", { trigger: { kind: "action" }, effects: [effect] });
  const searcher = stubSupport({ id: "searcher", cost: 0, abilities: [ability.ref] });
  const copy = stubSupport({ id: "copy", cost: 0 });
  const other = stubSupport({ id: "other", cost: 0 });
  const deps = depsOf(ability);
  const deck = [...Array.from({ length: copies }, () => copy.id), ...Array.from({ length: others }, () => other.id)];
  const placed = playerCardIntoPlay(
    gameAtFirstTurn({ cards: [searcher, copy, other], deps, deck: [searcher.id, ...deck] }),
    searcher.id as never,
  );
  const arranged = copiesDiscarded
    ? discardCopies(placed.state, copy.id)
    : halfDiscarded
      ? discardHalf(placed.state)
      : emptyHand
        ? handToDeck(placed.state)
        : placed.state;
  const used = applyCommand(
    arranged,
    { type: "useAbility", playerId: P1, cardInstanceId: placed.id, abilityId: ability.ref.id, payment: [] },
    deps,
  );
  if (!used.ok) throw new Error(used.error.message);
  const choice = used.state.pendingChoice;
  if (!choice) throw new Error("nothing was asked");
  return choice.prompt;
}

const discardHalf = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) => {
    const half = Math.ceil(player.deck.length / 2);
    return { ...player, deck: player.deck.slice(half), discard: [...player.discard, ...player.deck.slice(0, half)] };
  }),
});

const discardCopies = (state: GameState, cardId: string): GameState => {
  const isCopy = (id: InstanceId): boolean => state.instances[id]?.cardId === cardId;
  return {
    ...state,
    players: state.players.map((player) => ({
      ...player,
      hand: player.hand.filter((id) => !isCopy(id)),
      deck: player.deck.filter((id) => !isCopy(id)),
      discard: [...player.discard, ...[...player.hand, ...player.deck].filter(isCopy)],
    })),
  };
};

const handToDeck = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) => ({ ...player, hand: [], deck: [...player.deck, ...player.hand] })),
});

const promptFor = (from: ChooseCards["from"], min = 1, table?: Table) =>
  promptOf({ kind: "chooseCards", slot: "found", from, chooser: you, min, max: 1 }, table);

const named = { filter: { name: "copy" } };
const deck = { kind: "zone", zone: "deck", player: you } as const;

describe("a search that finds only copies of one card", () => {
  it("is marked when a card must be taken from one deck", () => {
    expect(promptFor({ ...deck, ...named })).toHaveProperty("sameCopies", true);
  });

  it("is marked for a find among several copies too, and not when some are in the discard pile", () => {
    const find: EffectSpec = { kind: "findCard", query: { name: "copy" }, owner: you, to: "play", choose: true };
    expect(promptOf(find, { emptyHand: true })).toHaveProperty("sameCopies", true);
    expect(promptOf(find, { halfDiscarded: true })).not.toHaveProperty("sameCopies");
  });

  it("is not when nothing need be taken, when the cards differ, or when they are not in a deck", () => {
    expect(promptFor({ ...deck, ...named }, 0)).not.toHaveProperty("sameCopies");
    expect(promptFor(deck)).not.toHaveProperty("sameCopies");
    const allCopies = { copies: 24, others: 0 };
    expect(promptFor({ kind: "zone", zone: "hand", player: you }, 1, allCopies)).not.toHaveProperty("sameCopies");
  });

  it("is marked for the last copy in the discard pile too, never for several there: that pile keeps its order", () => {
    const both = { kind: "zone", zone: ["deck", "discard"], player: you, ...named } as const;
    expect(promptFor(both, 1, { copies: 1, copiesDiscarded: true })).toHaveProperty("sameCopies", true);
    expect(promptFor(both, 1, { copies: 2, copiesDiscarded: true })).not.toHaveProperty("sameCopies");
  });

  it("is not for a look at the top cards, nor for copies in the deck and the discard pile", () => {
    const allCopies = { copies: 24, others: 0 };
    const top = { kind: "const", value: 2 } as const;
    expect(promptFor({ ...deck, top }, 1, allCopies)).not.toHaveProperty("sameCopies");
    const both = { kind: "zone", zone: ["deck", "discard"], player: you, ...named } as const;
    expect(promptFor(both, 1, { ...allCopies, halfDiscarded: true })).not.toHaveProperty("sameCopies");
  });
});
