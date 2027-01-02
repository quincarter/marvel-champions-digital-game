/**
 * "Give your hero a tough status card. Then, stun and confuse your hero →" (Stolen Unstable Molecules, community pack
 * `ff-annihilus-dh`; #1217): several status cards given as one cost (`AbilityCost.giveStatuses`), in the order listed,
 * after the cost's single `giveStatus` when both are set.
 *
 * - **All or nothing.** RRG 1.8 "Cost" (p. 13): several costs are paid simultaneously; (p. 14) "A player cannot pay
 *   the original cost or any of the additional costs individually". So every entry must name a card in play, and each
 *   recipient must have room for every status card the whole cost gives it at once (RRG 1.8 "Status Cards", p. 41:
 *   one of each type, two stunned or confused with steady, none with stalwart; `statusCapacity`). A hero already
 *   holding a tough status card cannot pay "give your hero a tough status card".
 * - **No recipient discarded halfway** (an engine reading: no RRG entry or ruling covers it). A stunned or confused
 *   card here that would discard its recipient as vulnerable (RRG 1.8 "Vulnerable", p. 48) leaves it out of play for
 *   the cards listed after it, so the cost could not be paid in full on it and is refused up front. A recipient that
 *   vulnerable's discard would leave in play (permanent, "cannot leave play"; `staysThroughVulnerable`, the check the
 *   discard itself makes) stays to take the rest.
 * - **Each card goes through its "would be given" window** (`giveStatusesAsCost`): RRG 1.8 "Initiating Abilities"
 *   (p. 24, step 5) lets interrupts to a cost resolve before it is paid, replacements included. A card replaced there
 *   leaves the cost unpaid and the ability's effects unresolved (`statusGiveNotMade`; the owner's decision of
 *   2026-12-05, #1217 A, cited there). Each card that lands is logged (`statusGiven`) and announced (`statusPlaced`) as any other,
 *   with the ability's card as the source and the payer as the giving player.
 */

