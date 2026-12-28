/**
 * Whether a player could pay a "spend resources" effect (`EffectSpec` `spendResources`) right now, priced exactly as
 * the spend itself prices the payment the player would pick: their `paymentOptions` (hand cards and resource
 * abilities), priced by `priceOrNull`, judged by `spendPays`. There is no second cost model here; this module only
 * searches the payments the spend's own choice would offer.
 *
 * Read by the `canPayResources` predicate (`Predicate`), which gates a "Choose one" option on whether its spend could
 * be paid (Director's Directions, `mojo` 39033; docs/phase7-wave6.md §3.69, pending default Q51).
 *
 * `chosenSizePayments` is the same kind of search for a resource **cost** whose size the payer chooses ("spend up to 3
 * resources →", docs/phase7-wave8.md §3.62): the payments that fit its range, for `legalActions` and a timing window
 * to tell whether the ability can be offered.
 */
import {
  isWhenSpentUse,
  mostFromEachHandCard,
  paymentOptions,
  paymentsFromOptionIds,
  priceOrNull,
  type TakenCards,
} from "./actions.js";
import type { EngineDeps } from "./abilities.js";
import { createCtx } from "./ctx.js";
import type { Payment } from "./commands.js";
import type { InstanceId, PlayerId } from "./ids.js";
import {
  combineRequirements,
  distinctTypeCount,
  EMPTY_POOL,
  poolTotal,
  requirementTotal,
  satisfies,
  type ResolvedRequirement,
  type ResourcePool,
  type ResourceRequirement,
} from "./resources.js";
import type { GameState } from "./state.js";

/**
 * Whether a priced payment pays a spend: it covers `requirement` and holds at least `distinctTypes` resource types
 * (`distinctTypeCount`: each wild is any one type not otherwise present, RRG 1.8 "Wild Resource", p. 48). The rule
 * `executeSpendResources` applies to the payment the player picks.
 */
export function spendPays(pool: ResourcePool, requirement: ResolvedRequirement, distinctTypes: number): boolean {
  return satisfies(pool, requirement) && distinctTypeCount(pool) >= distinctTypes;
}

/** Most payments of each size tried once the whole set of payment options cannot be priced together (a cap). */
const MAX_SUBSETS = 2000;
/** Most payments tried in all, every size together (`canPaySpend`'s search with a judge reaches every size). */
const MAX_SUBSETS_IN_ALL = 8000;

/**
 * Whether `playerId` could pay `resources` (with `distinctTypes`, as `spendResources` asks) from the payment options a
 * spend would offer them now.
 *
 * - **Everything at once first.** Overpaying is legal (RRG 1.8 "Cost", p. 13), and covering a requirement or holding
 *   more types never gets harder with more resources, so when every option can be priced together that payment
 *   answers the question.
 * - **Otherwise the small payments.** Some options cannot be spent together (two picks of one resource ability's
 *   cost, one card paying two costs: `priceOf`'s faults). A payment that pays and has no spare option holds at most
 *   one option per resource required (each option pays at least one), so every set of up to that many options is
 *   priced, the smallest first.
 */
export function canPaySpend(...args: Parameters<typeof spendCover>): boolean {
  return spendCover(...args) === "pays";
}

/**
 * `canPaySpend`'s search, telling "no payment pays" (`none`) apart from "the search was cut short at its caps before
 * one was found" (`cutShort`: `MAX_SUBSETS` of a size, or `MAX_SUBSETS_IN_ALL` with a judge). A shortfall's cover
 * (`resource-cost-settle.ts`, issue #1235) asks the payer on `cutShort`, since a cover past the caps may still pay; the
 * cost is left unpaid only when no cover does (owner ruling B: abandoned only once the payment fails).
 */
