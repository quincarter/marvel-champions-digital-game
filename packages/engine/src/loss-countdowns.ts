import type { AbilityId, CardId } from "@mc/content";
import { DEFAULT_DEPS, type EngineDeps } from "./abilities.js";
import type { AbilityDefinition } from "./abilities.js";
import type { EffectSpec, Predicate, TargetQuery, ValueSpec } from "./spec.js";
import type { InstanceId } from "./ids.js";
import {
  activeAbilityRefs,
  cardsInPlay,
  controllerOf,
  type EffectContext,
  matchesQuery,
  resolveRef,
  resolveValue,
  selectTargets,
  uncontrolledYouOf,
} from "./select.js";
import type { GameState } from "./state.js";

/**
 * What a loss countdown measures. Card counts: the cards tucked under a card, the cards in a scenario area, the cards
 * in the victory display, the cards in play matching a query. Amounts on one card: its counters of a type, its damage,
 * its threat.
 */
export type LossPile =
  | { readonly kind: "tucked"; readonly hostInstanceId: InstanceId }
  | { readonly kind: "scenarioArea"; readonly name: string }
  | { readonly kind: "victoryDisplay" }
  | { readonly kind: "inPlay" }
  | { readonly kind: "counters"; readonly instanceId: InstanceId; readonly counterType: string }
  | { readonly kind: "damage"; readonly instanceId: InstanceId }
  | { readonly kind: "threat"; readonly instanceId: InstanceId };

/**
 * A card in play whose own text loses the game once a measure reaches a count (issue #1343: the table warns as it
 * nears, so the loss is no surprise). Counting up: "If there are X facedown cards under this scheme, the players lose
 * the game" (Operation Zero Tolerance, `mut_gen` 32104), "If there are at least 5[per_hero] cards in The Collection"
 * (The Grand Collection 1B, `gmw` 16073b), "at least 10[per_hero] ratings counters" (The Champion 39003b), "If there
 * are 3 main schemes in the victory display" (Mansion Attack). Counting down: "If there are no Morlock allies in play"
 * (Morlock Siege), "no passage counters" (Shifting Corridors 65037).
 *
 * `current` is the measure now and `threshold` the value that loses: at or above it counting `up`, at or below it
 * counting `down`. `members` are the cards a card count counts, so a reader can tell which cards joined or left it.
 */
export interface LossCountdown {
  readonly instanceId: InstanceId;
  /** The instance's card (a main scheme's A side, whichever face shows): the table draws the face itself. */
  readonly cardId: CardId;
  /** The ability that loses the game: one card can carry two countdowns. */
  readonly abilityId: AbilityId;
  readonly pile: LossPile;
  readonly direction: "up" | "down";
  readonly current: number;
  readonly threshold: number;
  /** The cards counted, for a card count; empty for an amount on a card. */
  readonly members: readonly InstanceId[];
  /**
   * What is measured, as data: two cards that count the same thing against the same number are one countdown (the
   * three Manhattan schemes of Venom Goblin each lose at 2 Symbiote environments in play).
   */
  readonly measure: string;
}

/** How far a loss countdown still is from losing; 0 or less is lost. */
export const lossCountdownLeft = (countdown: Pick<LossCountdown, "direction" | "current" | "threshold">): number =>
  countdown.direction === "up" ? countdown.threshold - countdown.current : countdown.current - countdown.threshold;

/**
 * Every loss countdown live now, read off the abilities themselves, never off card names. A loss is a game end in a
 * loss (`endGame` with `result: "loss"`) under either a state check whose condition is the comparison, or an `if`
 * effect (any trigger) whose condition is the comparison and whose `then` holds the loss. The comparison is a measure
 * `atLeast` a value (up), `atMost` a value (down), or "no such card in play" (`not(exists)`, down to 0). Any other
 * loss condition is left out: the main scheme's threat and the players' hit points are on the table already.
 */
export function lossCountdowns(state: GameState, deps: EngineDeps = DEFAULT_DEPS): readonly LossCountdown[] {
  const found: LossCountdown[] = [];
  for (const instanceId of cardsInPlay(state)) {
    const instance = state.instances[instanceId];
    if (!instance) continue;
    for (const ref of activeAbilityRefs(state, instanceId, deps)) {
      const definition = deps.abilities[ref.id];
      if (!definition) continue;
      const conditions = lossConditionsOf(definition);
      if (conditions.length === 0) continue;
      const context: EffectContext = {
        selfInstanceId: instanceId,
        controllerId: controllerOf(state, instanceId) ?? uncontrolledYouOf(state, instanceId),
        event: null,
        bindings: {},
        deps,
      };
      for (const condition of conditions) {
        const meter = meterOf(state, condition, context, deps);
        if (meter !== null) found.push({ instanceId, cardId: instance.cardId, abilityId: ref.id, ...meter });
      }
    }
  }
  return found;
}

