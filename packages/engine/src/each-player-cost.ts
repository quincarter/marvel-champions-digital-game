/**
 * "Each player exhausts their identity and takes 1 damage →" (`AbilityCost.eachPlayer`, docs/phase7-wave9.md §3.58): a
 * cost every player still in the game pays in kind, whoever initiates the ability.
 *
 * - **All or nothing.** RRG 1.8 "Cost" (p. 13): "If multiple costs for a single card or ability require payment, those
 *   costs must be paid simultaneously", and a cost that cannot be paid in full cannot be paid. One player who cannot
 *   pay their part (an identity already exhausted, one that could not take all the damage) makes the whole cost
 *   unpayable, and the fault names that player's identity.
 * - **Damage is taken, so a tough status card stops the cost.** RRG 1.8 "Cost" (p. 14): "If taking damage is a cost,
 *   that cost is not considered paid unless all of that damage was taken"; FAQ "Focused Rage (#27)" (p. 57): a cost a
 *   tough status card would prevent "cannot be paid". Checked for every player by the same `canTakeCostDamage` a "take
 *   N damage →" cost uses, and settled by the same `settleCostDamage` step: damage an interrupt prevents as it is paid
 *   leaves the ability's effects unresolved.
 * - **At once.** The identities are exhausted together and the damage is one simultaneous deal to every identity, in
 *   player order where an order shows, pushed above the frame being paid for so it resolves before the effects (RRG 1.8
 *   "Cost Arrow Icon", p. 14).
 * - **Each player discards from their own hand** (`discardFromHand`, "Each hero discards 2 cards from hand →", Atlantis,
 *   community pack `ff-namor-dh`; #1218). The card names the players, so each pays from their own hand rather than the
 *   payer from theirs (RRG 1.8 "Cost", p. 13, has a player pay with what they control; the card's text says who). Each
 *   picks their own cards; the picks are named up front in `EACH_PLAYER_DISCARD_SLOT`, as every cost pick is, and one
 *   player who cannot discard that many makes the whole cost unpayable.
 */

import type { AbilityCost, EngineDeps } from "./abilities.js";
import { canTakeCostDamage } from "./cost-damage.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { cardOf, getInstance, getPlayer, playerOrder } from "./query.js";
import type { Frame } from "./resolve/frames.js";
import { cannotChooseToDiscard } from "./rules.js";
import type { EffectSpec } from "./spec.js";
import type { GameState, PlayerState } from "./state.js";

export type EachPlayerCost = NonNullable<AbilityCost["eachPlayer"]>;

/** The frame slot holding the identities an each-player cost's damage is dealt to. */
export const EACH_PLAYER_COST_SLOT = "cost.eachPlayer";

/**
 * The players who pay an each-player cost: those still in the game, in player order; with `heroesOnly`, only those
 * whose identity is in hero form. A client asking players for their picks asks these players and no others.
 */
// "Each hero" = players whose identity is in hero form only; alter-ego players neither pay nor block the cost (RRG v1.8
// "Form, Change Form" p. 20; "Identity" p. 22).
export function eachPlayerCostPayers(state: GameState, heroesOnly?: boolean): readonly PlayerState[] {
  return playerOrder(state).filter((player) => !heroesOnly || player.identity.form === "hero");
}

/**
 * Every identity that pays an each-player cost (`eachPlayerCostPayers`), in player order. Engine reading (no official
 * source covers it): a `heroesOnly` cost with no player in hero form has nobody to pay it, so it counts as paid; every
 * part of it is checked and paid over this empty list.
 */
export function eachPlayerCostIdentities(state: GameState, heroesOnly?: boolean): readonly InstanceId[] {
  return eachPlayerCostPayers(state, heroesOnly).map((player) => player.identity.instanceId);
}

/**
 * Why an each-player cost cannot be paid right now, naming the first player (in player order) who cannot pay their
 * part, or null when every player can.
 */
export function eachPlayerCostFault(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  cost: EachPlayerCost,
): { readonly code: "already_exhausted" | "insufficient_resources"; readonly message: string } | null {
  for (const identityId of eachPlayerCostIdentities(state, cost.heroesOnly)) {
    const name = cardOf(state, identityId)?.name ?? identityId;
    if (cost.exhaustIdentity && getInstance(state, identityId)?.exhausted) {
      return { code: "already_exhausted", message: `${name} is already exhausted, and each player must exhaust` };
    }
    const damage = cost.damageSelf ?? 0;
    if (damage > 0 && !canTakeCostDamage(state, deps, identityId, sourceId, damage)) {
      return {
        code: "insufficient_resources",
        message: `${name} cannot take all ${damage} damage this cost needs from each player`,
      };
    }
  }
  return null;
}