export function spendCover(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  resources: ResourceRequirement,
  distinctTypes = 0,
  /**
   * The card the payment is for (a shortfall's, issue #1235), which a "while paying for X" resource or an alliance
   * card's other hands are priced against, as the payment itself is. Null: paying for no card.
   */
  payingFor: InstanceId | null = null,
  /**
   * Whether a priced payment pays, when `spendPays` is not the whole rule: a shortfall's payment joins what is left of
   * the payment it covers and is judged by that cost's rule (`coverageHolds`; issue #1235). It must still hold of any
   * larger pool when it holds of a smaller one, as every resource rule does (overpaying is legal). It is also given the
   * payment priced, for a rule that reads its sources (a Focus cover keeps a reduced cost).
   */
  judge?: (pool: ResourcePool, payment: readonly Payment[]) => boolean,
  /**
   * The card being played with this payment, which cannot pay for itself; null for any other payment. Kept apart from
   * `payingFor`: an ability's payment is for its own card, whose own resource ability may pay toward it (#1290
   * review), and a resource that only overpays for a card being played (`overpayOnly`) is offered for a play alone.
   * The options and their pricing read it alike, as the shortfall's prompt and answer do (`Ledger.playing`).
   */
  playing: InstanceId | null = null,
  /**
   * False when `judge` may turn down a larger payment it would accept smaller (a cover that must leave hand cards for
   * a discard still owed; `resource-cost-settle.ts`, #1290 review): everything at once failing then proves nothing,
   * and the smaller payments are searched.
   */
  judgeMonotone = true,
  /** The cards in play the cost being paid takes itself, which cannot pay for it too (`priceOf`). */
  taken?: TakenCards,
): "pays" | "none" | "cutShort" {
  const ctx = createCtx(state, deps);
  const requirement = combineRequirements(resources, 0);
  const judges = judge ?? ((pool: ResourcePool) => spendPays(pool, requirement, distinctTypes));
  const needed = Math.max(requirementTotal(requirement), distinctTypes);
  const pays = (ids: readonly string[]): boolean => {
    const payment = paymentsFromOptionIds(ids);
    const pool = priceOrNull(ctx, playerId, payment, playing, payingFor, taken);
    return pool !== null && judges(pool, payment);
  };
  // Nothing owed still needs the judge's say: a same-type or different-types rule can leave a shortfall of no count.
  if (needed === 0 && (!judge || judges(EMPTY_POOL, []))) return "pays";
  const options = paymentOptions(ctx, playerId, playing, payingFor, false, taken).map((option) => option.optionId);
  if (options.length === 0) return "none";
  // One card is spent once: `paymentOptions` lists a card's plain spending and its "When you spend this card" uses.
  const everything = paymentsFromOptionIds(options);
  const plain = everything.filter((payment) => !isWhenSpentUse(payment));
  const whole = priceOrNull(ctx, playerId, plain, playing, payingFor, taken);
  if (whole !== null && judges(whole, plain)) return "pays";
  const mostPayment = mostFromEachHandCard(ctx, playerId, everything, playing, payingFor);
  const most = priceOrNull(ctx, playerId, mostPayment, playing, payingFor, taken);
  if (most !== null && judges(most, mostPayment)) return "pays";
  if (whole !== null && plain.length === everything.length && judgeMonotone) return "none";
  // A judge's rule can need more sources than the count owed (three of one type, with a [physical] and a [mental]
  // left, needs two more [physical]: issue #1235), so with one every size is tried, the whole search still capped.
  const largest = needed === 0 || judge ? options.length : Math.min(needed, options.length);
  let total = 0;
  let cutShort = false;
  for (let size = 1; size <= largest; size++) {
    let tried = 0;
    for (const ids of subsets(options, size)) {
      // A cap reached with a payment still to price: the search says nothing about the rest.
      if (judge && total++ >= MAX_SUBSETS_IN_ALL) return "cutShort";
      if (tried++ >= MAX_SUBSETS) {
        cutShort = true;
        break;
      }
      if (pays(ids)) return "pays";
    }
  }
  return cutShort ? "cutShort" : "none";
}

/**
 * A payment of `resources` (with `distinctTypes`) from the fewest of the payment options a spend would offer
 * `playerId` now, as their option ids in the order offered; the first found of that size. Null when there is none, or
 * when the search was cut short (`MAX_SUBSETS`) and so cannot say which is the fewest.
 *
 * A `required` spend (`EffectSpec spendResources.required`) lists these options first and asks for at least that many
 * selections: no payment in full holds fewer, and the choice keeps the property every other choice has, that its first
 * `minSelections` options are a legal answer.
 */
