/**
 * Issue #1176, Mister Fantastic's Flexibility (community pack `mister-fantastic-dh`): "After you spend a [Superpower]
 * card as a resource or discard it from your hand without it being played, return it to your hand."
 *
 * - `TriggerEvent cardSpentFromHand`: each card spent from a hand to pay, the card its target, heard by a card in play.
 *   `resourcesSpent` lists a payment's cards as its sources, which only the spent card itself can answer ("after you
 *   spend this card"). Pushed with the payment's `resourcesSpent`, and only when an ability hears it.
 * - `cardDiscardedFromHand` with `how: "handSize"`: the end-of-phase discard down to hand size (RRG 1.8 "End of Player
 *   Phase", p. 18, step 1), heard only by a pattern that names it, so "after a card is discarded by an ability" (#922)
 *   still hears abilities' discards only.
 *
 * Synthetic cards only: a support with that response, a counter that hears any hand discard, and cards to spend.
 */

import { describe, expect, it } from "vitest";
import type { EngineDeps, EventPattern } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { handSize, mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { runCommandsPicking } from "./testing/drive.js";
import { stubEvent, stubSupport } from "./testing/fixtures.js";
import { defaultPick, giveCard } from "./testing/scenario.js";
import type { TriggerEvent } from "./trigger-events.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const yours = { playerIs: "controller" } as const;
const POWER_QUERY = { name: "power" };
/** "After you spend a Power card as a resource or discard it from your hand without it being played." */
const FLEX_PATTERN: EventPattern = {
  on: ["cardSpentFromHand", "cardDiscardedFromHand"],
  anyOf: [
    { on: "cardSpentFromHand", ...yours, targetIs: POWER_QUERY },
    { on: "cardDiscardedFromHand", ...yours, targetIs: POWER_QUERY, eventIs: { how: ["effect", "cost", "handSize"] } },
  ],
};
const FLEX_RESPONSE = stubAbility("flex.response", {
  trigger: { kind: "response", forced: true, on: FLEX_PATTERN },
  limit: { count: 1, period: "phase" },
  effects: [{ kind: "moveCards", cards: { kind: "ref", ref: { kind: "eventTarget" } }, to: "hand" }],
});
const FLEX = stubSupport({ id: "flex", cost: 0, abilities: [FLEX_RESPONSE.ref] });
/** "After a card is discarded from your hand by an ability, put a seen counter here." (#922's reading: no `how`.) */
const TICK_RESPONSE = stubAbility("tick.response", {
  trigger: { kind: "response", forced: true, on: { on: "cardDiscardedFromHand", ...yours } },
  effects: [
    { kind: "addCounters", target: { kind: "self" }, counterType: "seen", amount: { kind: "const", value: 1 } },
  ],
});
const TICK = stubSupport({ id: "tick", cost: 0, abilities: [TICK_RESPONSE.ref] });
const POWER = stubEvent({ id: "power", cost: 9, resources: 1 });
const PLAIN = stubEvent({ id: "plain", cost: 9, resources: 1 });
const COSTLY = stubEvent({ id: "costly", cost: 2 });

const HEARD: EngineDeps = depsOf(FLEX_RESPONSE, TICK_RESPONSE);
const UNHEARD: EngineDeps = depsOf(TICK_RESPONSE);

function start(deps: EngineDeps): GameState {
  const game = gameAtFirstTurn({
    cards: [FLEX, TICK, POWER, PLAIN, COSTLY],
    deps,
    deck: [FLEX.id, TICK.id, POWER.id, PLAIN.id, COSTLY.id, ...copiesOf(PLAIN.id, 10)],
  });
  const flex = playerCardIntoPlay(game, FLEX.id).state;
  return playerCardIntoPlay(flex, TICK.id).state;
}

const announced = (events: readonly GameEvent[], kind: TriggerEvent["kind"]) =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === kind ? [e.event] : [],
  );
const hand = (state: GameState) => mustPlayer(state, P1).hand;
const pile = (state: GameState) => mustPlayer(state, P1).discard;
const tickSeen = (state: GameState) => {
  const tick = mustPlayer(state, P1).playArea.find((id) => mustInstance(state, id).cardId === TICK.id)!;
  return mustInstance(state, tick).counters.seen ?? 0;
};

/** P1 plays Costly (2) paying with a Power and a Plain from hand. */
function payWith(deps: EngineDeps) {
  const costly = giveCard(start(deps), P1, COSTLY.id);
  const power = giveCard(costly.state, P1, POWER.id);
  const plain = giveCard(power.state, P1, PLAIN.id);
  const command: Command = {
    type: "playCard",
    playerId: P1,
    cardInstanceId: costly.id,
    payment: [{ fromHand: power.id }, { fromHand: plain.id }],
    attachToInstanceId: null,
  };
  return {
    ...runCommandsPicking(plain.state, deps, defaultPick, command),
    costly: costly.id,
    power: power.id,
    plain: plain.id,
  };
}

