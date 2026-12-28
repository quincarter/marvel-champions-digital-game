/**
 * What an environment's own text is counting toward and what happens there, so a table can show it as a bar ("2 / 3
 * chimes", "4 / 9 damage", "2 locks left"). Read from the card's abilities on the face in play, the way
 * `threat-goal.ts` reads a threshold, with the conditions an instruction stands under taken into account: Bell Tower's
 * two "flip this card" lines share one program, and only the one for the face in play counts. Display only: the
 * abilities still decide when anything happens.
 *
 * Engine ask: expose a card's own goal beside `selfDamageThreshold`, and this module can go.
 */
import {
  activeAbilityRefs,
  evaluate,
  getInstance,
  resolveRef,
  resolveValue,
  type AbilityDefinition,
  type EffectContext,
  type EffectSpec,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type Predicate,
} from "@mc/engine";
import { breakPointOf } from "./break-point.js";
import { counterGoalsOf } from "./counter-goal.js";
import { threatGoalOf } from "./threat-goal.js";

export type GoalOutcome = "flip" | "loss" | "win";

export interface EnvironmentGoal {
  /** "damage", "threat" or the counter's kind. */
  readonly name: string;
  readonly count: number;
  readonly max: number;
  /** The count runs down to none: `max` is what it started from. */
  readonly down?: true;
  /** What happens there; null where it is something the table has no short word for. */
  readonly outcome: GoalOutcome | null;
}

interface Reading {
  readonly state: GameState;
  readonly id: InstanceId;
  readonly deps: EngineDeps;
  readonly context: EffectContext;
  readonly abilities: readonly AbilityDefinition[];
}

export function environmentGoalOf(state: GameState, id: InstanceId, deps: EngineDeps): EnvironmentGoal | null {
  if (!getInstance(state, id)) return null;
  const reading: Reading = {
    state,
    id,
    deps,
    context: { selfInstanceId: id, controllerId: null, event: null, bindings: {}, deps },
    abilities: activeAbilityRefs(state, id, deps).flatMap((ref) => deps.abilities[ref.id] ?? []),
  };
  return acting(reading) ?? waiting(reading) ?? countsDown(reading);
}

function countOf(reading: Reading, name: string): number {
  const instance = getInstance(reading.state, reading.id)!;
  if (name === "damage") return instance.damage;
  return name === "threat" ? Math.max(0, instance.threat) : (instance.counters[name] ?? 0);
}

const isSelf = (reading: Reading, ref: Parameters<typeof resolveRef>[1]): boolean =>
  resolveRef(reading.state, ref, reading.context).includes(reading.id);

/** A condition on the card's own damage, threat or counters. */
interface Measure {
  readonly name: string;
  /** The count it waits for; "none" for a condition that waits for the last one to go. */
  readonly at: number | "none";
}

function measureOf(reading: Reading, condition: Predicate): Measure | null {
  const value = (amount: Parameters<typeof resolveValue>[1]): number =>
    resolveValue(reading.state, amount, reading.context, reading.deps);
  if (condition.kind === "damagedAtLeast") {
    return isSelf(reading, condition.of) ? { name: "damage", at: condition.amount } : null;
  }
  if (condition.kind === "counterAtLeast") {
    return isSelf(reading, condition.of) ? { name: condition.counterType, at: condition.amount } : null;
  }
  if (condition.kind === "not") {
    const inner = condition.of;
    const last = inner.kind === "counterAtLeast" && inner.amount === 1 && isSelf(reading, inner.of);
    return last ? { name: inner.counterType, at: "none" } : null;
  }
  if (condition.kind !== "compare") return null;
  const { left, op, right } = condition;
  if (left.kind !== "damage" && left.kind !== "threat" && left.kind !== "counters") return null;
  if (!isSelf(reading, left.of)) return null;
  const name = left.kind === "counters" ? left.counterType : left.kind;
  if (op === "atLeast") return { name, at: value(right) };
  return op === "atMost" && value(right) === 0 ? { name, at: "none" } : null;
}

/** An instruction that flips the card or ends the game, under the conditions it stands under. */
interface Branch {
  readonly conditions: readonly { readonly predicate: Predicate; readonly holds: boolean }[];
  readonly outcome: GoalOutcome;
}

const isEffect = (value: unknown): value is EffectSpec =>
  typeof value === "object" && value !== null && typeof (value as { kind?: unknown }).kind === "string";

function outcomeOf(reading: Reading, effect: EffectSpec): GoalOutcome | null {
  if (effect.kind === "endGame") return effect.result === "loss" ? "loss" : "win";
  return effect.kind === "flipCard" && isSelf(reading, effect.target) ? "flip" : null;
}

function branchesOf(reading: Reading, effects: readonly EffectSpec[], conditions: Branch["conditions"]): Branch[] {
  return effects.flatMap((effect): Branch[] => {
    if (effect.kind === "if") {
      const under = (holds: boolean) => [...conditions, { predicate: effect.condition, holds }];
      return [
        ...branchesOf(reading, effect.then, under(true)),
        ...branchesOf(reading, effect.otherwise ?? [], under(false)),
      ];
    }
    const outcome = outcomeOf(reading, effect);
    if (outcome) return [{ conditions, outcome }];
    const nested = Object.values(effect).flatMap((field) =>
      Array.isArray(field) ? (field as readonly unknown[]).filter(isEffect) : [],
    );
    return branchesOf(reading, nested, conditions);
  });
}

