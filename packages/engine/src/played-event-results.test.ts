/**
 * What one played event did, carried by its `cardPlayed` (issues #1202, #1203; `resolve/played-event-results.ts`):
 * each enemy it damaged (an "(attack)" ability's damage included, whose source is the attacking identity and whose
 * card is the event) as slot `played.damagedEnemies` and result `damagedEnemies`, and each different scheme it removed
 * threat from (a "(thwart)" ability's removal included) as slot `played.threatRemovedFrom` and result
 * `threatRemovedFromSchemes`.
 *
 * Synthetic cards shaped like community pack `ff-player-cards-dh`: Afterburn ("After you play an event that damages an
 * enemy, place 1 flame counter on that enemy": one counter on each enemy damaged, the issue's recommended reading) and
 * Force Majeure ("After you remove any amount of threat from 2 or more schemes with a single event").
 */

import { flat, type CardId } from "@mc/content";
import { describe, expect, it } from "vitest";
import type { AbilityDefinition, EngineDeps } from "./abilities.js";
import type { InstanceId } from "./ids.js";
import { mustInstance } from "./query.js";
import type { EffectSpec } from "./spec.js";
import { PLAYED_DAMAGED_ENEMIES_SLOT } from "./stack.js";
import type { CardInstance, GameState } from "./state.js";
import { depsOf, stubAbility } from "./testing/abilities.js";
import { stubEvent, stubMainScheme, stubMinion, stubSideScheme, stubSupport, stubVillain } from "./testing/fixtures.js";
import {
  copiesOf,
  encounterCardInVillainArea,
  gameAtFirstTurn,
  minionEngagedWith,
  playerCardIntoPlay,
  playFree,
} from "./testing/wave3.js";
import { PLAYED_DAMAGED_ENEMIES_RESULT, PLAYED_SCHEMES_RESULT } from "./trigger-events.js";

const n = (value: number) => ({ kind: "const", value }) as const;
const each = (categories: readonly ("minion" | "sideScheme")[]) => ({ kind: "each", query: { categories } }) as const;

const event = (id: string, label: "attack" | "thwart" | null, ...effects: EffectSpec[]) => {
  const definition: AbilityDefinition = {
    trigger: { kind: "action" },
    ...(label ? { label: [label] as const } : {}),
    effects,
  };
  const ability = stubAbility(`${id}.action`, definition);
  return { card: stubEvent({ id, cost: 0, abilities: [ability.ref] }), ability };
};
/** "Hero Action (attack): Deal 2 damage to the villain." Its damage's source is the hero, its card the event. */
const STRIKE = event("strike", "attack", { kind: "attack", target: { kind: "villain" }, amount: n(2) });
/** "Action: Deal 1 damage to each minion." */
const SPLASH = event("splash", null, { kind: "dealDamage", target: each(["minion"]), amount: n(1) });
/** "Action: Remove 1 threat from each side scheme." */
const SWEEP = event("sweep", null, { kind: "removeThreat", target: each(["sideScheme"]), amount: n(1) });
/** "Hero Action (thwart): Remove 1 threat from each side scheme." Its removal's source is the hero. */
const FOIL = event("foil", "thwart", { kind: "removeThreat", target: each(["sideScheme"]), amount: n(1) });
/** "Action: Remove 1 threat from the main scheme." */
const NUDGE = event("nudge", null, { kind: "removeThreat", target: { kind: "mainScheme" }, amount: n(1) });
const EVENTS = [STRIKE, SPLASH, SWEEP, FOIL, NUDGE];

/** Afterburn: a flame counter on each enemy the played event damaged. */
const AFTERBURN_RESPONSE = stubAbility("afterburn.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: {
      on: "cardPlayed",
      targetIs: { categories: ["event"] },
      playerIs: "controller",
      requireResults: { [PLAYED_DAMAGED_ENEMIES_RESULT]: 1 },
    },
  },
  effects: [
    {
      kind: "forEachCard",
      cards: { kind: "slot", slot: PLAYED_DAMAGED_ENEMIES_SLOT },
      slot: "enemy",
      effects: [{ kind: "addCounters", target: { kind: "slot", slot: "enemy" }, counterType: "flame", amount: n(1) }],
    },
  ],
});
/** Force Majeure: a mark on the villain once a played event removed threat from 2 or more schemes. */
const FORCE_RESPONSE = stubAbility("force.response", {
  trigger: {
    kind: "response",
    forced: true,
    on: {
      on: "cardPlayed",
      targetIs: { categories: ["event"] },
      playerIs: "controller",
      requireResults: { [PLAYED_SCHEMES_RESULT]: 2 },
    },
  },
  effects: [{ kind: "addCounters", target: { kind: "villain" }, counterType: "force", amount: n(1) }],
});
const AFTERBURN = stubSupport({ id: "afterburn", cost: 0, abilities: [AFTERBURN_RESPONSE.ref] });
const FORCE = stubSupport({ id: "force", cost: 0, abilities: [FORCE_RESPONSE.ref] });

const GRUNT = stubMinion({ id: "grunt", atk: 0, sch: 0, hp: 6, boostIcons: 0 });
const PLOT_A = stubSideScheme({ id: "plot-a", startingThreat: 3 });
const PLOT_B = stubSideScheme({ id: "plot-b", startingThreat: 3 });
const BOSS = stubVillain({ id: "boss", stages: [{ hp: flat(30), atk: 0, sch: 0 }] });
const MAIN = stubMainScheme({
  id: "main",
  stages: [{ startingThreat: flat(0), targetThreat: flat(40), acceleration: flat(0) }],
});
const ENCOUNTER: readonly CardId[] = [GRUNT.id, GRUNT.id, PLOT_A.id, PLOT_B.id];

