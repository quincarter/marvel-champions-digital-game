import type { CardId } from "@mc/content";
import { DEFAULT_DEPS, type EngineDeps } from "./abilities.js";
import type { EffectSpec, Predicate, ValueSpec } from "./spec.js";
import type { InstanceId } from "./ids.js";
import {
  activeAbilityRefs,
  cardsInPlay,
  controllerOf,
  type EffectContext,
  resolveRef,
  resolveValue,
  uncontrolledYouOf,
} from "./select.js";
import type { GameState } from "./state.js";

/** The pile a loss countdown counts: the cards tucked under a card, or the cards in a scenario area. */
export type LossPile =
  | { readonly kind: "tucked"; readonly hostInstanceId: InstanceId }
  | { readonly kind: "scenarioArea"; readonly name: string };

/**
 * A card in play whose own text loses the game once a pile of cards grows to a size: "If there are X facedown cards
 * under this scheme, the players lose the game" (Operation Zero Tolerance, `mut_gen` 32104), "If there are at least
 * 5[per_hero] cards in The Collection, the players lose the game" (The Grand Collection 1B, `gmw` 16073b). `current`
 * is how many cards the pile holds now and `threshold` the count that loses (issue #1343: the table warns as the pile
 * grows, so the loss is no surprise).
 */
export interface LossCountdown {
  readonly instanceId: InstanceId;
  /** The instance's card (a main scheme's A side, whichever face shows): the table draws the face itself. */
  readonly cardId: CardId;
  readonly pile: LossPile;
  readonly current: number;
  readonly threshold: number;
}

/**
 * Every loss countdown live now. Read off the abilities themselves, never off card names: a state check
 * (`stateCheck`) whose effects end the game in a loss and whose condition is "a pile's count is at least N", where the
 * pile is the cards tucked under a card (`countInRef` / `refCount` of a `tuckedUnder` ref) or a scenario area
 * (`scenarioAreaCount`), counted unfiltered. Any other loss condition (threat, a counter) is left out: the table
 * already shows those.
 */
export function lossCountdowns(state: GameState, deps: EngineDeps = DEFAULT_DEPS): readonly LossCountdown[] {
  const found: LossCountdown[] = [];
  for (const instanceId of cardsInPlay(state)) {
    for (const ref of activeAbilityRefs(state, instanceId, deps)) {
      const definition = deps.abilities[ref.id];
      if (definition?.trigger.kind !== "stateCheck") continue;
      if (!definition.effects.some(losesTheGame)) continue;
      const when: Predicate = definition.trigger.when;
      if (when.kind !== "compare" || when.op !== "atLeast") continue;
      const context: EffectContext = {
        selfInstanceId: instanceId,
        controllerId: controllerOf(state, instanceId) ?? uncontrolledYouOf(state, instanceId),
        event: null,
        bindings: {},
        deps,
      };
      const pile = pileOf(state, when.left, context);
      if (pile === null) continue;
      const instance = state.instances[instanceId];
      if (!instance) continue;
      found.push({
        instanceId,
        cardId: instance.cardId,
        pile,
        current: resolveValue(state, when.left, context, deps),
        threshold: resolveValue(state, when.right, context, deps),
      });
    }
  }
  return found;
}

function losesTheGame(effect: EffectSpec): boolean {
  return effect.kind === "endGame" && effect.result === "loss";
}

/**
 * The pile a count reads, or null. Only an unfiltered count: "at least 5 cards in The Collection", not "at least 2
 * allies in it", since every card that goes in has to bring the loss nearer for a warning about it to be true.
 */
function pileOf(state: GameState, value: ValueSpec, context: EffectContext): LossPile | null {
  if (value.kind === "scenarioAreaCount") return value.filter ? null : { kind: "scenarioArea", name: value.name };
  if (value.kind === "countInRef" && Object.keys(value.query).length > 0) return null;
  const ref = value.kind === "countInRef" ? value.cards : value.kind === "refCount" ? value.of : null;
  if (ref?.kind !== "tuckedUnder" || ref.filter) return null;
  const [host] = resolveRef(state, ref.of, context);
  return host === undefined ? null : { kind: "tucked", hostInstanceId: host };
}
