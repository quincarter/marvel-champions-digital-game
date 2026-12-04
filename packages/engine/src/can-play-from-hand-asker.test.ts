/**
 * `canPlayFromHand` asked by a card still in the hand (an event's `while`, Powerhouse's Manipulation events: "play an
 * aspect or basic [type] from your hand, reducing its resource cost by 1"): that card is read as gone from the hand,
 * as it is once played, so it neither pays nor is played.
 */
import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { InstanceId } from "./ids.js";
import { mustPlayer } from "./query.js";
import { evaluate, type EffectContext } from "./select.js";
import type { Predicate } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf } from "./testing/abilities.js";
import { stubAlly, stubEvent, stubResource } from "./testing/fixtures.js";
import { giveCards } from "./testing/scenario.js";
import { gameAtFirstTurn, P1 } from "./testing/wave3.js";

/** The asking event: worth 2 resources if spent. */
const GATE = stubEvent({ id: "gate", cost: 0, resourceIcons: { physical: 2 } });
const ALLY = stubAlly({ id: "pricey-ally", cost: 3, atk: 1, thw: 1, hp: 1 });
const RES = stubResource({ id: "res", icons: 0, produces: { physical: 2 } });
const CARDS = [GATE, ALLY, RES];
const deps = depsOf();
const DECK: readonly CardId[] = CARDS.flatMap((card) => [card.id, card.id, card.id]);

const PLAY_ALLY_REDUCED: Predicate = {
  kind: "canPlayFromHand",
  player: { kind: "controller" },
  filter: { categories: ["ally"] },
  reduction: { kind: "const", value: 1 },
};

/** P1's hand is exactly these cards; returns the state and their ids. */
function hand(cards: readonly string[]): { state: GameState; ids: InstanceId[] } {
  const base = gameAtFirstTurn({ cards: CARDS, deps, deck: DECK });
  const given = giveCards(base, P1, ...cards);
  const state = {
    ...given.state,
    players: given.state.players.map((p) =>
      p.playerId === P1 ? { ...p, hand: [...given.ids], deck: [...p.deck, ...p.hand] } : p,
    ),
  };
  return { state, ids: [...given.ids] };
}
const askedBy = (selfInstanceId: InstanceId | null): EffectContext => ({
  selfInstanceId,
  controllerId: P1,
  event: null,
  bindings: {},
  deps,
});

describe("canPlayFromHand asked by a card in the hand", () => {
  it("the asker does not pay: the event and a 3-cost ally (2 after the reduction) is not a play", () => {
    const { state, ids } = hand([GATE.id, ALLY.id]);
    const [gate] = ids as [InstanceId];
    expect(evaluate(state, PLAY_ALLY_REDUCED, askedBy(gate))).toBe(false);
    // Asked by nothing in the hand, the same hand reads as it is (the event's 2 resources pay for the ally).
    expect(evaluate(state, PLAY_ALLY_REDUCED, askedBy(null))).toBe(true);
    expect(mustPlayer(state, P1).hand).toContain(gate);
  });

  it("with another resource in the hand it is a play", () => {
    const { state, ids } = hand([GATE.id, ALLY.id, RES.id]);
    expect(evaluate(state, PLAY_ALLY_REDUCED, askedBy(ids[0]!))).toBe(true);
  });
});