export function fewestSpend(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  resources: ResourceRequirement,
  distinctTypes = 0,
  /** The card being played with this payment, which cannot pay for itself (`mustPay` plays). */
  excludeInstanceId: InstanceId | null = null,
  /** The cards in play the cost being paid takes itself, which cannot pay for it too (`priceOf`). */
  taken?: TakenCards,
): readonly string[] | null {
  const ctx = createCtx(state, deps);
  const requirement = combineRequirements(resources, 0);
  const needed = Math.max(requirementTotal(requirement), distinctTypes);
  if (needed === 0) return [];
  const options = paymentOptions(ctx, playerId, excludeInstanceId, excludeInstanceId, false, taken).map(
    (option) => option.optionId,
  );
  for (let size = 1; size <= Math.min(needed, options.length); size++) {
    let tried = 0;
    for (const ids of subsets(options, size)) {
      const pool = priceOrNull(ctx, playerId, paymentsFromOptionIds(ids), null, null, taken);
      if (pool !== null && spendPays(pool, requirement, distinctTypes)) return ids;
      if (++tried >= MAX_SUBSETS) return null;
    }
  }
  return null;
}

/**
 * The payments that pay a chosen-size resource cost (`AbilityCost.resources { choose }`; docs/phase7-wave8.md §3.62)
 * without overpaying it: each set of `sources` that generates from `min` to `max` resources in all, the fewest sources
 * first and, within a size, in the order given. Every source generates at least one resource, so no such payment
 * holds more than `max` of them.
 *
 * `overpay` (owner decision, 2026-10-08, §4.1 row 78; RRG 1.8 "Cost", p. 13: a cost may be overpaid): a set that
 * generates more than `max` is a payment too. Sets of more than `max` sources are still left out: each could drop a
 * source and still pay, so none is needed to tell that the cost can be paid or to suggest a payment. Exact sets come
 * first within each size only by the order given; the caller that wants an exact one asks without `overpay`.
 *
 * Each source is priced alone to rule sets out by their sum, and a set that fits is priced whole (`priceOrNull`), which
 * is what the engine will do with it: sources that cannot be spent together (`priceOf`'s faults) are not a payment,
 * and a resource multiplied while paying for `payingFor` counts as multiplied. Lazy, and capped at `MAX_SUBSETS` sets
 * of each size.
 */
export function* chosenSizePayments(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  sources: readonly Payment[],
  range: { readonly min: number; readonly max: number },
  payingFor: InstanceId | null,
  overpay = false,
): Generator<readonly Payment[]> {
  const ctx = createCtx(state, deps);
  const fits = (sum: number): boolean => sum >= range.min && (overpay || sum <= range.max);
  const total = (payment: readonly Payment[]): number | null => {
    const pool = priceOrNull(ctx, playerId, payment, null, payingFor);
    return pool ? poolTotal(pool) : null;
  };
  const priced = sources.flatMap((source) => {
    const alone = total([source]);
    return alone !== null && alone > 0 && (overpay || alone <= range.max) ? [{ source, alone }] : [];
  });
  for (let size = 1; size <= Math.min(range.max, priced.length); size++) {
    let tried = 0;
    for (const set of subsets(priced, size)) {
      if (++tried > MAX_SUBSETS) break;
      const sum = set.reduce((n, entry) => n + entry.alone, 0);
      if (!fits(sum)) continue;
      const payment = set.map((entry) => entry.source);
      const whole = total(payment);
      if (whole !== null && fits(whole)) yield payment;
    }
  }
}

/** Every way to choose `size` of `items`, in order, lazily. */
function* subsets<T>(items: readonly T[], size: number, from = 0): Generator<readonly T[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = from; i <= items.length - size; i++) {
    for (const rest of subsets(items, size - 1, i + 1)) yield [items[i]!, ...rest];
  }
}
