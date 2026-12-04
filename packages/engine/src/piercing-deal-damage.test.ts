/**
 * Issue #1167: "this damage gains piercing" on damage that is no attack's (`EffectSpec dealDamage.piercing`), and
 * `<bind>.toughDiscarded`. Synthetic card shaped like community pack `the-thing-dh`'s Yancy Street Gang: "Action:
 * Exhaust Yancy Street Gang → deal 1 damage to a character. This damage gains piercing. If a tough status card was
 * discarded this way, ready Yancy Street Gang." The target is named here, so the driver makes no choice.
 *
 * Sources: RRG 1.8 "Piercing" (p. 32): before the damage is dealt, each tough status card is discarded from the
 * character, and the damage is then dealt; "Tough" (p. 44): without piercing a tough status card prevents the damage and
 * is discarded instead.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "./abilities.js";
import type { Command } from "./commands.js";
import { replay, startSession } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import type { EffectSpec } from "./spec.js";
import type { StatusCounts } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { driveSession } from "./testing/drive.js";
import { stubAlly, stubSupport } from "./testing/fixtures.js";
import { gameAtFirstTurn, P1, playerCardIntoPlay } from "./testing/wave3.js";

const def = (definition: AbilityDefinition) => definition;
const one = { kind: "const", value: 1 } as const;
const buddy = { kind: "named", name: "buddy" } as const;

/** The Yancy Street Gang shape: exhaust → 1 damage to "buddy" (piercing or not), ready this card if tough went. */
const gang = (id: string, piercing: boolean) => {
  const ability = stubAbility(
    `${id}.action`,
    def({
      trigger: { kind: "action" },
      cost: { exhaustSelf: true },
      effects: [
        {
          kind: "dealDamage",
          target: buddy,
          amount: one,
          ...(piercing ? { piercing: true as const } : {}),
          bind: "hit",
        },
        {
          kind: "if",
          condition: { kind: "varAtLeast", name: "hit.toughDiscarded", amount: 1 },
          then: [{ kind: "ready", target: { kind: "self" } }],
        },
      ] satisfies EffectSpec[],
    }),
  );
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
};
const PIERCING = gang("gang", true);
const PLAIN = gang("plain", false);
const BUDDY = stubAlly({ id: "buddy", cost: 0, atk: 1, thw: 1, hp: 5 });

/** A forced interrupt to damage an ally would take, so the damage gets an interrupt window. */
const onAllyDamage = (id: string, effect: EffectSpec) => {
  const ability = stubAbility(
    `${id}.forced-interrupt`,
    def({
      trigger: { kind: "interrupt", forced: true, on: { on: "dealDamage", targetIs: { categories: ["ally"] } } },
      effects: [effect],
    }),
  );
  return { ability, card: stubSupport({ id, cost: 0, abilities: [ability.ref] }) };
};
/** "When an ally would take damage, put a counter on it": a candidate only, the damage goes ahead. */
const WATCH = onAllyDamage("watch", { kind: "addCounters", target: buddy, counterType: "seen", amount: one });
/** "When an ally would take damage, cancel that damage." */
const BLOCK = onAllyDamage("block", { kind: "cancelTriggeringEvent" });

const CARDS = [PIERCING.card, PLAIN.card, BUDDY, WATCH.card, BLOCK.card];
const deps = depsOf(PIERCING.ability, PLAIN.ability, WATCH.ability, BLOCK.ability);

/** The gang card (and any other supports) in play, and "buddy" with the given statuses. */
function start(gangCard: typeof PIERCING, statuses: Partial<StatusCounts>, ...others: readonly (typeof WATCH)[]) {
  let state = gameAtFirstTurn({ cards: CARDS, deps, deck: CARDS.map((card) => card.id) });
  for (const other of others) state = playerCardIntoPlay(state, other.card.id).state;
  const placed = playerCardIntoPlay(state, gangCard.card.id);
  const ally = playerCardIntoPlay(placed.state, BUDDY.id);
  state = ally.state;
  const target = mustInstance(state, ally.id);
  state = {
    ...state,
    instances: { ...state.instances, [ally.id]: { ...target, statuses: { ...target.statuses, ...statuses } } },
  };
  return { state, gang: placed.id, ally: ally.id, ability: gangCard.ability };
}

