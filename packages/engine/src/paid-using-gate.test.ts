/**
 * Review of #1175: the `paidUsing` probe (`paidUsingTypesHeard`) runs on every play's pricing, so it is gated on the
 * game itself (`gameHearsPaidUsing`): a registry holding a pack's listener ("after you pay for an event using a [energy]
 * resource", Neptune's Trident) costs nothing in a game none of whose cards prints it.
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { gameHearsPaidUsing, paidUsingTypesHeard } from "./resolve/play-card.js";
import { mustPlayer } from "./query.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const TRIDENT_RESPONSE = stubAbility("gate-trident.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: { on: "cardPaidFor", playerIs: "controller", targetIs: { categories: ["event"] }, paidUsing: "energy" },
  },
  effects: [],
});
const TRIDENT = stubSupport({ id: "gate-trident", cost: 0, abilities: [TRIDENT_RESPONSE.ref] });
const PLUNGE = stubEvent({ id: "gate-plunge", cost: 1 });
const deps: EngineDeps = depsOf(TRIDENT_RESPONSE);

describe("the paidUsing probe is gated on the game's own cards", () => {
  it("a registry with a listener, in a game where no card prints it: nothing to probe", () => {
    const state = gameAtFirstTurn({ cards: [PLUNGE], deps, deck: [PLUNGE.id] });
    expect(gameHearsPaidUsing(state, deps)).toBe(false);
    const plunge = mustPlayer(state, P1).deck[0]!;
    expect(paidUsingTypesHeard(state, deps, P1, plunge)).toEqual([]);
  });

  it("the listener's card in the game (even in the deck) opens the gate, and in play it is heard", () => {
    const state = gameAtFirstTurn({ cards: [PLUNGE, TRIDENT], deps, deck: [PLUNGE.id, TRIDENT.id] });
    expect(gameHearsPaidUsing(state, deps)).toBe(true);
    const inPlay = playerCardIntoPlay(state, TRIDENT.id).state;
    const plunge = Object.keys(inPlay.instances).find((id) => inPlay.instances[id]!.cardId === PLUNGE.id)!;
    expect(paidUsingTypesHeard(inPlay, deps, P1, plunge as never)).toEqual(["energy"]);
  });
});