describe("cardSpentFromHand: a card in play hears another card spent from hand (issue #1176)", () => {
  it("the spent Power card is the event's target and goes back to the hand; the Plain one stays spent", () => {
    const out = payWith(HEARD);
    expect(announced(out.events, "cardSpentFromHand")).toEqual([
      {
        kind: "cardSpentFromHand",
        instanceId: out.power,
        playerId: P1,
        forPlayerId: P1,
        payingForInstanceId: out.costly,
        purpose: "playCard",
      },
    ]);
    expect(hand(out.state)).toContain(out.power);
    expect(pile(out.state)).toContain(out.plain);
    expect(pile(out.state)).not.toContain(out.power);
    // Spending is not a discard by an ability (RRG 1.8 "Resource", p. 37): the hand-discard counter heard nothing.
    expect(tickSeen(out.state)).toBe(0);
    const replayed = replay(out.session.log, HEARD);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(out.session.state);
  });

  it("with nothing listening, no event is pushed for a spent card", () => {
    const out = payWith(UNHEARD);
    expect(out.events.some((e) => e.type === "triggerEvent" && e.event.kind === "cardSpentFromHand")).toBe(false);
    expect(pile(out.state)).toEqual(expect.arrayContaining([out.power, out.plain]));
  });
});

/** P1's hand: a Power and `plains` Plain cards (test surgery), the turn about to end. */
function withHand(deps: EngineDeps, plains: number): { readonly state: GameState; readonly power: InstanceId } {
  const state = start(deps);
  const seat = mustPlayer(state, P1);
  const pool = [...seat.hand, ...seat.deck];
  const power = pool.find((id) => mustInstance(state, id).cardId === POWER.id)!;
  const others = pool.filter((id) => mustInstance(state, id).cardId === PLAIN.id).slice(0, plains);
  const kept = [power, ...others];
  const rest = pool.filter((id) => !kept.includes(id));
  return {
    power,
    state: {
      ...state,
      players: state.players.map((p) => (p.playerId === P1 ? { ...p, hand: kept, deck: rest, discard: [] } : p)),
    },
  };
}

/** Ends P1's turn and discards `discards` down to hand size; every other choice by default. */
function discardDown(
  deps: EngineDeps,
  discards: (power: InstanceId, hand: readonly InstanceId[]) => readonly InstanceId[],
) {
  const size = handSize(start(deps), P1, deps);
  const { state, power } = withHand(deps, size);
  const step = state.step;
  if (step.kind !== "turn") throw new Error(step.kind);
  let chosen: readonly InstanceId[] = [];
  let asked = 0;
  const pick = (s: GameState): readonly string[] => {
    if (s.pendingChoice?.prompt.kind !== "discardDownToHandSize") return defaultPick(s);
    asked += 1;
    chosen = discards(power, hand(s));
    return chosen.map(String);
  };
  const out = runCommandsPicking(state, deps, pick, { type: "endTurn", playerId: step.activePlayerId });
  expect(asked).toBe(1);
  return { ...out, power, chosen };
}

describe("cardDiscardedFromHand how: 'handSize': the discard down to hand size (issue #1176)", () => {
  it("a Power discarded down to hand size is heard and returned to the hand", () => {
    const out = discardDown(HEARD, (power) => [power]);
    expect(announced(out.events, "cardDiscardedFromHand")).toEqual([
      expect.objectContaining({ instanceId: out.power, playerId: P1, how: "handSize", sourceInstanceId: null }),
    ]);
    expect(hand(out.state)).toContain(out.power);
    expect(pile(out.state)).not.toContain(out.power);
    const replayed = replay(out.session.log, HEARD);
    if (!replayed.ok) throw new Error(replayed.error.message);
    expect(replayed.state).toEqual(out.session.state);
  });

  it("a pattern that does not name handSize never hears it: 'discarded by an ability' stays abilities'", () => {
    const out = discardDown(UNHEARD, (power) => [power]);
    expect(tickSeen(out.state)).toBe(0);
    expect(announced(out.events, "cardDiscardedFromHand")).toEqual([]);
    expect(pile(out.state)).toContain(out.power);
  });

  it("a Plain card discarded down to hand size is not a Power: nothing returns", () => {
    const out = discardDown(HEARD, (power, inHand) => [inHand.find((id) => id !== power)!]);
    expect(hand(out.state)).not.toContain(out.chosen[0]);
    expect(pile(out.state)).toContain(out.chosen[0]);
    expect(tickSeen(out.state)).toBe(0);
  });
});