const listening = depsOf(AFTERBURN_RESPONSE, FORCE_RESPONSE, ...EVENTS.map((e) => e.ability));
const silent = depsOf(...EVENTS.map((e) => e.ability));

const patch = (state: GameState, id: InstanceId, change: Partial<CardInstance>): GameState => ({
  ...state,
  instances: { ...state.instances, [id]: { ...mustInstance(state, id), ...change } },
});

interface Table {
  readonly state: GameState;
  readonly minions: readonly InstanceId[];
  readonly schemes: readonly InstanceId[];
}

/** The hero in hero form, `minions` engaged grunts, both side schemes at 3 threat, main at 5, and the two supports. */
function table(deps: EngineDeps, minions: 1 | 2, withSupports = true): Table {
  let state = gameAtFirstTurn({
    cards: [AFTERBURN, FORCE, GRUNT, PLOT_A, PLOT_B, ...EVENTS.map((e) => e.card)],
    deps,
    villain: BOSS,
    mainScheme: MAIN,
    encounter: ENCOUNTER,
    deck: [AFTERBURN.id, FORCE.id, ...EVENTS.flatMap((e) => copiesOf(e.card.id, 2))],
  });
  state = { ...state, players: state.players.map((p) => ({ ...p, identity: { ...p.identity, form: "hero" } })) };
  state = patch(state, state.mainScheme.instanceId, { threat: 5 });
  const ids: InstanceId[] = [];
  for (let i = 0; i < minions; i++) {
    const engaged = minionEngagedWith(state, GRUNT.id);
    state = engaged.state;
    ids.push(engaged.id);
  }
  const a = encounterCardInVillainArea(state, PLOT_A.id, 3);
  const b = encounterCardInVillainArea(a.state, PLOT_B.id, 3);
  state = b.state;
  if (withSupports) {
    state = playerCardIntoPlay(state, AFTERBURN.id).state;
    state = playerCardIntoPlay(state, FORCE.id).state;
  }
  return { state, minions: ids, schemes: [a.id, b.id] };
}

const flames = (state: GameState, id: InstanceId): number => mustInstance(state, id).counters?.["flame"] ?? 0;
const forceMarks = (state: GameState): number =>
  mustInstance(state, state.villains[0]!.instanceId).counters?.["force"] ?? 0;

describe("a played event's damaged enemies (#1202, Afterburn)", () => {
  it("an (attack) event damaging one enemy: one flame counter on that enemy", () => {
    const t = table(listening, 2);
    const after = playFree(t.state, listening, STRIKE.card.id).state;
    expect(after.stack).toEqual([]);
    const villain = after.villains[0]!.instanceId;
    expect(mustInstance(after, villain).damage).toBe(2);
    expect(flames(after, villain)).toBe(1);
    for (const id of t.minions) expect(flames(after, id)).toBe(0);
  });

  it("an event damaging two enemies: one flame counter on each", () => {
    const t = table(listening, 2);
    const after = playFree(t.state, listening, SPLASH.card.id).state;
    expect(after.stack).toEqual([]);
    for (const id of t.minions) {
      expect(mustInstance(after, id).damage).toBe(1);
      expect(flames(after, id)).toBe(1);
    }
  });

  it("an event that damaged no enemy is not answered", () => {
    const t = table(listening, 1);
    const after = playFree(t.state, listening, SWEEP.card.id).state;
    expect(flames(after, t.minions[0]!)).toBe(0);
  });

  it("with no listener, the event resolves as before and nothing is left on the stack", () => {
    const t = table(silent, 2, false);
    const after = playFree(t.state, silent, SPLASH.card.id).state;
    expect(after.stack).toEqual([]);
    for (const id of t.minions) {
      expect(mustInstance(after, id).damage).toBe(1);
      expect(flames(after, id)).toBe(0);
    }
  });
});

describe("the schemes a played event removed threat from (#1203, Force Majeure)", () => {
  it("an event that removed threat from 2 schemes: answered", () => {
    const t = table(listening, 1);
    const after = playFree(t.state, listening, SWEEP.card.id).state;
    for (const id of t.schemes) expect(mustInstance(after, id).threat).toBe(2);
    expect(forceMarks(after)).toBe(1);
  });

  it("a (thwart) event, whose removal's source is the hero, that removed threat from 2 schemes: answered", () => {
    const t = table(listening, 1);
    const after = playFree(t.state, listening, FOIL.card.id).state;
    for (const id of t.schemes) expect(mustInstance(after, id).threat).toBe(2);
    expect(forceMarks(after)).toBe(1);
  });

  it("an event that removed threat from 1 scheme: not answered", () => {
    const t = table(listening, 1);
    const after = playFree(t.state, listening, NUDGE.card.id).state;
    expect(mustInstance(after, after.mainScheme.instanceId).threat).toBe(4);
    expect(forceMarks(after)).toBe(0);
  });

  it("a scheme with no threat to remove is not counted", () => {
    const t = table(listening, 1);
    const emptied = patch(t.state, t.schemes[1]!, { threat: 0 });
    const after = playFree(emptied, listening, SWEEP.card.id).state;
    expect(forceMarks(after)).toBe(0);
  });
});
