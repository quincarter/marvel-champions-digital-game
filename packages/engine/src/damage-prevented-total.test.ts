/**
 * Issue #1170: `RuleSpec preventAttackDamageAtMost`, shaped like community pack `brainstorm-dh`'s The Maker: "When The
 * Maker would take 3 or less damage from an attack, if he has a tough status card, prevent all of that damage (he keeps
 * the tough card)." Issue #1180: `TriggerEvent damageTotalPrevented`, shaped like `infamous-iron-man-aqt`'s The Iron
 * Mage: "After Iron Man prevents any amount of damage, ... X is the amount of damage prevented", heard for whatever
 * prevented it (owner decision 2026-12-04).
 *
 * Sources: RRG 1.8 "Damage" (p. 14: tough status cards at step 2, "would take" abilities at step 3; changing the damage
 * taken does not change the damage dealt), "Prevent" (p. 35), "Tough" (p. 44); the Maker's card text puts its check
 * ahead of tough (golden rule; rules-expert verdict 2026-12-04: compared after DEF, "would be dealt" modifiers and
 * constant reductions).
 *
 * Synthetic cards: the constants, the interrupts and the listener sit on supports and reach the villain.
 */

import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps, RuleSpec } from "./abilities.js";
import { replay } from "./engine.js";
import type { GameEvent } from "./events.js";
import type { InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import type { EffectSpec, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubSupport } from "./testing/fixtures.js";
import { copiesOf, gameAtFirstTurn, playerCardIntoPlay, playFree } from "./testing/wave3.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const self: TargetRef = { kind: "self" };
const theVillain: TargetRef = { kind: "villain" };
const VILLAIN = { categories: ["villain"] } as const;

const constant = (id: string, rule: RuleSpec) =>
  stubAbility(`${id}.constant`, {
    trigger: { kind: "constant", rules: [rule] },
    effects: [],
  } satisfies AbilityDefinition);
const interrupt = (id: string, effects: readonly EffectSpec[], wouldBeDealt = false) =>
  stubAbility(`${id}.interrupt`, {
    trigger: {
      kind: "interrupt",
      forced: true,
      ...(wouldBeDealt ? { wouldBeDealt: true } : {}),
      on: { on: "dealDamage", targetIs: VILLAIN },
    },
    effects,
  });

/** The Maker's shape, on the villain: "would take 3 or less damage from an attack, if it has a tough status card". */
const MAKER = constant("maker", {
  kind: "preventAttackDamageAtMost",
  target: VILLAIN,
  amount: 3,
  while: { kind: "hasStatus", of: theVillain, status: "tough" },
});
/** "[The villain] takes 1 less damage from each attack." */
const LESS = constant("less", { kind: "reduceDamageTaken", target: VILLAIN, amount: 1, fromAttack: true });
/** "Prevent all damage to [the villain]." */
const WARD = constant("ward", { kind: "preventAllDamage", target: VILLAIN });
/** Energy Barrier's shape: "When [the villain] would take any amount of damage, prevent 1 of that damage." */
const TRIM = interrupt("trim", [{ kind: "preventDamage", amount: n(1) }]);
/** "When [the villain] would take any amount of damage, reduce that damage to 2." */
const TO2 = interrupt("to2", [{ kind: "reduceDamageTo", amount: n(2) }]);
/** Metal Bracer's shape: "When damage would be dealt to [the villain], reduce that damage by 2." */
const BRACER = interrupt("bracer", [{ kind: "reduceDamage", amount: n(2) }], true);
/** The Iron Mage's shape: "After [the villain] prevents any amount of damage, put X counters here." */
const MAGE = stubAbility("mage.response", {
  trigger: { kind: "response", forced: true, on: { on: "damageTotalPrevented", targetIs: VILLAIN } },
  effects: [{ kind: "addCounters", target: self, counterType: "prevented", amount: { kind: "eventAmount" } }],
} satisfies AbilityDefinition);

const ABILITIES = { MAKER, LESS, WARD, TRIM, TO2, BRACER, MAGE };
type Name = keyof typeof ABILITIES;
const SUPPORTS = Object.fromEntries(
  Object.entries(ABILITIES).map(([name, ability]) => [
    name,
    stubSupport({ id: name.toLowerCase(), cost: 0, abilities: [ability.ref] }),
  ]),
) as Record<Name, ReturnType<typeof stubSupport>>;

/** "Attack the villain for N" and, for 3, "deal 3 damage to the villain" (not an attack). */
const hit = (id: string, amount: number, attack: boolean) => {
  const ability = stubAbility(`${id}.action`, {
    trigger: { kind: "action" },
    effects: [{ kind: attack ? "attack" : "dealDamage", target: theVillain, amount: n(amount) }],
  } as AbilityDefinition);
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
const HITS = {
  attack2: hit("attack2", 2, true),
  attack3: hit("attack3", 3, true),
  attack4: hit("attack4", 4, true),
  attack5: hit("attack5", 5, true),
  zap3: hit("zap3", 3, false),
};
type Hit = keyof typeof HITS;

const deps: EngineDeps = depsOf(...Object.values(ABILITIES), ...Object.values(HITS).map((h) => h.ability));
const CARDS = [...Object.values(SUPPORTS), ...Object.values(HITS).map((h) => h.card)];

/** p1 in hero form with the named supports in play and the villain holding `tough` tough status cards. */
function start(names: readonly Name[], tough: number): { state: GameState; ids: Record<string, InstanceId> } {
  const base = gameAtFirstTurn({
    cards: CARDS,
    deps,
    deck: [...CARDS.map((c) => c.id), ...Object.values(HITS).flatMap((h) => copiesOf(h.card.id, 2))],
  });
  let state: GameState = {
    ...base,
    players: base.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })),
  };
  const ids: Record<string, InstanceId> = {};
  for (const name of names) {
    const placed = playerCardIntoPlay(state, SUPPORTS[name].id);
    state = placed.state;
    ids[name] = placed.id;
  }
  const villain = mustInstance(state, state.villains[0]!.instanceId);
  state = {
    ...state,
    instances: { ...state.instances, [villain.instanceId]: { ...villain, statuses: { ...villain.statuses, tough } } },
  };
  return { state, ids };
}

