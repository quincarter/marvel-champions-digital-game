/**
 * "Is the damage of this event being taken as a cost, and what is lost if it is not all taken?", a read-only query for
 * a view to warn before an interrupt lessens it (issue #1655). RRG 1.8 "Cost", p. 14: a cost of taking damage is not
 * paid unless all of it was taken; a cost of dealing damage stays paid, so it answers null here.
 *
 * It is read off the stack: a cost of taking damage is followed, in the effects frames right under its event, by the
 * step that settles it. There are three, one for each place such a cost is asked:
 * - `settleCostDamage` (`cost-damage.ts`): an ability's or a card's cost.
 * - `settleBasicThwartCost` (`thwart-cost.ts`): a scheme's additional cost to a basic thwart.
 * - an `if` on `THWART_COST_DAMAGE` that cancels the thwart (`askThwartCost`, `resolve/event.ts`): the same scheme cost
 *   when a card's effect thwarts.
 */

import type { AbilityDefinition } from "./abilities.js";
import type { FrameId } from "./ids.js";
import type { EffectSpec } from "./spec.js";
import type { GameState } from "./state.js";
import { THWART_COST_DAMAGE } from "./thwart-cost.js";

/** What does not happen when the cost is left unpaid. */
export type DamageCostPaysFor = "ability" | "thwart";

function settles(effect: EffectSpec): DamageCostPaysFor | null {
  if (effect.kind === "settleCostDamage") return "ability";
  if (effect.kind === "settleBasicThwartCost") return effect.indirectDamage > 0 ? "thwart" : null;
  if (effect.kind !== "if" || effect.condition.kind !== "not") return null;
  const { of } = effect.condition;
  return of.kind === "varAtLeast" && of.name === `${THWART_COST_DAMAGE}.amount` ? "thwart" : null;
}

/** See the file header. `eventFrameId`: the frame of the damage's own event. */
export function damageCostPaysFor(state: GameState, eventFrameId: FrameId | null): DamageCostPaysFor | null {
  const eventAt = state.stack.findIndex((frame) => frame.frameId === eventFrameId);
  if (eventAt < 0) return null;
  // The top of the stack is first. Damage dealt by something else on the way (a window, another event) is not the cost.
  for (const frame of state.stack.slice(eventAt + 1)) {
    if (frame.kind === "damageGroup") continue;
    if (frame.kind !== "effects") return null;
    for (const effect of frame.effects.slice(frame.cursor)) {
      const paysFor = settles(effect);
      if (paysFor) return paysFor;
    }
  }
  return null;
}

/** The effects of an interrupt to damage that leave less of it taken: prevented, reduced, or cancelled or replaced. */
const LESSENS: ReadonlySet<unknown> = new Set<EffectSpec["kind"]>([
  "preventDamage",
  "reduceDamage",
  "reduceDamageTo",
  "cancelTriggeringEvent",
  "replaceTriggeringEvent",
]);

const lessens = (node: unknown): boolean => {
  if (Array.isArray(node)) return node.some(lessens);
  if (typeof node !== "object" || node === null) return false;
  return LESSENS.has((node as { readonly kind?: unknown }).kind) || Object.values(node).some(lessens);
};

/** Whether an interrupt to damage could leave some of it untaken, so a cost of taking it unpaid (`damageCostPaysFor`). */
export const couldLessenDamage = (ability: AbilityDefinition | undefined): boolean =>
  ability !== undefined && lessens(ability.effects);
