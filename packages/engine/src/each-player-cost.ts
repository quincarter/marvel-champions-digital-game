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
 *   picks their own cards, and one player who cannot discard that many makes the whole cost unpayable. The engine asks
 *   each player with a real choice for their own (`payEachPlayerDiscard`), one at a time in player order, each choice
 *   that player's own decision (`PendingChoice.playerId`), so a networked seat answers only for itself (#1218 review).
 *   The command's player may name only their own picks up front (`EACH_PLAYER_DISCARD_SLOT`), and another player's
 *   only where that hand leaves no choice.
 */

import type { AbilityCost, EngineDeps } from "./abilities.js";
import { canTakeCostDamage, COST_NOT_PAID_VAR } from "./cost-damage.js";
import { type Ctx, requestChoice, setFrame } from "./ctx.js";
import { discardFromHand } from "./effects.js";
import type { AbilityId } from "@mc/content";
import { instanceId as asInstanceId, type InstanceId, type PlayerId } from "./ids.js";
import { cardOf, getInstance, getPlayer, locateCard, playerOrder } from "./query.js";
import { addFrameSlots, addFrameVars, type Frame } from "./resolve/frames.js";
import type { ResourcePool } from "./resources.js";
import { cannotChooseToDiscard } from "./rules.js";
import { printedResourcesOf } from "./select.js";
import type { EffectSpec } from "./spec.js";
import type { GameState, PlayerState } from "./state.js";
import { displayNameOf } from "./visibility.js";
import { EngineInvariantError } from "./errors.js";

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
 * The cost-choice slot naming cards discarded up front for an each-player hand discard (`discardFromHand`): the
 * command's player's own picks, and the cards of any hand that leaves no choice (no more candidates than the count).
 * Another player's real choice is theirs alone (#1218 review): naming any of their cards is refused, and every paying
 * player whose picks are not named is asked as the cost is paid (`payEachPlayerDiscard`). A forced hand may be left out.
 * Also the slot the discarded cards are bound to on the frame paid for.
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
  sourceId: InstanceId | null,
  owner: PlayerId,
  excluded: ReadonlySet<InstanceId>,
): readonly InstanceId[] {
  return (getPlayer(state, owner)?.hand ?? []).filter(
    (id) => id !== sourceId && !excluded.has(id) && !cannotChooseToDiscard(state, deps, id),
  );
}

/**
 * `planEachPlayerDiscard`'s answer when some player with a real choice has no picks named: each player is asked for
 * their own as the cost is paid (`payEachPlayerDiscard`), except where `named` holds that player's cards already (the
 * command's player's own picks, a forced hand's cards).
 */
export interface EachPlayerDiscardAsked {
  readonly asked: true;
  readonly named: readonly InstanceId[];
}

/** The plan binding carrying `EachPlayerDiscardAsked.named` to `payCost`, which hands it to `payEachPlayerDiscard`. */
export const EACH_PLAYER_DISCARD_NAMED_SLOT = "cost.eachPlayer.discard.named";

/**
 * The plan var marking an each-player hand discard whose players are asked as it is paid (`EachPlayerDiscardAsked`):
 * `payCost` pushes the `payEachPlayerDiscard` step instead of discarding named picks.
 */
export const EACH_PLAYER_DISCARD_ASK_VAR = "cost.eachPlayer.discard.ask";

/**
 * The cards an each-player hand discard of `count` cards per player discards, in player order (each player's picks in
 * the order named), or why it cannot be paid. `picks` is `costChoices[EACH_PLAYER_DISCARD_SLOT]`: for each player
 * either none or exactly `count` candidates (`eachPlayerDiscardCandidates`) from their hand, and none from the hand of
 * a player other than `initiator` (the command's player) who has a real choice (more candidates than `count`). A hand
 * with no more candidates than that and none named is discarded whole. When every hand is covered so, the cards are the
 * answer; otherwise the players left are asked as it is paid (`EachPlayerDiscardAsked`).
 */