/** Uses the gang's action, settled, with the log replayed to the same state. */
function use(setup: ReturnType<typeof start>) {
  const command: Command = {
    type: "useAbility",
    playerId: P1,
    cardInstanceId: setup.gang,
    abilityId: setup.ability.ref.id,
    payment: [],
  };
  const driven = driveSession(startSession(setup.state), deps, [command]);
  const replayed = replay(driven.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(driven.session.state);
  return { state: driven.session.state, events: driven.events };
}

/** Why each status card left the character, as logged (`statusRemoved`). */
const removed = (events: readonly GameEvent[], id: InstanceId) =>
  events.flatMap((e) => (e.type === "statusRemoved" && e.instanceId === id ? [`${e.status}:${e.reason}`] : []));

describe("issue #1167: non-attack damage that gains piercing", () => {
  it("discards the tough status card and still deals the damage; the bind reports it, so the card readies", () => {
    const setup = start(PIERCING, { tough: 1 });
    const { state, events } = use(setup);
    expect(mustInstance(state, setup.ally)).toMatchObject({ damage: 1, statuses: { tough: 0 } });
    expect(removed(events, setup.ally)).toEqual(["tough:piercing"]);
    expect(mustInstance(state, setup.gang).exhausted).toBe(false);
  });

  it("with no tough status card: the damage is dealt and toughDiscarded is 0, so the card stays exhausted", () => {
    const setup = start(PIERCING, {});
    const { state } = use(setup);
    expect(mustInstance(state, setup.ally).damage).toBe(1);
    expect(mustInstance(state, setup.gang).exhausted).toBe(true);
  });

  it("leaves other status cards alone: a stunned, confused ally keeps them", () => {
    const setup = start(PIERCING, { tough: 1, stunned: 1, confused: 1 });
    const { state, events } = use(setup);
    expect(removed(events, setup.ally)).toEqual(["tough:piercing"]);
    expect(mustInstance(state, setup.ally)).toMatchObject({
      damage: 1,
      statuses: { tough: 0, stunned: 1, confused: 1 },
    });
  });

  it("without piercing the tough status card prevents the damage (and is discarded, which the bind also reports)", () => {
    const setup = start(PLAIN, { tough: 1 });
    const { state, events } = use(setup);
    expect(mustInstance(state, setup.ally)).toMatchObject({ damage: 0, statuses: { tough: 0 } });
    expect(removed(events, setup.ally)).toEqual(["tough:preventedDamage"]);
    expect(mustInstance(state, setup.gang).exhausted).toBe(false);
  });

  it("without piercing and without tough: the damage is dealt and nothing readies the card", () => {
    const setup = start(PLAIN, {});
    const { state } = use(setup);
    expect(mustInstance(state, setup.ally).damage).toBe(1);
    expect(mustInstance(state, setup.gang).exhausted).toBe(true);
  });
  it("with an interrupt window (pierced ahead of it): the tough card goes once, the bind reports 1, the card readies", () => {
    const setup = start(PIERCING, { tough: 1 }, WATCH);
    const { state, events } = use(setup);
    expect(removed(events, setup.ally)).toEqual(["tough:piercing"]);
    expect(mustInstance(state, setup.ally)).toMatchObject({ damage: 1, statuses: { tough: 0 }, counters: { seen: 1 } });
    expect(mustInstance(state, setup.gang).exhausted).toBe(false);
  });

  it("an interrupt that cancels the damage after the pierce: tough stays discarded, no damage, the card readies", () => {
    const setup = start(PIERCING, { tough: 1 }, BLOCK);
    const { state, events } = use(setup);
    expect(
      events.some((e) => e.type === "triggerEvent" && e.phase === "cancelled" && e.event.kind === "dealDamage"),
    ).toBe(true);
    expect(removed(events, setup.ally)).toEqual(["tough:piercing"]);
    expect(mustInstance(state, setup.ally)).toMatchObject({ damage: 0, statuses: { tough: 0 } });
    expect(mustInstance(state, setup.gang).exhausted).toBe(false);
  });

  it("a cancelled piercing damage with no tough card to discard reports nothing: the card stays exhausted", () => {
    const setup = start(PIERCING, {}, BLOCK);
    const { state } = use(setup);
    expect(mustInstance(state, setup.ally).damage).toBe(0);
    expect(mustInstance(state, setup.gang).exhausted).toBe(true);
  });
});