import type { AbilityCost, EngineDeps } from "./abilities.js";
import { type Ctx, setFrame } from "./ctx.js";
import { staysThroughVulnerable } from "./effects.js";
import type { FrameId, InstanceId, PlayerId } from "./ids.js";
import { hasKeyword, isVulnerableStatus, statusCapacity } from "./keywords.js";
import { getInstance } from "./query.js";
import type { Frame } from "./resolve/frames.js";
import { giveStatusesAsCost } from "./resolve/status-being-given.js";
import { cardsInPlay, categoriesOf, resolveRef, type EffectContext } from "./select.js";
import type { EffectSpec, StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";
import { STATUS_NAMES, STATUS_RULES, statusesHeld } from "./statuses.js";

type GivenStatus = { readonly status: StatusName; readonly to: TargetRef };

/** Every status card the cost gives, in the order given: `giveStatus` first, then `giveStatuses`. */
function givenStatusEntries(cost: AbilityCost): readonly GivenStatus[] {
  return [...(cost.giveStatus ? [cost.giveStatus] : []), ...(cost.giveStatuses ?? [])];
}

/** The cards in play an entry's `to` names, read with the payer as `you` and the ability's card as `self`. */
function recipientsOf(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  to: TargetRef,
): readonly InstanceId[] {
  const context: EffectContext = { selfInstanceId: sourceId, controllerId: playerId, event: null, bindings: {}, deps };
  const inPlay = cardsInPlay(state);
  return resolveRef(state, to, context).filter((id) => inPlay.includes(id));
}

/** One cost in a payment that gives status cards: the card whose cost it is, the player paying it, and the cost. */
export interface StatusCostPayer {
  readonly sourceId: InstanceId;
  readonly playerId: PlayerId;
  readonly cost: AbilityCost;
}

/** Whether a cost gives any status card (`giveStatus` or `giveStatuses`). */
export const givesStatusCards = (cost: AbilityCost | undefined): cost is AbilityCost =>
  cost !== undefined && (cost.giveStatus !== undefined || (cost.giveStatuses?.length ?? 0) > 0);

/**
 * Whether a cost as written may give a status card, in itself or in any `either` or `conditional` branch: a cheap
 * test on the written cost, before anything is planned.
 */
export function costMayGiveStatus(cost: AbilityCost | undefined): boolean {
  if (!cost) return false;
  if (cost.giveStatus !== undefined || (cost.giveStatuses?.length ?? 0) > 0) return true;
  if (cost.either?.some(costMayGiveStatus)) return true;
  return (
    cost.conditional !== undefined &&
    (costMayGiveStatus(cost.conditional.then) || costMayGiveStatus(cost.conditional.else))
  );
}

/**
 * Why a cost's `giveStatuses` cannot be paid in full now (counting its `giveStatus` with it), or null when it can.
 * Only called for a cost with `giveStatuses`; a lone `giveStatus` keeps its own check in `planGivenCards`.
 */
export function givenStatusesFault(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
): { readonly code: "no_valid_target"; readonly message: string } | null {
  return givenStatusesTogetherFault(state, deps, [{ sourceId, playerId, cost }]);
}

/**
 * Why the status cards several costs of one payment give cannot all be given, or null when they can (issue #1235):
 * two resource abilities that each give your hero a tough status card, a play cost reduction's and the card's own.
 * RRG 1.8 "Cost" (p. 13): the costs of one payment are paid simultaneously, so each recipient must have room for every
 * card all of them give it, counted together in the order given, as one cost's `giveStatuses` is. Each cost's
 * recipients are read with its own payer as `you` and its own card as `self` and as the card giving (`statusCapacity`).
 */
export function givenStatusesTogetherFault(
  state: GameState,
  deps: EngineDeps,
  payers: readonly StatusCostPayer[],
): { readonly code: "no_valid_target"; readonly message: string } | null {
  const named = payers.flatMap(({ sourceId, playerId, cost }) =>
    givenStatusEntries(cost).map(({ status, to }) => ({
      status,
      sourceId,
      ids: recipientsOf(state, deps, sourceId, playerId, to),
    })),
  );
  const empty = named.find(({ ids }) => ids.length === 0);
  if (empty) return { code: "no_valid_target", message: `nothing in play to give a ${empty.status} card` };
  // What each recipient would hold, card by card, in the order the costs give them.
  const held = new Map<InstanceId, Record<StatusName, number>>();
  const discarded = new Set<InstanceId>();
  for (const { status, sourceId, ids } of named) {
    for (const id of ids) {
      const instance = getInstance(state, id);
      if (!instance || !categoriesOf(state, id).includes("character") || discarded.has(id)) {
        return { code: "no_valid_target", message: `${id} cannot be given a ${status} status card` };
      }
      const counts =
        held.get(id) ??
        (Object.fromEntries(STATUS_NAMES.map((name) => [name, statusesHeld(instance.statuses, name)])) as Record<
          StatusName,
          number
        >);
      // The opposite card would be discarded instead (`effects.ts` `giveStatus`), so this one could not be given.
      const { opposes } = STATUS_RULES[status];
      if (opposes && counts[opposes] > 0)
        return { code: "no_valid_target", message: `${id} cannot be given a ${status} status card` };
      if (counts[status] >= statusCapacity(state, id, status, deps, sourceId)) {
        return { code: "no_valid_target", message: `${id} cannot be given another ${status} status card` };
      }
      counts[status] += 1;
      held.set(id, counts);
      // RRG 1.8 "Vulnerable" (p. 48), with steady's second card (`statusActive`); the discard is only attempted, and
      // fails on a character that cannot leave play (RRG 1.8 "Discard", p. 16; "'Cannot'", p. 11).
      const needed = hasKeyword(state, id, "steady", deps) ? 2 : 1;
      const vulnerable =
        isVulnerableStatus(status) && hasKeyword(state, id, "vulnerable", deps) && counts[status] >= needed;
      if (vulnerable && !staysThroughVulnerable(state, deps, id)) discarded.add(id);
    }
  }
  return null;
}

/**
 * The status cards a cost would give, each to every card in play its `to` names, with the room each recipient has
 * for that status now (`statusCapacity`, read with the cost's card as the giver, less what it holds). For narrowing a
 * wallet's status-giving sources to what fits (`legal.ts`); `givenStatusesTogetherFault` stays the one judge.
 */
export function statusCostDemands(
  state: GameState,
  deps: EngineDeps,
  payer: StatusCostPayer,
): readonly { readonly instanceId: InstanceId; readonly status: StatusName; readonly room: number }[] {
  return givenStatusEntries(payer.cost).flatMap(({ status, to }) =>
    recipientsOf(state, deps, payer.sourceId, payer.playerId, to).map((instanceId) => {
      const held = getInstance(state, instanceId)?.statuses[status] ?? 0;
      const room = statusCapacity(state, instanceId, status, deps, payer.sourceId) - held;
      return { instanceId, status, room: Math.max(0, room) };
    }),
  );
}

/** The status cards the cost gives, each to every card in play its `to` names, in order. */
function givenStatusCards(
  ctx: Ctx,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
): readonly { readonly instanceId: InstanceId; readonly status: StatusName }[] {
  return givenStatusEntries(cost).flatMap(({ status, to }) =>
    recipientsOf(ctx.state, ctx.deps, sourceId, playerId, to).map((instanceId) => ({ instanceId, status })),
  );
}

/**
 * Gives the cost's status cards (`giveStatus`, then `giveStatuses`), in order, each to every card in play its `to`
 * names, each through its "would be given" window. `costFor`: the frame the cost pays for, marked unpaid if a card is
 * not given after all: an ability's or a played card's, or the event holding back a form change or an attack not yet
 * made (issue #1235). With none (a stunned attempt's additional attack cost), the windows still open, and a card not
 * given is logged as not given and marks nothing.
 */
export function payGivenStatuses(
  ctx: Ctx,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
  costFor: FrameId | null,
): void {
  const cards = givenStatusCards(ctx, sourceId, playerId, cost);
  if (cards.length > 0) giveStatusesAsCost(ctx, cards, { sourceInstanceId: sourceId, playerId }, costFor);
}

/**
 * The cost's status cards as a held step (`EffectSpec giveCostStatuses`, issue #1235), for a cost paid before the frame
 * it pays for is pushed: a resource ability's cost (`payPayment`, pushed by `announceResourcesSpent` above the card or
 * ability paid for, whose frame it marks through the step frame's `costFor`) and a basic power's additional cost
 * (pushed above the power's `characterWouldAct`, which it marks the same way). The recipients are read as the cost is
 * paid. None when the cost gives no card.
 */
export function givenStatusesStep(
  ctx: Ctx,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
  paidFor: FrameId | null,
): EffectSpec | null {
  const cards = givenStatusCards(ctx, sourceId, playerId, cost);
  if (cards.length === 0) return null;
  return { kind: "giveCostStatuses", cards, sourceInstanceId: sourceId, playerId, paidFor };
}

/** The `giveCostStatuses` step: the cards are given through their windows, unpaid marking `paidFor` or `costFor`. */
export function executeGiveCostStatuses(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: Extract<EffectSpec, { kind: "giveCostStatuses" }>,
): void {
  setFrame(ctx, { ...frame, cursor: frame.cursor + 1 });
  const by = { sourceInstanceId: effect.sourceInstanceId, playerId: effect.playerId };
  giveStatusesAsCost(ctx, effect.cards, by, effect.paidFor ?? frame.costFor ?? null);
}
