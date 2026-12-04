/**
 * `CardSelector zone.bottom` (issue #1176): "shuffle the bottom-most 4 cards from your discard pile into your deck"
 * (Atlantis, community pack `namor-ody`). The mirror of `top`: a discard pile's array runs newest first, so its bottom
 * cards are the oldest discards, the array's last elements (`bottommostOnly`). Fewer when the pile holds fewer.
 */

import type { CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { ValueSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent } from "./testing/fixtures.js";
import { copiesOf, gameAtFirstTurn, P1, playFree } from "./testing/wave3.js";

const you = { kind: "controller" } as const;
const n = (value: number): ValueSpec => ({ kind: "const", value });
const sink = (id: string, bottom: ValueSpec, filter?: { readonly name: string }) => {
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action" },
    effects: [
      {
        kind: "moveCards",
        cards: { kind: "zone", zone: "discard", player: you, bottom, ...(filter ? { filter } : {}) },
        to: "deckShuffle",
      },
    ],
  });
  return { ability, card: stubEvent({ id, cost: 0, abilities: [ability.ref] }) };
};
const SINK_TWO = sink("sink-two", n(2));
const SINK_NINE = sink("sink-nine", n(9));
const SINK_NONE = sink("sink-none", n(0));
/** The bottom 3 cards, of which only the Fodder ones. */
const SINK_FODDER = sink("sink-fodder", n(3), { name: "fodder" });
const SINKS = [SINK_TWO, SINK_NINE, SINK_NONE, SINK_FODDER];
const FODDER = stubEvent({ id: "fodder", cost: 9 });
const OTHER = stubEvent({ id: "other", cost: 9 });

const deps: EngineDeps = depsOf(...SINKS.map((s) => s.ability));

/** P1's discard pile, top to bottom: other, fodder, other, fodder (the last the oldest). */
function withPile(): { readonly state: GameState; readonly pile: readonly InstanceId[] } {
  const state = gameAtFirstTurn({
    cards: [FODDER, OTHER, ...SINKS.map((s) => s.card)],
    deps,
    deck: [...SINKS.map((s) => s.card.id), ...copiesOf(FODDER.id, 2), ...copiesOf(OTHER.id, 2)],
  });
  const seat = mustPlayer(state, P1);
  const pool = [...seat.hand, ...seat.deck];
  const of = (card: string) => pool.filter((id) => mustInstance(state, id).cardId === card);
  const [f1, f2] = of(FODDER.id);
  const [o1, o2] = of(OTHER.id);
  const pile = [o1!, f1!, o2!, f2!];
  return {
    pile,
    state: {
      ...state,
      players: state.players.map((p) =>
        p.playerId === P1
          ? {
              ...p,
              hand: p.hand.filter((id) => !pile.includes(id)),
              deck: p.deck.filter((id) => !pile.includes(id)),
              discard: pile,
            }
          : p,
      ),
    },
  };
}

const play = (card: CardId) => {
  const { state, pile } = withPile();
  const out = playFree(state, deps, card);
  // The played event itself lands on top of the pile once it resolves.
  const left = mustPlayer(out.state, P1).discard.filter((id) => pile.includes(id));
  return { pile, left, deck: mustPlayer(out.state, P1).deck };
};

describe("zone selector bottom: the bottom-most N cards of a pile", () => {
  it("takes the bottom 2 (the oldest discards) and leaves the top 2", () => {
    const { pile, left, deck } = play(SINK_TWO.card.id);
    expect(left).toEqual([pile[0], pile[1]]);
    expect(deck).toEqual(expect.arrayContaining([pile[2], pile[3]]));
  });

  it("takes the whole pile when it holds fewer cards", () => {
    const { pile, left, deck } = play(SINK_NINE.card.id);
    expect(left).toEqual([]);
    expect(deck).toEqual(expect.arrayContaining([...pile]));
  });

  it("takes nothing for 0", () => {
    const { pile, left } = play(SINK_NONE.card.id);
    expect(left).toEqual([...pile]);
  });

  it("a filter reads the bottom N cards, not the bottom N matching ones", () => {
    const { pile, left } = play(SINK_FODDER.card.id);
    // The bottom 3 are fodder, other, fodder: both fodder go; the top card (other) and the other stay.
    expect(left).toEqual([pile[0], pile[2]]);
  });
});