export function planEachPlayerDiscard(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  count: number,
  picks: readonly InstanceId[] | undefined,
  excluded: ReadonlySet<InstanceId>,
  initiator: PlayerId,
  heroesOnly?: boolean,
):
  | readonly InstanceId[]
  | EachPlayerDiscardAsked
  | { readonly code: "card_not_in_zone" | "invalid_choice"; readonly message: string } {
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
  const named = picks ?? [];
  if (new Set(named).size !== named.length) return { code: "invalid_choice", message: "duplicate discard choice" };
  const stray = named.find((id) => !candidates.some(({ cards }) => cards.includes(id)));
  if (stray !== undefined) {
    return { code: "card_not_in_zone", message: `${stray} cannot be discarded from a hand for this cost` };
  }
  const ordered: InstanceId[] = [];
  let asked = false;
  for (const { player, cards } of candidates) {
    const own = named.filter((id) => cards.includes(id));
    const choosing = cards.length > count;
    if (own.length === 0) {
      if (choosing) asked = true;
      else ordered.push(...cards);
      continue;
    }
    const name = cardOf(state, player.identity.instanceId)?.name ?? player.playerId;
    // Each player chooses their own cards (the card's text says each discards; RRG 1.8 "Cost", p. 13): the command's
    // player cannot choose them for another player who has a choice to make (#1218 review).
    if (choosing && player.playerId !== initiator) {
      return { code: "invalid_choice", message: `${name} chooses their own card(s) to discard for this cost` };
    }
    if (own.length !== count) {
      return { code: "invalid_choice", message: `${name} must discard exactly ${count} card(s), not ${own.length}` };
    }
    ordered.push(...own);
  }
  return asked ? { asked: true, named: ordered } : ordered;
}

/** How many trials `eachPlayerDiscardWitnesses` offers at most, the defaults included. */
export const EACH_PLAYER_DISCARD_WITNESS_CAP = 32;

/**
 * Trial picks for an each-player hand discard, so `legalActions` can judge it payable when a player's choice is not
 * forced: each is the cards held back from the payment while the rest is priced, every paying hand's picks in player
 * order. The first is the defaults (the first `count` candidates of each hand). After it, the picks of each payer whose
 * hand funds the payment (`funds`: the acting player, and a helper under a cost any player may help pay) are varied,
 * up to `cap` trials in all: each such hand's other combinations of `count` candidates, fewest printed resources first
 * and each wallet once (`distinctPicks`), and across several such hands the product of their lists, the trials that
 * stray least from the defaults first (`indexTuples`). A hand that does not fund the payment keeps its defaults: what it
 * holds back changes no wallet. So a resource cost beside the discard is not judged short when a default pick holds
 * back the only card with the resource it needs and another card could be discarded instead (#1218 review).
 *
 * Callers stop once a trial pays everything there is to pay; the players still choose their own as the cost is paid
 * (`payEachPlayerDiscard`), so a payable trial is only a witness. One empty trial when a player holds too few, so
 * `planCost` says why the cost cannot be paid. `funds` is asked only once the defaults have been judged, so a caller
 * whose defaults pay never works it out.
 */
export function* eachPlayerDiscardWitnesses(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  count: number,
  excluded: ReadonlySet<InstanceId>,
  funds: (player: PlayerId) => boolean,
  heroesOnly?: boolean,
  cap: number = EACH_PLAYER_DISCARD_WITNESS_CAP,
): Generator<readonly InstanceId[], void, undefined> {
  const hands = eachPlayerCostPayers(state, heroesOnly).map((player) => ({
    playerId: player.playerId,
    cards: eachPlayerDiscardCandidates(state, deps, sourceId, player.playerId, excluded),
  }));
  if (hands.some(({ cards }) => cards.length < count)) {
    yield [];
    return;
  }
  yield hands.flatMap(({ cards }) => cards.slice(0, count));
  const budget = { scanned: 0 };
  const lists = hands.map(({ playerId, cards }) =>
    funds(playerId) ? distinctPicks(state, deps, cards, count, cap, budget) : [cards.slice(0, count)],
  );
  let offered = 1;
  for (const at of indexTuples(lists.map((list) => list.length))) {
    if (offered++ >= cap) return;
    yield lists.flatMap((list, i) => list[at[i] ?? 0] ?? []);
  }
}

