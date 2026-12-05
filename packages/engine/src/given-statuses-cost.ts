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
 *   the cards listed after it, so the cost could not be paid in full on it and is refused up front.
 * - Each card is given through `giveStatus`, so it is logged (`statusGiven`) and announced (`statusPlaced`) as any
 *   other, with the ability's card as the source and the payer as the giving player.
 */

import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Ctx } from "./ctx.js";
import { giveStatus } from "./effects.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { hasKeyword, statusCapacity } from "./keywords.js";
import { getInstance } from "./query.js";
import { cardsInPlay, categoriesOf, resolveRef, type EffectContext } from "./select.js";
import type { StatusName, TargetRef } from "./spec.js";
import type { GameState } from "./state.js";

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
  const entries = givenStatusEntries(cost);
  const named = entries.map(({ status, to }) => ({ status, ids: recipientsOf(state, deps, sourceId, playerId, to) }));
  const empty = named.find(({ ids }) => ids.length === 0);
  if (empty) return { code: "no_valid_target", message: `nothing in play to give a ${empty.status} card` };
  // What each recipient would hold, card by card, in the order the cost gives them.
  const held = new Map<InstanceId, Record<StatusName, number>>();
  const discarded = new Set<InstanceId>();
  for (const { status, ids } of named) {
    for (const id of ids) {
      const instance = getInstance(state, id);
      if (!instance || !categoriesOf(state, id).includes("character") || discarded.has(id)) {
        return { code: "no_valid_target", message: `${id} cannot be given a ${status} status card` };
      }
      const counts = held.get(id) ?? { ...instance.statuses };
      if (counts[status] >= statusCapacity(state, id, status, deps, sourceId)) {
        return { code: "no_valid_target", message: `${id} cannot be given another ${status} status card` };
      }
      counts[status] += 1;
      held.set(id, counts);
      // RRG 1.8 "Vulnerable" (p. 48), with steady's second card (`statusActive`).
      const needed = hasKeyword(state, id, "steady", deps) ? 2 : 1;
      if (status !== "tough" && hasKeyword(state, id, "vulnerable", deps) && counts[status] >= needed) {
        discarded.add(id);
      }
    }
  }
  return null;
}

/** Gives the `giveStatuses` entries' cards, in order, each to every card in play its `to` names when it is given. */
export function payGivenStatuses(
  ctx: Ctx,
  sourceId: InstanceId,
  playerId: PlayerId,
  entries: readonly GivenStatus[],
): void {
  for (const { status, to } of entries) {
    for (const id of recipientsOf(ctx.state, ctx.deps, sourceId, playerId, to)) {
      giveStatus(ctx, id, status, { sourceInstanceId: sourceId, playerId });
    }
  }
}
