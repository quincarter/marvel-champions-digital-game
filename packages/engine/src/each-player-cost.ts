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

/**
 * What a hand card adds to the payment an each-player hand discard is judged beside (`eachPlayerDiscardSearch`), as
 * the caller prices it for the cost in hand:
 * - `inert`: nothing. The payment never spends it (not a payment source for this cost, a type the card being paid for
 *   refuses), or spent alone it pays nothing. Holding it back for the discard changes no wallet.
 * - `pays`: the resources it pays spent alone (`pool`), and nothing else: two such cards with the same pool are
 *   interchangeable, and one whose pool is no larger in every type is never a worse discard.
 * - `special`: anything else (a "When you spend this card" ability, a card that cannot be priced alone). Compared with
 *   no other card but an inert one.
 */
export type HandCardRole =
  | { readonly kind: "inert" }
  | { readonly kind: "pays"; readonly pool: ResourcePool }
  | { readonly kind: "special" };

/**
 * An each-player hand discard's trials (#1218, #1242): the cards held back from the payment while the rest is priced.
 * `defaults` holds every paying hand's first `count` candidates; it is judged first, and alone when it pays everything.
 * `more` lists the other trials worth judging once the defaults fall short (`EachPlayerDiscardMore`). Null `more` when
 * nothing else can be tried: a hand too short to pay (then `defaults` is empty, so `planCost` says why).
 */
export interface EachPlayerDiscardSearch {
  readonly defaults: readonly InstanceId[];
  readonly more: (() => EachPlayerDiscardMore) | null;
}

/**
 * The trials after the defaults, the ones holding back the fewest cards that pay first, at most
 * `EACH_PLAYER_DISCARD_JUDGE_CAP - 1` of them. `exhaustive` is true when they are every trial that needs judging: then
 * when none pays, no pick of discards pays (`eachPlayerDiscardSearch` says why), and the action is rightly hidden.
 * False only when the list was cut short at the cap.
 */
export interface EachPlayerDiscardMore {
  readonly trials: Iterable<readonly InstanceId[]>;
  readonly exhaustive: boolean;
}

/** How many trials an each-player hand discard's legality judges at most, the defaults included. */
export const EACH_PLAYER_DISCARD_JUDGE_CAP = 32;

/** How many picks of one hand `eachPlayerDiscardSearch` lists at most before it stops being exhaustive. */
const HAND_PICKS_CAP = 256;

/**
 * The trials an each-player hand discard of `count` cards per player is judged with (`EachPlayerDiscardSearch`), so
 * `legalActions` neither hides a cost some pick of discards lets the payment cover nor offers one no pick does (#1242).
 *
 * The question is whether some pick of `count` candidates per paying hand leaves a payment that covers the rest of the
 * cost, the discards and the payment solved together. (`excluded`, the cost's own hand discard picks, is fixed by the
 * caller and not varied with them: a known limit, on `firstLegalTrial`.) The engine's own judgement of a trial
 * (`legal.ts`) is the oracle;
 * this narrows the picks it has to be asked about to a set that is complete under one property of payments: a card
 * kept in hand never makes a payment fail (overpaying is legal, RRG 1.8 "Cost", p. 13), so keeping a card that pays at
 * least as much in every type, or keeping any card in place of one that pays nothing, is never worse
 * (`HandCardRole`). Then:
 *
 * 1. Each hand's candidates fall into classes: the inert ones, one class per `pays` pool, and each special card alone.
 *    Cards of one class are interchangeable, so a hand's pick is how many of each class it holds back. A card some
 *    variant of the cost names (`named`: picked by another cost choice, or the target, and so kept out of that variant's
 *    payment) is not interchangeable with its twin, since holding back one or the other leaves that variant different
 *    wallets (Codex review of PR #1285): it is a class of its own, compared with no other, as a special card is.
 * 2. Class A sits below class B when A is inert and B is not, or both pay and A's pool is no larger in any type. A pick
 *    that holds back a B while an A stays in hand is never better than the same pick with the two swapped, so only the
 *    "closed" picks need judging: holding back a card of a class only once every class below it is held back whole.
 *    Every pick can be swapped down to a closed one this way (each swap holds back fewer non-inert cards, or as many
 *    with fewer resources), so when no closed pick pays, none does.
 * 3. A hand none of whose candidates pays anything (no `pays` or `special` card; a player who does not help pay) has
 *    one closed pick, its first `count` candidates, and the trials are the product of the paying hands' closed picks,
 *    the ones straying least from each hand's best first (`indexTuples`), skipping the defaults' class counts.
 *
 * Complexity: with k classes in a hand, its closed picks are at most C(k + count - 1, count) (one per way of spreading
 * `count` over the classes), each found in O(k) steps, and listed up to `HAND_PICKS_CAP`; a hand of plain cards has a
 * class per distinct pool (a handful), so a hand of any size with as many cards printing nothing as the count has one.
 * At most `EACH_PLAYER_DISCARD_JUDGE_CAP` trials are judged in all. A search cut short at either cap is not exhaustive,
 * and the caller offers the action unverified rather than hide it (`firstLegalTrial`).
 *
 * `roleOf` is asked only through `more`, once the defaults have been judged, so a caller whose defaults pay never
 * works the payment sources out.
 */
