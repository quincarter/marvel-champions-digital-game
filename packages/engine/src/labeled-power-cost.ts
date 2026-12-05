/**
 * The resources a rule adds to an ally's own "(attack)" or "(thwart)" ability (`RuleSpec additionalPowerCost`,
 * `labeledAbilityPowerCost` in `rules.ts`), folded into the ability's own cost plan and announced once paid.
 *
 * Owner decision (Quin, 2026-12-05, PR #1210; docs/phase7-wave9.md §4.1 Q53 = A): an ally's own labeled ability is an
 * attack or thwart made with the ally (RRG 1.8 "Ally", p. 7). RRG 1.8 "Cost" (p. 13): additional costs are paid
 * "simultaneously with the cost that is being added to", all or none, so the resources join the ability's requirement:
 * `useAbility` refuses a payment that does not cover both (and `legalActions`, which probes it, does not offer the
 * ability), and a trigger window offers the ability only when both can be paid and asks for both in one payment.
 */

import type { EngineDeps } from "./abilities.js";
import { type Ctx, emit } from "./ctx.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { combineRequirements, type ResolvedRequirement } from "./resources.js";
import { labeledAbilityPowerCost, type LabeledPowerCost } from "./rules.js";
import type { GameState } from "./state.js";
import type { AbilityId } from "@mc/content";

/** What a rule adds to `abilityId` used from `sourceId`, or null (the ability's definition read from `deps`). */
export const labeledPowerCostOf = (
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  abilityId: AbilityId,
): LabeledPowerCost | null => labeledAbilityPowerCost(state, deps, sourceId, deps.abilities[abilityId]);

/** `plan` with the rule's resources added to what its payment must cover. */
export function withLabeledPowerCost<P extends { readonly requirement: ResolvedRequirement }>(
  plan: P,
  taxed: LabeledPowerCost | null,
): P {
  return taxed ? { ...plan, requirement: combineRequirements(plan.requirement, taxed.resources) } : plan;
}

/** Logs the rule's resources as paid (`additionalPowerCostPaid`), once the ability's payment has been spent. */
export function announceLabeledPowerCost(ctx: Ctx, playerId: PlayerId, taxed: LabeledPowerCost | null): void {
  if (!taxed) return;
  emit(ctx, {
    type: "additionalPowerCostPaid",
    playerId,
    characterInstanceId: taxed.characterInstanceId,
    power: taxed.power,
    sourceInstanceIds: taxed.sourceInstanceIds,
  });
}