/** Plays the hit, with the log replayed to the same state. */
function play(state: GameState, which: Hit) {
  const played = playFree(state, deps, HITS[which].card.id);
  const replayed = replay(played.session.log, deps);
  if (!replayed.ok) throw new Error(replayed.error.message);
  expect(replayed.state).toEqual(played.state);
  return played;
}
const villainOf = (state: GameState) => mustInstance(state, state.villains[0]!.instanceId);
const totals = (events: readonly GameEvent[]) =>
  events.flatMap((e) =>
    e.type === "triggerEvent" && e.phase === "resolved" && e.event.kind === "damageTotalPrevented"
      ? [e.event.amount]
      : [],
  );
const counted = (state: GameState, id: InstanceId | undefined) => mustInstance(state, id!).counters["prevented"] ?? 0;

describe("issue #1170: prevent all of an attack's damage of N or less, before a tough status card", () => {
  it("an attack for 3 with a tough status card: all prevented, the tough card kept", () => {
    const { state } = start(["MAKER"], 1);
    const { state: after, events } = play(state, "attack3");
    expect(villainOf(after)).toMatchObject({ damage: 0, statuses: { tough: 1 } });
    const prevented = events.find((e) => e.type === "damagePrevented");
    expect(prevented).toMatchObject({ reason: "effect", amount: 3, preventerInstanceId: expect.any(String) });
  });

  it("an attack for 4: over the limit, so the tough status card prevents it and is discarded", () => {
    const { state } = start(["MAKER"], 1);
    const { state: after, events } = play(state, "attack4");
    expect(villainOf(after)).toMatchObject({ damage: 0, statuses: { tough: 0 } });
    expect(events.some((e) => e.type === "damagePrevented" && e.reason === "tough")).toBe(true);
  });

  it("an attack for 4 that a constant reduces to 3: compared after the reduction, so prevented and the tough card kept", () => {
    const { state } = start(["MAKER", "LESS"], 1);
    const { state: after } = play(state, "attack4");
    expect(villainOf(after)).toMatchObject({ damage: 0, statuses: { tough: 1 } });
  });

  it("without a tough status card the condition fails: an attack for 3 is taken", () => {
    const { state } = start(["MAKER"], 0);
    const { state: after } = play(state, "attack3");
    expect(villainOf(after).damage).toBe(3);
  });

  it("3 damage that is not an attack: not this rule's, so the tough status card prevents it", () => {
    const { state } = start(["MAKER"], 1);
    const { state: after } = play(state, "zap3");
    expect(villainOf(after)).toMatchObject({ damage: 0, statuses: { tough: 0 } });
  });
});

