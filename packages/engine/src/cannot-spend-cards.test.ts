/**
 * `RuleSpec cannotSpendCards` (issue #1174): "You cannot spend cards with a printed [wild] resource." (Restrained Wild
 * Side, community pack `powerhouse-dh`). A matching card is not a payment source anywhere: not listed, not suggested,
 * not counted for whether a card can be played, and a payment naming it is refused. Synthetic cards.
 *
 * Source: RRG 1.8 "'Cannot'" (p. 11); "Resources" / "Cost" (p. 13): spending a card is how it generates resources.
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps } from "./abilities.js";
import { applyCommand, replay, startSession } from "./engine.js";
import type { InstanceId } from "./ids.js";
import { legalActions, paymentFor } from "./legal.js";
import { mustPlayer } from "./query.js";
import { cannotSpendCard } from "./rules.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubEvent, stubResource, stubSupport } from "./testing/fixtures.js";
import { giveCard } from "./testing/scenario.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const LOCK_RULE = stubAbility("lock.constant", {
  trigger: {
    kind: "constant",
    rules: [{ kind: "cannotSpendCards", player: { kind: "controller" }, cards: { printedResource: "wild" } }],
  },
  effects: [],
});
const LOCK = stubSupport({ id: "lock", cost: 0, abilities: [LOCK_RULE.ref] });
const WILD = stubResource({ id: "wild", icons: 1 });
const PLAIN = stubResource({ id: "plain", icons: 0, produces: { physical: 1 } });
const NOTHING = stubAbility("nothing.action", { trigger: { kind: "action" }, effects: [] });
const PRICEY = stubEvent({ id: "pricey", cost: 1, abilities: [NOTHING.ref] });

const deps: EngineDeps = depsOf(LOCK_RULE, NOTHING);

/** P1 with the event and a wild resource in hand, `plain` also in hand when asked, and the lock in play when asked. */
function table(opts: { readonly locked?: boolean; readonly plain?: boolean } = {}) {
  let state: GameState = gameAtFirstTurn({
    cards: [LOCK, WILD, PLAIN, PRICEY],
    deps,
    deck: [LOCK.id, WILD.id, PLAIN.id, PRICEY.id],
  });
  // An empty hand to start from: the opening hand goes back into the deck.
  state = { ...state, players: state.players.map((p) => ({ ...p, deck: [...p.hand, ...p.deck], hand: [] })) };
  if (opts.locked !== false) state = playerCardIntoPlay(state, LOCK.id).state;
  const pricey = giveCard(state, P1, PRICEY.id);
  const wild = giveCard(pricey.state, P1, WILD.id);
  state = wild.state;
  let plain: InstanceId | null = null;
  if (opts.plain !== false) {
    const given = giveCard(state, P1, PLAIN.id);
    state = given.state;
    plain = given.id;
  }
  return { state, pricey: pricey.id, wild: wild.id, plain };
}

const play = (event: InstanceId, payWith: InstanceId) =>
  ({
    type: "playCard",
    playerId: P1,
    cardInstanceId: event,
    payment: [{ fromHand: payWith }],
    attachToInstanceId: null,
  }) as const;

const playable = (state: GameState, card: InstanceId): boolean => {
  const actions = legalActions(state, P1, deps);
  if (actions.kind !== "turn") throw new Error(`not P1's turn: ${actions.kind}`);
  return actions.legal.some((a) => a.action.kind === "playCard" && a.action.instanceId === card);
};

describe('`cannotSpendCards`: "you cannot spend cards with a printed [wild] resource"', () => {
  it("without the rule the wild card is a payment source", () => {
    const t = table({ locked: false, plain: false });
    expect(paymentFor(t.state, P1, { kind: "playCard", instanceId: t.pricey }, {}, deps)?.suggested).toEqual([
      `hand:${t.wild}`,
    ]);
    expect(playable(t.state, t.pricey)).toBe(true);
  });

  it("the wild card is neither offered nor suggested; a card without a wild icon still pays", () => {
    const t = table();
    expect(cannotSpendCard(t.state, deps, P1, t.wild)).toBe(true);
    expect(cannotSpendCard(t.state, deps, P1, t.plain!)).toBe(false);
    const query = paymentFor(t.state, P1, { kind: "playCard", instanceId: t.pricey }, {}, deps);
    expect(query?.sources.map((s) => s.optionId)).toEqual([`hand:${t.plain}`]);
    expect(query?.suggested).toEqual([`hand:${t.plain}`]);
    expect(playable(t.state, t.pricey)).toBe(true);

    const { session } = driveSession(startSession(t.state), deps, [play(t.pricey, t.plain!)]);
    expect(mustPlayer(session.state, P1).discard).toEqual(expect.arrayContaining([t.plain, t.pricey]));
    expect(mustPlayer(session.state, P1).hand).toContain(t.wild);
    const replayed = replay(session.log, deps);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(session.state);
  });

  it("a payment naming the wild card is refused", () => {
    const t = table();
    const refused = applyCommand(t.state, play(t.pricey, t.wild), deps);
    expect(refused.ok).toBe(false);
    if (!refused.ok) expect(refused.error.code).toBe("insufficient_resources");
  });

  it("with only the wild card to pay with, the card cannot be played", () => {
    const t = table({ plain: false });
    expect(playable(t.state, t.pricey)).toBe(false);
    expect(paymentFor(t.state, P1, { kind: "playCard", instanceId: t.pricey }, {}, deps)?.suggested ?? []).toEqual([]);
  });
});
