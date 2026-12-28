/**
 * What an environment's own text is counting toward, so a table can show it as a bar ("2/3 chimes", "4/9 damage"): the
 * damage it breaks at, the threat or counters its state checks wait for, a count of counters that flips it, or the
 * counters it entered play with and loses until the last one. Read from the card's abilities on the face in play, the way
 * `threat-goal.ts` reads a threshold: display only, the abilities still decide when anything happens.
 *
 * Engine ask: expose a card's own goal beside `selfDamageThreshold`, and this module can go.
 */
import {
  activeAbilityRefs,
  getInstance,
  resolveRef,
  resolveValue,
  type AbilityDefinition,
  type EffectContext,
  type EffectSpec,
  type EngineDeps,
  type GameState,
  type InstanceId,
} from "@mc/engine";
import { breakPointOf } from "./break-point.js";
import { counterGoalsOf } from "./counter-goal.js";
import { threatGoalOf } from "./threat-goal.js";

export interface EnvironmentGoal {
  /** "damage", "threat" or the counter's kind. */
  readonly name: string;
  readonly count: number;
  readonly max: number;
}

interface Reading {
  readonly state: GameState;
  readonly id: InstanceId;
  readonly deps: EngineDeps;
  readonly context: EffectContext;
  readonly abilities: readonly AbilityDefinition[];
}

export function environmentGoalOf(state: GameState, id: InstanceId, deps: EngineDeps): EnvironmentGoal | null {
  const instance = getInstance(state, id);
  if (!instance) return null;
  const held = (name: string): number => instance.counters[name] ?? 0;
  const damageAt = breakPointOf(state, id, deps);
  if (damageAt !== null) return { name: "damage", count: instance.damage, max: damageAt };
  const threat = threatGoalOf(state, id, deps);
  if (threat) return { name: "threat", count: Math.max(0, instance.threat), max: threat.goal };
  const waited = Object.entries(counterGoalsOf(state, id, deps))[0];
  if (waited) return { name: waited[0], count: held(waited[0]), max: waited[1] };
  const reading: Reading = {
    state,
    id,
    deps,
    context: { selfInstanceId: id, controllerId: null, event: null, bindings: {}, deps },
    abilities: activeAbilityRefs(state, id, deps).flatMap((ref) => deps.abilities[ref.id] ?? []),
  };
  const flips = flipThreshold(reading);
  if (flips) return { name: flips.name, count: held(flips.name), max: flips.max };
  const countdown = countsDown(reading);
  // It may hold more than it entered with, which the bar shows as full.
  return countdown && { ...countdown, count: held(countdown.name), max: Math.max(countdown.max, held(countdown.name)) };
}

const isEffect = (value: unknown): value is EffectSpec =>
  typeof value === "object" && value !== null && typeof (value as { kind?: unknown }).kind === "string";

/** Every effect of a program, the ones nested in another included. */
function everyEffect(effects: readonly EffectSpec[]): readonly EffectSpec[] {
  return effects.flatMap((effect) => [
    effect,
    ...everyEffect(
      Object.values(effect).flatMap((field) =>
        Array.isArray(field) ? (field as readonly unknown[]).filter(isEffect) : [],
      ),
    ),
  ]);
}

const flipsIt = (reading: Reading, effects: readonly EffectSpec[]): boolean =>
  everyEffect(effects).some(
    (effect) =>
      effect.kind === "flipCard" && resolveRef(reading.state, effect.target, reading.context).includes(reading.id),
  );

/** "If there are at least N counters here, flip this card", wherever its abilities ask it. */
function flipThreshold(reading: Reading): { readonly name: string; readonly max: number } | null {
  for (const effect of everyEffect(reading.abilities.flatMap((ability) => ability.effects))) {
    if (effect.kind !== "if") continue;
    const { condition } = effect;
    if (condition.kind !== "compare" || condition.op !== "atLeast" || condition.left.kind !== "counters") continue;
    const { of, counterType } = condition.left;
    if (!resolveRef(reading.state, of, reading.context).includes(reading.id)) continue;
    if (!flipsIt(reading, effect.then)) continue;
    const max = resolveValue(reading.state, condition.right, reading.context, reading.deps);
    if (max > 0) return { name: counterType, max };
  }
  return null;
}

/** "Enters play with N counters on it. When the last one is removed from here, ...": N, and their kind. */
function countsDown(reading: Reading): { readonly name: string; readonly max: number } | null {
  for (const { trigger } of reading.abilities) {
    if (!("on" in trigger) || trigger.on.on !== "countersRemoved" || trigger.on.selfIs !== "target") continue;
    const name = trigger.on.eventIs && "counterType" in trigger.on.eventIs ? trigger.on.eventIs.counterType : null;
    if (typeof name !== "string" || trigger.on.eventAtMost === undefined) continue;
    const max = enteringCount(reading, name);
    if (max > 0) return { name, max };
  }
  return null;
}

/** How many counters of this kind its own text puts on it as it enters play. */
function enteringCount(reading: Reading, name: string): number {
  for (const { trigger, effects } of reading.abilities) {
    if (!("on" in trigger) || trigger.on.on !== "cardEntersPlay" || trigger.on.selfIs !== "target") continue;
    for (const effect of effects) {
      if (effect.kind !== "addCounters" || effect.counterType !== name || effect.target.kind !== "self") continue;
      return resolveValue(reading.state, effect.amount, reading.context, reading.deps);
    }
  }
  return 0;
}