describe("issue #1180: 'after [character] prevents any amount of damage', whatever prevented it", () => {
  it("a tough status card: all 5 of the attack", () => {
    const { state, ids } = start(["MAGE"], 1);
    const { state: after, events } = play(state, "attack5");
    expect(totals(events)).toEqual([5]);
    expect(counted(after, ids["MAGE"])).toBe(5);
  });

  it("a constant reduction: the 1 it took off, with no interrupt window", () => {
    const { state, ids } = start(["MAGE", "LESS"], 0);
    const { state: after, events } = play(state, "attack5");
    expect(villainOf(after).damage).toBe(4);
    expect(totals(events)).toEqual([1]);
    expect(counted(after, ids["MAGE"])).toBe(1);
  });

  it("a 'prevent 1 of that damage' interrupt and a constant reduction ahead of it: one event, the total 2", () => {
    const { state, ids } = start(["MAGE", "LESS", "TRIM"], 0);
    const { state: after, events } = play(state, "attack5");
    expect(villainOf(after).damage).toBe(3);
    expect(totals(events)).toEqual([2]);
    expect(counted(after, ids["MAGE"])).toBe(2);
  });

  it("a 'reduce that damage to 2' interrupt: the 3 it took off", () => {
    const { state, ids } = start(["MAGE", "TO2"], 0);
    const { state: after, events } = play(state, "attack5");
    expect(villainOf(after).damage).toBe(2);
    expect(totals(events)).toEqual([3]);
    expect(counted(after, ids["MAGE"])).toBe(3);
  });

  it("a 'would be dealt' reduction by 2 and a constant reduction: one event, the total 3 (owner decision 2026-12-04)", () => {
    const { state, ids } = start(["MAGE", "BRACER", "LESS"], 0);
    const { state: after, events } = play(state, "attack5");
    expect(villainOf(after).damage).toBe(2);
    expect(totals(events)).toEqual([3]);
    expect(counted(after, ids["MAGE"])).toBe(3);
  });

  it("a 'prevent all damage' constant: all of it, attack or not", () => {
    const { state, ids } = start(["MAGE", "WARD"], 0);
    const { state: after, events } = play(state, "zap3");
    expect(villainOf(after).damage).toBe(0);
    expect(totals(events)).toEqual([3]);
    expect(counted(after, ids["MAGE"])).toBe(3);
  });

  it("the Maker's rule after a constant reduction: 1 reduced plus 3 prevented", () => {
    const { state, ids } = start(["MAGE", "MAKER", "LESS"], 1);
    const { state: after, events } = play(state, "attack4");
    expect(villainOf(after)).toMatchObject({ damage: 0, statuses: { tough: 1 } });
    expect(totals(events)).toEqual([4]);
    expect(counted(after, ids["MAGE"])).toBe(4);
  });

  it("nothing prevented: no event", () => {
    const { state, ids } = start(["MAGE"], 0);
    const { state: after, events } = play(state, "attack2");
    expect(villainOf(after).damage).toBe(2);
    expect(totals(events)).toEqual([]);
    expect(counted(after, ids["MAGE"])).toBe(0);
  });

  it("not announced when nothing listens", () => {
    const { state } = start(["LESS"], 1);
    const { events } = play(state, "attack5");
    expect(events.some((e) => e.type === "triggerEvent" && e.event.kind === "damageTotalPrevented")).toBe(false);
  });
});
