/**
 * "Is the damage of this event being taken as a cost, and what is lost if it is not all taken?" (issue #1655). A view
 * asks it to warn before an interrupt lessens the damage, and the engine to leave the cost unpaid when an interrupt
 * moves the damage to another character (`replaceTriggeringEvent`), so `settles` must know every step that settles one.
 * RRG 1.8 "Cost", p. 14: a cost of taking damage is not
 * paid unless all of it was taken; a cost of dealing damage stays paid, so it answers null here.
 *
 * A cost of taking damage reports what was taken (`ReportTarget`) to the effects frame whose next steps settle it, so
 * the damage is a cost when a step still to come there reads that report. Such a step may be waiting for other damage
 * instead (a "deal damage" resource ability paying for the same ability), which is why the report is followed rather
 * than any settling step found below. There are three, one for each place such a cost is asked:
 * - `settleCostDamage` (`cost-damage.ts`): an ability's or a card's cost.
 * - `settleBasicThwartCost` (`thwart-cost.ts`): a scheme's additional cost to a basic thwart.
 * - an `if` on `THWART_COST_DAMAGE` that cancels the thwart (`askThwartCost`, `resolve/event.ts`): the same scheme cost
 *   when a card's effect thwarts.
 */

import type { AbilityDefinition } from "./abilities.js";
import type { FrameId } from "./ids.js";
import type { EffectSpec } from "./spec.js";
import { resultsDestinations } from "./stack.js";
import type { GameState } from "./state.js";
import { THWART_COST_DAMAGE } from "./thwart-cost.js";

/**
 * What does not happen when the cost is left unpaid; a card being played is then discarded unplayed. "action": a form
 * change, or an attack with an additional cost.
 */
export type DamageCostPaysFor = "ability" | "card" | "action" | "thwart" | "resources";

/** What `effect` settles from the damage recorded under `bind`. */
function settles(effect: EffectSpec, bind: string): DamageCostPaysFor | null {
  if (effect.kind === "settleCostDamage") return effect.bind === bind ? "ability" : null;
  if (bind !== THWART_COST_DAMAGE) return null;
  if (effect.kind === "settleBasicThwartCost") return effect.indirectDamage > 0 ? "thwart" : null;
  if (effect.kind !== "if" || effect.condition.kind !== "not") return null;
  const { of } = effect.condition;
  return of.kind === "varAtLeast" && of.name === `${bind}.amount` ? "thwart" : null;
}

/** See the file header. `eventFrameId`: the frame of the damage's own event. */
export function damageCostPaysFor(state: GameState, eventFrameId: FrameId | null): DamageCostPaysFor | null {
  const frameOf = (id: FrameId | undefined) => state.stack.find((frame) => frame.frameId === id);
  // The cost of a resource ability used in a payment, which then generates nothing (issue #1235).
  const ofResources = (frame: { readonly costFor?: FrameId }): boolean => {
    const settling = frameOf(frame.costFor);
    return settling?.kind === "effects" && settling.effects.some((effect) => effect.kind === "settleResourceCost");
  };
  const event = state.stack.find((frame) => frame.frameId === eventFrameId);
  if (event?.kind !== "event") return null;
  // A member of a simultaneous damage group (indirect damage) reports nowhere itself; its group does.
  const group = event.group ? frameOf(event.group.frameId) : undefined;
  const report = event.reportTo ?? (group?.kind === "damageGroup" ? group.reportTo : null);
  for (const { frameId, prefix } of resultsDestinations(report)) {
    let frame = frameOf(frameId);
    while (frame?.kind === "effects") {
      for (const effect of frame.effects.slice(frame.cursor)) {
        const paysFor = settles(effect, prefix);
        if (paysFor !== "ability") {
          if (paysFor) return paysFor;
          continue;
        }
        if (ofResources(frame)) return "resources";
        const paid = effect.kind === "settleCostDamage" ? frameOf(effect.paidFor ?? undefined) : undefined;
        if (paid?.kind === "playCard") return "card";
        return paid && paid.kind !== "ability" ? "action" : "ability";
      }
      // A branch ("if the resources were spent, take the damage") hands what it recorded back to the frame it is in.
      frame = frame.returnBindingsPrefix === undefined ? frameOf(frame.returnBindingsTo) : undefined;
    }
  }
  return null;
}

/** The effects of an interrupt to damage that prevent or reduce it, which unpreventable damage passes. */
const PREVENTS: ReadonlySet<unknown> = new Set<EffectSpec["kind"]>(["preventDamage", "reduceDamage", "reduceDamageTo"]);
/** Those that stop it happening to the damaged character at all, unpreventable or not. */
const REPLACES: ReadonlySet<unknown> = new Set<EffectSpec["kind"]>(["cancelTriggeringEvent", "replaceTriggeringEvent"]);

type Node = { readonly [key: string]: unknown };

/** Whether `test` holds for any effect in `node`, however deep. */
const anyEffect = (node: unknown, test: (effect: Node) => boolean): boolean => {
  if (Array.isArray(node)) return node.some((child) => anyEffect(child, test));
  if (typeof node !== "object" || node === null) return false;
  return test(node as Node) || Object.values(node).some((child) => anyEffect(child, test));
};

const movesItself = ({ kind, cards }: Node): boolean =>
  kind === "moveCards" && anyEffect(cards, (node) => node.kind === "ref" && (node.ref as Node).kind === "self");

/** "Give that character / your hero a tough status card": to who takes the damage, not to another character. */
const givesItTough = ({ kind, status, target }: Node, onItself: boolean, toIdentity: boolean): boolean => {
  if (kind !== "giveStatus" || status !== "tough") return false;
  const to = (target as Node).kind;
  return to === "eventTarget" || (toIdentity && to === "identityOf") || (onItself && to === "self");
};

/**
 * Whether an interrupt to damage could leave some of it untaken, so a cost of taking it unpaid (`damageCostPaysFor`).
 * Besides what lessens the damage: a tough status card given first, and the damaged character leaving play (Starhawk,
 * 16012, "return him to your hand"), which goes before the damage is placed on it (RRG 1.8 "Damage", p. 14, steps 4 and
 * 5; "Interrupt", p. 25). `unpreventable`: the damage is, so only what moves it or the character matters.
 * `toIdentity`: an identity takes it, so a tough status card for "your hero" stops it.
 */
export function couldLessenDamage(
  ability: AbilityDefinition | undefined,
  {
    unpreventable = false,
    toIdentity = true,
  }: { readonly unpreventable?: boolean; readonly toIdentity?: boolean } = {},
): boolean {
  if (!ability) return false;
  const { trigger, effects } = ability;
  const onItself = "on" in trigger && (trigger.on as { readonly selfIs?: unknown }).selfIs === "target";
  return anyEffect(
    effects,
    (effect) =>
      REPLACES.has(effect.kind) ||
      (onItself && movesItself(effect)) ||
      (!unpreventable && (PREVENTS.has(effect.kind) || givesItTough(effect, onItself, toIdentity))),
  );
}