/** How many combinations `eachPlayerDiscardWitnesses` looks through at most, over every hand, skipped ones included. */
const EACH_PLAYER_DISCARD_SCAN_CAP = 2000;

/**
 * One hand's picks of `count` of `cards` to try, at most `cap`: its defaults (the first `count`) first, then the other
 * combinations with the cards printing the fewest resources taken as the discard first, so a pick that leaves the
 * resources a cost needs comes early even when those cards lead a big hand. Two cards with no ability and the same
 * printed resources leave the same wallet, so a pick that only swaps one for the other is skipped; a card with an
 * ability (a "When you spend this card" one, say) is never taken for another (`walletKey`). Every combination looked
 * at counts against `budget`, shared by every hand, up to `EACH_PLAYER_DISCARD_SCAN_CAP`.
 */
function distinctPicks(
  state: GameState,
  deps: EngineDeps,
  cards: readonly InstanceId[],
  count: number,
  cap: number,
  budget: { scanned: number },
): readonly (readonly InstanceId[])[] {
  const defaults = cards.slice(0, count);
  const keyOf = new Map(cards.map((id) => [id, walletKey(state, deps, id)]));
  const worth = new Map(cards.map((id) => [id, poolTotal(printedResourcesOf(state, id, deps))]));
  const pickKey = (own: readonly InstanceId[]) =>
    own
      .map((id) => keyOf.get(id) ?? id)
      .sort()
      .join("|");
  const ordered = [...cards].sort((a, b) => (worth.get(a) ?? 0) - (worth.get(b) ?? 0));
  const seen = new Set([pickKey(defaults)]);
  const picks: (readonly InstanceId[])[] = [defaults];
  for (const own of combinations(ordered, count)) {
    if (picks.length >= cap || budget.scanned++ >= EACH_PLAYER_DISCARD_SCAN_CAP) break;
    const key = pickKey(own);
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push(own);
  }
  return picks;
}

/**
 * Every tuple of indexes, one below each of `sizes`, but the all-zero one, by increasing sum of indexes: the tuples
 * that stray least from the first entries come first. With one size above 1, simply 1, 2, … in order.
 */
function* indexTuples(sizes: readonly number[]): Generator<readonly number[], void, undefined> {
  const most = sizes.reduce((sum, size) => sum + Math.max(0, size - 1), 0);
  for (let sum = 1; sum <= most; sum++) yield* tuplesSummingTo(sizes, sum, 0);
}

function* tuplesSummingTo(
  sizes: readonly number[],
  sum: number,
  from: number,
): Generator<readonly number[], void, undefined> {
  if (from === sizes.length) {
    if (sum === 0) yield [];
    return;
  }
  const top = Math.min(sum, (sizes[from] ?? 1) - 1);
  for (let i = 0; i <= top; i++) for (const rest of tuplesSummingTo(sizes, sum - i, from + 1)) yield [i, ...rest];
}

const poolTotal = (pool: ResourcePool): number => pool.physical + pool.mental + pool.energy + pool.wild;

/**
 * What a hand card adds to a wallet, as a key: for a card with no ability, its code and its printed resources as they
 * count now, so two copies of one card share a key. The code is in it because a cost can tell two cards with the same
 * resources apart (`resourcesWithKeyword` reads keywords, a `chooseCard` pick reads traits and type). Any other card is
 * its own key.
 */
