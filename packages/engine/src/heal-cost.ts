/**
 * "Heal 2 damage from an enemy → confuse that enemy" (`AbilityCost.healCharacter`; docs/phase7-wave10-hero-packs.md
 * H3.17): healing damage from a character the payer picks, as a cost. Which characters may be picked, the check of the
 * command's pick, and the payment. `planCost` and `payCost` (`actions.ts`) call these; `legalActions` offers one
 * variant per candidate (`legal.ts`).
 */

import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { CostChoices } from "./commands.js";
import type { Ctx } from "./ctx.js";
import { healDamage } from "./effects.js";
import type { EngineErrorCode } from "./errors.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { getInstance } from "./query.js";
import { cannotBeHealed } from "./rules.js";
import { heard } from "./resolve/triggers.js";
import { cardsInPlay, categoriesOf, type EffectContext, matchesQuery } from "./select.js";
import type { Bindings } from "./stack.js";
import type { GameState } from "./state.js";
import type { TriggerEvent } from "./trigger-events.js";

type HealCost = NonNullable<AbilityCost["healCharacter"]>;

interface CostFault {
  readonly code: EngineErrorCode;
  readonly message: string;
}

/**
 * The characters a heal cost lets the payer pick: in play, matching the cost's query (read with the payer as "you" and
 * the ability's card as "self"), holding at least `amount` damage, and able to be healed by this card. Any player's
 * character and an enemy alike: see `AbilityCost.healCharacter`.
 */
export function healCostChoices(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: HealCost,
  bindings: Bindings = {},
): readonly InstanceId[] {
  const context: EffectContext = { selfInstanceId: sourceId, controllerId: playerId, event: null, bindings, deps };
  return cardsInPlay(state).filter(
    (id) =>
      categoriesOf(state, id).includes("character") &&
      (getInstance(state, id)?.damage ?? 0) >= cost.amount &&
      matchesQuery(state, id, cost.query, context) &&
      !cannotBeHealed(state, deps, id, sourceId),
  );
}

/**
 * Checks a heal cost against the command's pick (`choices[slot]`; forced with one candidate) and returns the binding
 * for it. Nothing is paid.
 */
export function planHealCost(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: HealCost,
  choices: CostChoices,
  bindings: Bindings,
): Bindings | CostFault {
  const candidates = healCostChoices(state, deps, sourceId, playerId, cost, bindings);
  const slot = cost.slot;
  if (candidates.length === 0) {
    return { code: "no_valid_target", message: `no character has ${cost.amount} damage to heal for ${slot}` };
  }
  const named = choices[slot] ?? (candidates.length === 1 ? candidates : undefined);
  if (!named) return { code: "invalid_choice", message: `choose the character to heal for ${slot}` };
  const [pick, ...extra] = named;
  if (!pick || extra.length > 0) return { code: "invalid_choice", message: `choose exactly one card for ${slot}` };
  if (!candidates.includes(pick)) {
    return { code: "no_valid_target", message: `${pick} is not a legal choice for ${slot}` };
  }
  return { [slot]: [pick] };
}

/**
 * Pays a heal cost as planned: `amount` damage is healed from the picked character, by the ability's card. Returns its
 * announcement (`healAsCost`) for the caller to push or hold.
 */
export function payHealCost(
  ctx: Ctx,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: HealCost,
  bindings: Bindings,
): TriggerEvent | null {
  const [pick] = bindings[cost.slot] ?? [];
  return pick === undefined ? null : healAsCost(ctx, pick, cost.amount, sourceId, playerId);
}

/**
 * Heals damage as a cost (`healIdentity`, `healCharacter`) and returns its `healDamage` announcement (`paidAsCost`,
 * `playerId` the payer) when an ability could answer it: "after Ben Grimm heals 4 or more damage" hears healing paid
 * as a cost like any other (issue #1184). A cost is paid at once (RRG 1.8 "Cost", p. 13), so the damage is already
 * healed: response only, with `amount` and `results.amount` what was healed, and its responses resolve before the text after the cost
 * arrow (p. 14). Null when nothing was healed or nothing listens, so a game without such abilities is unchanged.
 */
export function healAsCost(
  ctx: Ctx,
  targetId: InstanceId,
  amount: number,
  sourceId: InstanceId,
  playerId: PlayerId,
): TriggerEvent | null {
  const healed = healDamage(ctx, targetId, amount, sourceId);
  if (healed <= 0) return null;
  const event: TriggerEvent = {
    kind: "healDamage",
    targetInstanceId: targetId,
    amount: healed,
    sourceInstanceId: sourceId,
    playerId,
    paidAsCost: true,
    // Its result is known already: the frame opens at its response window, with no apply step to report it.
    results: { amount: healed },
  };
  return heard(ctx.state, ctx.deps, event) ? event : null;
}