export function eachPlayerDiscardSearch(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  count: number,
  excluded: ReadonlySet<InstanceId>,
  roleOf: () => (id: InstanceId) => HandCardRole,
  heroesOnly?: boolean,
  /** Hand cards some variant of the cost names (step 1): each its own class. */
  named: ReadonlySet<InstanceId> = new Set(),
): EachPlayerDiscardSearch {
  const hands = eachPlayerCostPayers(state, heroesOnly).map((player) =>
    eachPlayerDiscardCandidates(state, deps, sourceId, player.playerId, excluded),
  );
  if (hands.some((cards) => cards.length < count)) return { defaults: [], more: null };
  const defaults = hands.flatMap((cards) => cards.slice(0, count));
  const more = (): EachPlayerDiscardMore => {
    const priced = roleOf();
    const role = (id: InstanceId): HandCardRole => (named.has(id) ? NAMED_ROLE : priced(id));
    const perHand = hands.map((cards) => handPicks(state, deps, cards, count, role));
    const sizes = perHand.map(({ picks }) => picks.length);
    const budget = EACH_PLAYER_DISCARD_JUDGE_CAP - 1;
    // Every product entry but the defaults' own class counts (which `perHand` holds once at most per hand).
    const isDefaults = (at: readonly number[]): boolean =>
      perHand.every(({ defaultsAt }, i) => defaultsAt !== null && at[i] === defaultsAt);
    const product = sizes.reduce((n, size) => n * size, 1);
    const skipped = perHand.every(({ defaultsAt }) => defaultsAt !== null) ? 1 : 0;
    const exhaustive = perHand.every(({ complete }) => complete) && product - skipped <= budget;
    function* tuples(): Generator<readonly number[], void, undefined> {
      yield Array.from({ length: sizes.length }, () => 0);
      yield* indexTuples(sizes);
    }
    function* trials(): Generator<readonly InstanceId[], void, undefined> {
      let offered = 0;
      for (const at of tuples()) {
        if (isDefaults(at)) continue;
        if (offered++ >= budget) return;
        yield perHand.flatMap(({ picks }, i) => picks[at[i] ?? 0] ?? []);
      }
    }
    return { trials: { [Symbol.iterator]: trials }, exhaustive };
  };
  return { defaults, more };
}

/** A named card's role in the search (`eachPlayerDiscardSearch` step 1): special, so compared with no other card. */
const NAMED_ROLE: HandCardRole = { kind: "special" };

interface HandClass {
  readonly cards: readonly InstanceId[];
  readonly role: HandCardRole;
  /** The resources a card of the class pays in all (its printed ones for a special card, used only for order). */
  readonly total: number;
}

/**
 * One hand's closed picks (`eachPlayerDiscardSearch` step 2), as the cards held back, fewest non-inert cards and then
 * fewest resources first; whether the list is complete (`HAND_PICKS_CAP`); and the index of the pick with the same
 * class counts as the hand's defaults (its first `count` candidates), null when none has.
 */