function walletKey(state: GameState, deps: EngineDeps, id: InstanceId): string {
  const card = cardOf(state, id);
  if (!card || hasAbilities(card)) return `card:${id}`;
  const pool = printedResourcesOf(state, id, deps);
  return `${card.id}:${pool.physical},${pool.mental},${pool.energy},${pool.wild}`;
}

const hasAbilities = (card: NonNullable<ReturnType<typeof cardOf>>): boolean =>
  "abilities" in card && (card.abilities ?? []).length > 0;

/**
 * A hand card that adds nothing to any wallet: no printed resource (as it counts now) and no ability, so holding it
 * back for an each-player discard leaves every payment as it was.
 */
export function addsToNoWallet(state: GameState, deps: EngineDeps, id: InstanceId): boolean {
  const card = cardOf(state, id);
  return !!card && !hasAbilities(card) && poolTotal(printedResourcesOf(state, id, deps)) === 0;
}

/** The `size`-card combinations of `cards`, in lexicographic order of position: the first is the first `size` cards. */
function* combinations<T>(cards: readonly T[], size: number): Generator<readonly T[], void, undefined> {
  if (size > cards.length) return;
  const at = Array.from({ length: size }, (_, i) => i);
  let more = true;
  while (more) {
    yield at.map((i) => cards[i] as T);
    // The rightmost position that can still move right moves one, and those after it follow on.
    let i = size - 1;
    while (i >= 0 && at[i] === cards.length - size + i) i--;
    more = i >= 0;
    if (!more) break;
    at[i] = (at[i] as number) + 1;
    for (let j = i + 1; j < size; j++) at[j] = (at[j - 1] as number) + 1;
  }
}

/** The ability an each-player hand discard is paid for, named by the players' `chooseCostCards` prompts. */
export function eachPlayerDiscardAbilityId(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  paidFor: Frame<"ability"> | Frame<"playCard"> | null,
): AbilityId | null {
  if (paidFor?.kind === "ability") return paidFor.abilityId;
  if (paidFor?.kind === "playCard" && paidFor.triggeredAbilityId !== null) return paidFor.triggeredAbilityId;
  const card = cardOf(state, sourceId);
  const refs = card && "abilities" in card ? (card.abilities ?? []) : [];
  return refs.find((ref) => deps.abilities[ref.id]?.cost?.eachPlayer?.discardFromHand)?.id ?? refs[0]?.id ?? null;
}

/**
 * The step `payCost` pushes above `paidFor` for an each-player hand discard whose players are asked
 * (`EACH_PLAYER_DISCARD_ASK_VAR`): each of `players` (the payers when the cost was paid, in player order) picks their
 * own `count` cards, then all of them are discarded together.
 */
export function eachPlayerDiscardEffects(
  count: number,
  players: readonly PlayerId[],
  named: readonly InstanceId[],
  abilityId: AbilityId,
  paidFor: Frame<"ability"> | Frame<"playCard"> | null,
): EffectSpec[] {
  return [{ kind: "payEachPlayerDiscard", count, players, named, abilityId, paidFor: paidFor?.frameId ?? null }];
}

/** The frame var holding the index of the player `payEachPlayerDiscard` is asking. */
const ASKING_VAR = "_eachPlayerDiscard.index";

/**
 * The `payEachPlayerDiscard` step (#1218 review): asks each paying player with more candidates
 * (`eachPlayerDiscardCandidates`) than the count for exactly that many of their own, one player at a time in player
 * order, as a `chooseCostCards` choice (slot `EACH_PLAYER_DISCARD_SLOT`, mode `discardFromHand`) that player makes; a
 * player with exactly that many discards them all without a question, and one whose cards the command named
 * (`named`: the command's player's own) is not asked either. The picks are kept on this frame until every
 * player has made theirs, and nothing is discarded meanwhile: the cost is paid at once (RRG 1.8 "Cost", p. 13), so the
 * cards are then discarded together, in player order, as a cost (one response window for all of them, RRG 1.8
 * "Discard", p. 16), and bound to `EACH_PLAYER_DISCARD_SLOT` on the frame paid for. A player left with too few cards
 * by the time they are asked (only something paid beside this cost could take them) means the cost is not paid:
 * nobody discards, and that frame's effects do not resolve (RRG 1.8 "Cost", p. 14).
 */