/**
 * The conditions under which `definition` loses the game: a state check's own condition when its effects lose, and the
 * condition of each `if` whose `then` loses. Every one, measurable or not.
 */
export function lossConditionsOf(definition: AbilityDefinition): readonly Predicate[] {
  const conditions: Predicate[] = [];
  if (definition.trigger.kind === "stateCheck" && definition.effects.some(losesTheGame))
    conditions.push(definition.trigger.when);
  collectLossConditions(definition.effects, conditions);
  return conditions;
}

/**
 * Whether a loss condition is one `lossCountdowns` reads as a countdown, judged by its shape alone (a card count's or
 * amount's ref may still find nothing in a given state).
 */
export function isLossCountdownCondition(condition: Predicate): boolean {
  if (condition.kind === "not") return condition.of.kind === "exists";
  return condition.kind === "compare" && condition.op !== "equalTo" && MEASURED.has(condition.left.kind);
}

const MEASURED: ReadonlySet<ValueSpec["kind"]> = new Set([
  "scenarioAreaCount",
  "victoryDisplayCount",
  "count",
  "countInRef",
  "refCount",
  "counters",
  "damage",
  "threat",
]);

function losesTheGame(effect: EffectSpec): boolean {
  return effect.kind === "endGame" && effect.result === "loss";
}

/** The conditions of every `if` in `effects` (nested ones too) whose `then` loses the game. */
function collectLossConditions(effects: readonly EffectSpec[], into: Predicate[]): void {
  for (const effect of effects) {
    if (effect.kind !== "if") continue;
    if (effect.then.some(losesTheGame)) into.push(effect.condition);
    collectLossConditions(effect.then, into);
    if (effect.otherwise) collectLossConditions(effect.otherwise, into);
  }
}

type Meter = Pick<LossCountdown, "pile" | "direction" | "current" | "threshold" | "members" | "measure">;

function meterOf(state: GameState, condition: Predicate, context: EffectContext, deps: EngineDeps): Meter | null {
  if (condition.kind === "not" && condition.of.kind === "exists") {
    const members = selectTargets(state, condition.of.query, context);
    return {
      pile: { kind: "inPlay" },
      direction: "down",
      current: members.length,
      threshold: 0,
      members,
      measure: JSON.stringify(condition.of.query),
    };
  }
  if (condition.kind !== "compare" || condition.op === "equalTo") return null;
  const measured = measureOf(state, condition.left, context);
  if (measured === null) return null;
  return {
    ...measured,
    direction: condition.op === "atLeast" ? "up" : "down",
    measure: JSON.stringify(condition.left),
    current: resolveValue(state, condition.left, context, deps),
    threshold: resolveValue(state, condition.right, context, deps),
  };
}

/** What a value measures, and the cards it counts, or null for a value that is not one measure. */
function measureOf(state: GameState, value: ValueSpec, context: EffectContext): Pick<Meter, "pile" | "members"> | null {
  const filtered = (ids: readonly InstanceId[], filter: TargetQuery | undefined): readonly InstanceId[] =>
    filter ? ids.filter((id) => matchesQuery(state, id, filter, context)) : [...ids];
  switch (value.kind) {
    case "scenarioAreaCount":
      return {
        pile: { kind: "scenarioArea", name: value.name },
        members: filtered(state.scenarioAreas?.[value.name] ?? [], value.filter),
      };
    case "victoryDisplayCount":
      return { pile: { kind: "victoryDisplay" }, members: filtered(state.victoryDisplay, value.filter) };
    case "count":
      return { pile: { kind: "inPlay" }, members: selectTargets(state, value.query, context) };
    case "countInRef":
    case "refCount": {
      const ref = value.kind === "countInRef" ? value.cards : value.of;
      if (ref.kind !== "tuckedUnder") return null;
      const [host] = resolveRef(state, ref.of, context);
      if (host === undefined) return null;
      const ids = [...new Set(resolveRef(state, ref, context))];
      return {
        pile: { kind: "tucked", hostInstanceId: host },
        members: value.kind === "countInRef" ? filtered(ids, value.query) : ids,
      };
    }
    case "counters":
    case "damage":
    case "threat": {
      const [id] = resolveRef(state, value.of, context);
      if (id === undefined) return null;
      const pile: LossPile =
        value.kind === "counters"
          ? { kind: "counters", instanceId: id, counterType: value.counterType }
          : { kind: value.kind, instanceId: id };
      return { pile, members: [] };
    }
    default:
      return null;
  }
}