function handPicks(
  state: GameState,
  deps: EngineDeps,
  cards: readonly InstanceId[],
  count: number,
  roleOf: (id: InstanceId) => HandCardRole,
): {
  readonly picks: readonly (readonly InstanceId[])[];
  readonly complete: boolean;
  readonly defaultsAt: number | null;
} {
  const classes = handClasses(state, deps, cards, roleOf);
  const counts: number[][] = [];
  const chosen = Array.from({ length: classes.length }, () => 0);
  let complete = true;
  // Capacity left in the classes from `i` on, to prune spreads that cannot reach `count`.
  const room = classes.map((_, i) => classes.slice(i).reduce((n, c) => n + c.cards.length, 0));
  const visit = (i: number, left: number): void => {
    if (!complete) return;
    if (left === 0) {
      if (counts.length >= HAND_PICKS_CAP) complete = false;
      else counts.push(chosen.slice());
      return;
    }
    if (i === classes.length || (room[i] ?? 0) < left) return;
    const own = classes[i]!;
    const closed = classes.every((below, j) => j >= i || !isBelow(below, own) || chosen[j] === below.cards.length);
    for (let n = closed ? Math.min(own.cards.length, left) : 0; n >= 0; n--) {
      chosen[i] = n;
      visit(i + 1, left - n);
    }
    chosen[i] = 0;
  };
  visit(0, count);
  const cost = (at: readonly number[]): readonly [number, number] => [
    at.reduce((n, held, i) => n + (classes[i]!.role.kind === "inert" ? 0 : held), 0),
    at.reduce((n, held, i) => n + held * classes[i]!.total, 0),
  ];
  counts.sort((a, b) => {
    const [ca, ta] = cost(a);
    const [cb, tb] = cost(b);
    return ca - cb || ta - tb;
  });
  const key = (at: readonly number[]) => at.join(",");
  const classOf = new Map(classes.flatMap((c, i) => c.cards.map((id) => [id, i] as const)));
  const defaultCounts = Array.from({ length: classes.length }, () => 0);
  for (const id of cards.slice(0, count)) defaultCounts[classOf.get(id)!]! += 1;
  const at = counts.findIndex((c) => key(c) === key(defaultCounts));
  return {
    picks: counts.map((c) => c.flatMap((held, i) => classes[i]!.cards.slice(0, held))),
    complete,
    defaultsAt: at < 0 ? null : at,
  };
}

/**
 * A hand's candidates by class (`eachPlayerDiscardSearch` step 1), each class's cards in hand order, ordered so every
 * class comes after the classes below it: the inert class, then the paying classes by total, then each special card.
 */
function handClasses(
  state: GameState,
  deps: EngineDeps,
  cards: readonly InstanceId[],
  roleOf: (id: InstanceId) => HandCardRole,
): readonly HandClass[] {
  const byKey = new Map<string, { cards: InstanceId[]; role: HandCardRole; total: number }>();
  for (const id of cards) {
    const role = roleOf(id);
    const key =
      role.kind === "inert"
        ? "inert"
        : role.kind === "pays"
          ? `pays:${role.pool.physical},${role.pool.mental},${role.pool.energy},${role.pool.wild}`
          : `special:${id}`;
    const total =
      role.kind === "inert"
        ? 0
        : role.kind === "pays"
          ? poolTotal(role.pool)
          : poolTotal(printedResourcesOf(state, id, deps));
    const entry = byKey.get(key);
    if (entry) entry.cards.push(id);
    else byKey.set(key, { cards: [id], role, total });
  }
  const rank = (c: HandClass): number => (c.role.kind === "inert" ? 0 : c.role.kind === "pays" ? 1 : 2);
  return [...byKey.values()].sort((a, b) => rank(a) - rank(b) || a.total - b.total);
}

/** Class `a` sits below class `b` (`eachPlayerDiscardSearch` step 2): holding back an `a` is never worse. */
function isBelow(a: HandClass, b: HandClass): boolean {
  if (a === b) return false;
  if (a.role.kind === "inert") return b.role.kind !== "inert";
  if (a.role.kind !== "pays" || b.role.kind !== "pays") return false;
  const x = a.role.pool;
  const y = b.role.pool;
  return x.physical <= y.physical && x.mental <= y.mental && x.energy <= y.energy && x.wild <= y.wild;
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