export function executePayEachPlayerDiscard(
  ctx: Ctx,
  frame: Frame<"effects">,
  effect: Extract<EffectSpec, { kind: "payEachPlayerDiscard" }>,
): void {
  const sourceId = frame.selfInstanceId;
  const picked: InstanceId[] = [...(frame.bindings[EACH_PLAYER_DISCARD_SLOT] ?? [])];
  const candidatesOf = (playerId: PlayerId): readonly InstanceId[] =>
    eachPlayerDiscardCandidates(ctx.state, ctx.deps, sourceId, playerId, new Set());
  const { [ASKING_VAR]: asking, ...vars } = frame.vars;
  const { [EACH_PLAYER_DISCARD_SLOT]: _picks, ...bindings } = frame.bindings;
  let index = asking ?? 0;
  if (frame.answer !== null) {
    const answering = effect.players[index];
    const cards = answering === undefined ? [] : candidatesOf(answering);
    // `resolveChoice` has checked the count and that each is an option; a card gone from the hand since is not taken.
    picked.push(...frame.answer.map((id) => asInstanceId(id)).filter((id) => cards.includes(id)));
    index += 1;
  }
  const finish = (paid: boolean): void => {
    setFrame(ctx, { ...frame, answer: null, vars, bindings, cursor: frame.cursor + 1 });
    if (!paid) {
      addFrameVars(ctx, effect.paidFor, { [COST_NOT_PAID_VAR]: 1 });
      return;
    }
    for (const id of picked) {
      const zone = locateCard(ctx.state, id);
      if (zone?.kind === "hand") discardFromHand(ctx, zone.playerId, id, { sourceInstanceId: sourceId, how: "cost" });
    }
    addFrameSlots(ctx, effect.paidFor, { [EACH_PLAYER_DISCARD_SLOT]: picked });
  };
  for (; index < effect.players.length; index++) {
    const playerId = effect.players[index]!;
    if (getPlayer(ctx.state, playerId)?.eliminated !== false) continue;
    const cards = candidatesOf(playerId);
    if (cards.length < effect.count) return finish(false);
    const own = effect.named.filter((id) => cards.includes(id));
    // Named by the command and still in the hand: taken as named; some gone since, the cost cannot be paid.
    if (own.length > 0) {
      if (own.length !== effect.count) return finish(false);
      picked.push(...own);
      continue;
    }
    if (cards.length === effect.count) {
      picked.push(...cards);
      continue;
    }
    // `payCost` pushes this step for an ability's cost only, which always has a card to name.
    if (sourceId === null) throw new EngineInvariantError("each-player discard cost asked with no source card");
    setFrame(ctx, {
      ...frame,
      answer: null,
      vars: { ...vars, [ASKING_VAR]: index },
      bindings: { ...bindings, [EACH_PLAYER_DISCARD_SLOT]: picked },
    });
    requestChoice(ctx, {
      playerId,
      prompt: {
        kind: "chooseCostCards",
        instanceId: sourceId,
        abilityId: effect.abilityId,
        slot: EACH_PLAYER_DISCARD_SLOT,
        mode: "discardFromHand",
      },
      options: cards.map((id) => ({
        optionId: id,
        label: displayNameOf(ctx.state, id),
        ref: { kind: "card", instanceId: id } as const,
      })),
      minSelections: effect.count,
      maxSelections: effect.count,
      frameId: frame.frameId,
    });
    return;
  }
  finish(true);
}
