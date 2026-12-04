/**
 * Issue #1184: "after X heals N or more damage" (`on.healed`) hears healing paid as a cost (`AbilityCost.healIdentity`,
 * `healCharacter`), announced as a `healDamage` event (`paidAsCost`, the payer its player) when something listens.
 * Synthetic response shaped like community pack `the-thing-dh`'s Ever-Lovin' Blue-Eyed Thing.
 *
 * Sources: RRG 1.8 "Cost" (p. 13): a cost is paid at once, so the damage is healed before the announcement; "Cost
 * Arrow Icon" (p. 14): responses to the cost resolve before the text after the arrow; "Heal" (p. 22).
 */

import type { AbilityId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityCost, AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance, mustPlayer } from "./query.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubSupport } from "./testing/fixtures.js";
import { TREACHERY } from "./testing/scenario.js";
import { copiesOf, gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const yourIdentity = { kind: "identityOf", player: { kind: "controller" } } as const;

/** `response(after.healed(YOUR_IDENTITY, { atLeast: 4, byYou: true }), giveTough(yourIdentity))`, forced. */
const THING_RESPONSE = stubAbility(
  "thing.response",
  def({
    trigger: {
      kind: "response",
      forced: true,
      on: {
        on: "healDamage",
        targetIs: { categories: ["identity"], controller: "you" },
        requireResults: { amount: 4 },
        playerIs: "controller",
      },
    },
    effects: [{ kind: "giveStatus", target: yourIdentity, status: "tough" }],
  }),
);
const THING = stubSupport({ id: "thing", cost: 0, abilities: [THING_RESPONSE.ref] });

/** "Action: <cost> → place a '<id>' counter on your identity." */
const costAction = (id: string, cost: AbilityCost) => {
  const ability = stubAbility(
    `${id}.action`,
    def({
      trigger: { kind: "action" },
      cost,
      effects: [{ kind: "addCounters", target: yourIdentity, counterType: id, amount: { kind: "const", value: 1 } }],
    }),
  );
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
};
/** "Heal 4 damage from your identity →". */
const MEND4 = costAction("mend4", { healIdentity: 4 });
/** "Heal 3 damage from your identity →". */
const MEND3 = costAction("mend3", { healIdentity: 3 });
/** "Heal 4 damage from a character you control →" (`healCharacter`), the identity the one candidate. */
const PICK4 = costAction("pick4", {
  healCharacter: { slot: "healed", query: { categories: ["identity"], controller: "you" }, amount: 4 },
});

const CARDS = [THING, MEND4.card, MEND3.card, PICK4.card];
const deps = depsOf(THING_RESPONSE, MEND4.ability, MEND3.ability, PICK4.ability);
const identityOf = (state: GameState) => mustPlayer(state, P1).identity.instanceId;
const toughOf = (state: GameState) => mustInstance(state, identityOf(state)).statuses.tough ?? 0;
const withDamage = (state: GameState, id: InstanceId, damage: number): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), damage } },
});

/** P1 with `damage` damage, the given cards in play; returns the state and the cost card's instance. */
function start(damage: number, cost: { card: (typeof CARDS)[number] }, ...supports: readonly (typeof THING)[]) {
  let state = gameAtFirstTurn({
    cards: CARDS,
    deps,
    players: 1,
    deck: CARDS.map((card) => card.id),
    encounter: copiesOf(TREACHERY.id, 20),
  });
  for (const support of supports) state = playerCardIntoPlay(state, support.id).state;
  const placed = playerCardIntoPlay(state, cost.card.id);
  return { state: withDamage(placed.state, identityOf(placed.state), damage), costCard: placed.id };
}

/** Uses the cost card's action, settled, with the log replayed to the same state. */
function use(state: GameState, cardInstanceId: InstanceId, abilityId: AbilityId) {
  const command: Command = { type: "useAbility", playerId: P1, cardInstanceId, abilityId, payment: [] };
  const driven = driveSession(startSession(state), deps, [command]);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

const healTriggers = (events: readonly GameEvent[]) =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "healDamage" ? [e.event] : [],
  );
const statusAt = (events: readonly GameEvent[]) => events.findIndex((e) => e.type === "statusGiven");
const counterAt = (events: readonly GameEvent[], type: string) =>
  events.findIndex((e) => e.type === "counterAdded" && e.counterType === type);

describe("issue #1184: `on.healed` hears healing paid as a cost", () => {
  it("a heal-4 identity cost fires 'heals 4 or more', before the text after the cost arrow", () => {
    const { state, costCard } = start(5, MEND4, THING);
    const { state: after, events } = use(state, costCard, MEND4.ability.ref.id);
    expect(mustInstance(after, identityOf(after)).damage).toBe(1);
    expect(events.filter((e) => e.type === "damageHealed")).toHaveLength(1);
    expect(toughOf(after)).toBe(1);
    expect(healTriggers(events)).toMatchObject([
      { targetInstanceId: identityOf(after), amount: 4, playerId: P1, paidAsCost: true, results: { amount: 4 } },
    ]);
    expect(statusAt(events)).toBeGreaterThanOrEqual(0);
    expect(statusAt(events)).toBeLessThan(counterAt(events, "mend4"));
  });

  it("a heal-4 cost on a picked character (`healCharacter`) fires it too", () => {
    const { state, costCard } = start(4, PICK4, THING);
    const { state: after } = use(state, costCard, PICK4.ability.ref.id);
    expect(mustInstance(after, identityOf(after)).damage).toBe(0);
    expect(toughOf(after)).toBe(1);
    expect(mustInstance(after, identityOf(after)).counters.pick4).toBe(1);
  });

  it("a heal-3 cost does not", () => {
    const { state, costCard } = start(5, MEND3, THING);
    const { state: after, events } = use(state, costCard, MEND3.ability.ref.id);
    expect(mustInstance(after, identityOf(after)).damage).toBe(2);
    expect(toughOf(after)).toBe(0);
    expect(healTriggers(events)).toEqual([]);
    expect(mustInstance(after, identityOf(after)).counters.mend3).toBe(1);
  });

  it("with nothing listening, the cost heals and no event is pushed", () => {
    const { state, costCard } = start(5, MEND4);
    const { state: after, events } = use(state, costCard, MEND4.ability.ref.id);
    expect(mustInstance(after, identityOf(after)).damage).toBe(1);
    expect(mustInstance(after, identityOf(after)).counters.mend4).toBe(1);
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "healDamage")).toBe(false);
  });
});