const URGENCY: Readonly<Record<GoalOutcome, number>> = { loss: 0, win: 1, flip: 2 };
const urgency = ({ outcome }: { readonly outcome: GoalOutcome | null }): number => (outcome ? URGENCY[outcome] : 3);
const mostUrgent = (a: { readonly outcome: GoalOutcome | null }, b: { readonly outcome: GoalOutcome | null }): number =>
  urgency(a) - urgency(b);

/**
 * Whether a condition is about "you": whoever places the counter or takes the action, whom the table cannot know
 * ahead of time ("if your nemesis minion is in play").
 */
const aboutYou = (predicate: Predicate): boolean => /"kind":"controller"|:"you"/.test(JSON.stringify(predicate));

/** A goal whose reaching flips the card or ends the game: "at 4 or more threat here, the players lose". */
function acting(reading: Reading): EnvironmentGoal | null {
  const branches = reading.abilities.flatMap((ability) => {
    const { trigger } = ability;
    const first = trigger.kind === "stateCheck" ? [{ predicate: trigger.when, holds: true }] : [];
    return branchesOf(reading, ability.effects, first);
  });
  // The most a flip on either face waits for: what a count that runs down started from.
  const full = new Map<string, number>();
  const live: (Measure & { readonly outcome: GoalOutcome | null })[] = [];
  for (const { conditions, outcome } of branches) {
    const measured = conditions.flatMap(({ predicate, holds }) => {
      const measure = holds ? measureOf(reading, predicate) : null;
      return measure ? [{ predicate, measure }] : [];
    });
    const measure = measured.at(-1)?.measure;
    if (!measure) continue;
    if (measure.at !== "none") full.set(measure.name, Math.max(full.get(measure.name) ?? 0, measure.at));
    // Every other condition on the way has to hold now: "if this is the Ringing side". One about "you" cannot be
    // answered yet, so the count stands and what it does is left unsaid.
    const others = conditions.filter(({ predicate }) => !measured.some((each) => each.predicate === predicate));
    const unknown = others.some(({ predicate }) => aboutYou(predicate));
    const open = others.every(
      ({ predicate, holds }) => aboutYou(predicate) || evaluate(reading.state, predicate, reading.context) === holds,
    );
    if (open) live.push({ ...measure, outcome: unknown ? null : outcome });
  }
  const [goal] = [...live].sort(mostUrgent);
  if (!goal) return null;
  const count = countOf(reading, goal.name);
  if (goal.at !== "none") return { name: goal.name, count, max: goal.at, outcome: goal.outcome };
  const started = enteringCount(reading, goal.name) || (full.get(goal.name) ?? 0);
  // It may hold more than it started with, which the bar shows as full.
  return started > 0
    ? { name: goal.name, count, max: Math.max(started, count), down: true, outcome: goal.outcome }
    : null;
}

/** A count the card waits for to do something else. */
function waiting(reading: Reading): EnvironmentGoal | null {
  const { state, id, deps } = reading;
  const damageAt = breakPointOf(state, id, deps);
  if (damageAt !== null) return { name: "damage", count: countOf(reading, "damage"), max: damageAt, outcome: null };
  const threat = threatGoalOf(state, id, deps);
  if (threat) return { name: "threat", count: countOf(reading, "threat"), max: threat.goal, outcome: null };
  const waited = Object.entries(counterGoalsOf(state, id, deps))[0];
  return waited ? { name: waited[0], count: countOf(reading, waited[0]), max: waited[1], outcome: null } : null;
}

/** "Enters play with N counters on it. When the last one is removed from here, ...". */
function countsDown(reading: Reading): EnvironmentGoal | null {
  for (const { trigger, effects } of reading.abilities) {
    if (!("on" in trigger) || trigger.on.on !== "countersRemoved" || trigger.on.selfIs !== "target") continue;
    const name = trigger.on.eventIs && "counterType" in trigger.on.eventIs ? trigger.on.eventIs.counterType : null;
    if (typeof name !== "string" || trigger.on.eventAtMost === undefined) continue;
    const started = enteringCount(reading, name);
    if (started === 0) continue;
    const count = countOf(reading, name);
    const [then] = branchesOf(reading, effects, []).sort(mostUrgent);
    return { name, count, max: Math.max(started, count), down: true, outcome: then?.outcome ?? null };
  }
  return null;
}

/** How many counters of this kind its own text puts on it as it enters play or turns over. */
function enteringCount(reading: Reading, name: string): number {
  for (const { trigger, effects } of reading.abilities) {
    if (!/"(cardEntersPlay|cardFlipped)"/.test(JSON.stringify(trigger))) continue;
    for (const effect of effects) {
      if (effect.kind !== "addCounters" || effect.counterType !== name || effect.target.kind !== "self") continue;
      return resolveValue(reading.state, effect.amount, reading.context, reading.deps);
    }
  }
  return 0;
}