/**
 * The effects `payCost` pushes for an each-player cost's damage, with `EACH_PLAYER_COST_SLOT` bound to the identities:
 * `amount` to each of them at once (`taken`: no "deals N additional damage" bonus adds to it), then `settleCostDamage`
 * for all of it.
 */
export function eachPlayerCostDamageEffects(
  amount: number,
  identities: number,
  paidFor: Frame<"ability"> | Frame<"playCard"> | null,
): EffectSpec[] {
  const bind = "costDamage";
  return [
    {
      kind: "dealDamage",
      target: { kind: "slot", slot: EACH_PLAYER_COST_SLOT },
      amount: { kind: "const", value: amount },
      taken: true,
      bind,
    },
    { kind: "settleCostDamage", amount: amount * identities, bind, paidFor: paidFor?.frameId ?? null },
  ];
}

/**
 * The cost-choice slot naming the cards each player discards for an each-player hand discard (`discardFromHand`): all
 * paying players' picks in one list. A forced hand (no more candidates than the count) may be left out only while the
 * slot is omitted altogether; once any picks are named, every paying player's are listed, forced ones included.
 */
export const EACH_PLAYER_DISCARD_SLOT = "cost.eachPlayer.discard";

/**
 * The cards in `owner`'s hand they may discard for an each-player hand discard: not the ability's own card, not a card
 * in `excluded` (the payment's cards and the cost's own `discardFromHand` picks), and not one its owner "cannot choose
 * to discard" (System Shock, 21185; `cannotChooseToDiscard`).
 */
export function eachPlayerDiscardCandidates(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  owner: PlayerId,
  excluded: ReadonlySet<InstanceId>,
): readonly InstanceId[] {
  return (getPlayer(state, owner)?.hand ?? []).filter(
    (id) => id !== sourceId && !excluded.has(id) && !cannotChooseToDiscard(state, deps, id),
  );
}

/**
 * The cards an each-player hand discard of `count` cards per player discards, in player order (each player's picks in
 * the order named), or why it cannot be paid. `picks` is `costChoices[EACH_PLAYER_DISCARD_SLOT]`: exactly `count`
 * candidates (`eachPlayerDiscardCandidates`) from each player's hand. Omitted, it is forced only when no player holds
 * more candidates than that, and then every candidate is discarded.
 */
export function planEachPlayerDiscard(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  count: number,
  picks: readonly InstanceId[] | undefined,
  excluded: ReadonlySet<InstanceId>,
  heroesOnly?: boolean,
): readonly InstanceId[] | { readonly code: "card_not_in_zone" | "invalid_choice"; readonly message: string } {
  const players = eachPlayerCostPayers(state, heroesOnly);
  const candidates = players.map((player) => ({
    player,
    cards: eachPlayerDiscardCandidates(state, deps, sourceId, player.playerId, excluded),
  }));
  const short = candidates.find(({ cards }) => cards.length < count);
  if (short) {
    const name = cardOf(state, short.player.identity.instanceId)?.name ?? short.player.playerId;
    return { code: "card_not_in_zone", message: `${name} cannot discard ${count} card(s) from hand, and each must` };
  }
  if (picks === undefined) {
    if (candidates.some(({ cards }) => cards.length > count)) {
      return { code: "invalid_choice", message: `each player chooses ${count} card(s) from their hand to discard` };
    }
    return candidates.flatMap(({ cards }) => cards);
  }
  if (new Set(picks).size !== picks.length) return { code: "invalid_choice", message: "duplicate discard choice" };
  const stray = picks.find((id) => !candidates.some(({ cards }) => cards.includes(id)));
  if (stray !== undefined) {
    return { code: "card_not_in_zone", message: `${stray} cannot be discarded from a hand for this cost` };
  }
  const ordered: InstanceId[] = [];
  for (const { player, cards } of candidates) {
    const own = picks.filter((id) => cards.includes(id));
    if (own.length !== count) {
      const name = cardOf(state, player.identity.instanceId)?.name ?? player.playerId;
      return { code: "invalid_choice", message: `${name} must discard exactly ${count} card(s), not ${own.length}` };
    }
    ordered.push(...own);
  }
  return ordered;
}

/**
 * The default picks for an each-player hand discard, so `legalActions` can judge it payable when a player's choice is
 * not forced: the first `count` candidates of each hand, in player order. Null when a player holds too few, so
 * `planCost` says why the cost cannot be paid. The players' own picks replace these.
 */
export function defaultEachPlayerDiscards(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  count: number,
  excluded: ReadonlySet<InstanceId>,
  heroesOnly?: boolean,
): readonly InstanceId[] | null {
  const picks: InstanceId[] = [];
  for (const player of eachPlayerCostPayers(state, heroesOnly)) {
    const cards = eachPlayerDiscardCandidates(state, deps, sourceId, player.playerId, excluded);
    if (cards.length < count) return null;
    picks.push(...cards.slice(0, count));
  }
  return picks;
}
