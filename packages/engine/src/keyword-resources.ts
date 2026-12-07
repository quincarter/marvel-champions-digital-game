/**
 * Resources named by the keyword of the card that generated them: "Focus resources" (community pack `brainstorm-dh`,
 * issue #1169). "Cards in your hand with the Tactic trait gain Focus. (If you pay for a card using only Focus
 * resources, reduce its resource cost by 1.)" (Brainstorming) and "Spend 3 Focus resources →" (Strained Relationships).
 *
 * A resource is a Focus resource when the card it comes from has the Focus keyword as the payment is priced: a card
 * spent from a hand, or the card in play whose "Resource" ability generated it. Engine reading (the keyword is not in
 * RRG 1.8; its only definition is the reminder text above): each source of a payment is judged by its own card. A
 * payment is "only Focus resources" when every source has the keyword, or when its Focus sources alone pay the cost
 * (reduced by the keyword's own reduction): the rest are then overpaid. Overpaid resources are not "paid for" the cost
 * (RRG v1.8 "Cost" p. 13); the player declares which resources pay and which overpay (FFG ruling May 16, 2024 #187,
 * Drop Kick; reaffirmed Nov 14, 2025, Firebird), so a non-Focus resource that is only overpaid does not deny it.
 *
 * - `paid.onlyKeyword.<name>` (`Predicate paidWithOnlyKeyword`): 1 when the payment counts as paid with only
 *   `<name>` resources (`keywordsPaidOnly`), for each such keyword. Absent for an empty payment.
 * - `PAID_ONLY_WITH_KEYWORD_REDUCTION`: the keywords whose reminder text reduces a card's resource cost when it is
 *   paid for with only their resources (`pricePlay`). Focus reduces by 1.
 * - `AbilityCost.resourcesWithKeyword`: the sources spent on the cost have the keyword (`keywordCostFault`), and only
 *   those sources are offered when deciding whether the cost can be paid (`keywordCostSources`).
 */
import type { KeywordName } from "@mc/content";
import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { Payment } from "./commands.js";
import type { EngineErrorCode } from "./errors.js";
import type { InstanceId } from "./ids.js";
import { keywordsOf } from "./keywords.js";
import type { GameState } from "./state.js";

/** The prefix of the `paid.onlyKeyword.<name>` vars. */
export const PAID_ONLY_KEYWORD_PREFIX = "paid.onlyKeyword.";

/**
 * "(If you pay for a card using only Focus resources, reduce its resource cost by 1.)": the reduction each such keyword
 * makes to the resource cost of a card played with a payment of only its resources.
 */
export const PAID_ONLY_WITH_KEYWORD_REDUCTION: Readonly<Partial<Record<KeywordName, number>>> = { focus: 1 };

/**
 * The keyword that would reduce a card's cost most (`PAID_ONLY_WITH_KEYWORD_REDUCTION`), the first on a tie, or null:
 * the reduction a payment with none of its sources may still earn through a shortfall's cover (issue #1235).
 */
export function largestKeywordReduction(): { readonly keyword: KeywordName; readonly reduction: number } | null {
  let best: { keyword: KeywordName; reduction: number } | null = null;
  for (const [keyword, reduction] of Object.entries(PAID_ONLY_WITH_KEYWORD_REDUCTION) as [KeywordName, number][])
    if (reduction > 0 && (!best || reduction > best.reduction)) best = { keyword, reduction };
  return best;
}

/** The card a payment entry's resources come from: the hand card spent, or the card whose resource ability is used. */
export const paymentSourceId = (entry: Payment): InstanceId =>
  "fromHand" in entry ? entry.fromHand : entry.ability.instanceId;

/** The keyword names every source of `payment` has, read now (before anything is spent). Empty for an empty payment. */
export function keywordsOfEverySource(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
): readonly KeywordName[] {
  let common: readonly KeywordName[] | null = null;
  for (const entry of payment) {
    const names = new Set(keywordsOf(state, paymentSourceId(entry), deps).map((keyword) => keyword.name));
    common = (common ?? [...names]).filter((name) => names.has(name));
    if (common.length === 0) return [];
  }
  return common ?? [];
}

/**
 * Whether a subset of a payment (its sources with one keyword) pays the cost on its own, given the cost reduction that
 * keyword makes when it does. The caller prices the subset as it prices the whole payment.
 */
export type KeywordSubsetPays = (subset: readonly Payment[], reduction: number) => boolean;

/**
 * The keyword names the payment counts as paid with only: those every source has, and, with `pays`, those whose
 * sources alone pay the cost (the others overpaid; see the header).
 */
export function keywordsPaidOnly(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
  pays?: KeywordSubsetPays,
): readonly KeywordName[] {
  const every = keywordsOfEverySource(state, deps, payment);
  if (!pays || payment.length === 0) return every;
  const names = new Set(every);
  const candidates = new Set(
    payment.flatMap((entry) => keywordsOf(state, paymentSourceId(entry), deps).map((keyword) => keyword.name)),
  );
  for (const name of candidates) {
    if (names.has(name)) continue;
    const subset = payment.filter((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name));
    if (subset.length > 0 && pays(subset, PAID_ONLY_WITH_KEYWORD_REDUCTION[name] ?? 0)) names.add(name);
  }
  return [...names];
}

/** `paid.onlyKeyword.<name>` = 1 for each keyword the payment counts as paid with only (`keywordsPaidOnly`). */
export function paidOnlyKeywordVars(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
  pays?: KeywordSubsetPays,
): Record<string, number> {
  const vars: Record<string, number> = {};
  for (const name of keywordsPaidOnly(state, deps, payment, pays)) vars[`${PAID_ONLY_KEYWORD_PREFIX}${name}`] = 1;
  return vars;
}

/**
 * The keyword reduction a payment earns (`PAID_ONLY_WITH_KEYWORD_REDUCTION`) and the sources that **pay** for it, or
 * null when no reduction keyword holds. `sources` is the whole payment when every source has the keyword; when only its
 * keyword sources pay the cost on their own (`pays`), it is those sources, and the rest of the payment is overpaid.
 *
 * The reduction is only true of that allocation: a non-Focus resource counted among the paid ones would make the
 * payment not "only Focus resources", and the cost would not be reduced. So once the reduction is taken, the paid
 * resources are read from `sources` alone, by every reader of the payment (`pricePlay`: the declared and chosen paid
 * types, `paid.cards`, `paid.ability.*`, the cards in play that paid, `paid.onlyKeyword.*`). Overpaid resources are
 * not "paid for" the cost (RRG v1.8 "Cost" p. 13); the player declares which resources pay and which overpay (FFG
 * ruling May 16, 2024 #187), and paying with the Focus resources is the declaration the reduction rests on. The player
 * may declare instead that every resource pays the full cost (`KeywordAllocation "full"`, `pricePlay`).
 *
 * Several reduction keywords holding through different sources: the largest reduction, the first such keyword on a tie
 * (only Focus reduces today).
 */
export function keywordReductionSources(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
  pays?: KeywordSubsetPays,
): { readonly keyword: KeywordName; readonly reduction: number; readonly sources: readonly Payment[] } | null {
  let best: { keyword: KeywordName; reduction: number; sources: readonly Payment[] } | null = null;
  for (const name of keywordsPaidOnly(state, deps, payment, pays)) {
    const reduction = PAID_ONLY_WITH_KEYWORD_REDUCTION[name] ?? 0;
    if (reduction <= 0 || (best && best.reduction >= reduction)) continue;
    best = {
      keyword: name,
      reduction,
      sources: payment.filter((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name)),
    };
  }
  return best;
}

const hasKeywordNow = (state: GameState, deps: EngineDeps, id: InstanceId, name: KeywordName): boolean =>
  keywordsOf(state, id, deps).some((keyword) => keyword.name === name);

/** The entries of `payment` whose card has keyword `name` now (a shortfall's cover with Focus; issue #1235). */
export const sourcesWithKeyword = <P extends Payment>(
  state: GameState,
  deps: EngineDeps,
  payment: readonly P[],
  name: KeywordName,
): readonly P[] => payment.filter((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name));

/**
 * "Spend 3 Focus resources →" (`AbilityCost.resourcesWithKeyword`): a payment holding a source whose card does not have
 * the keyword is refused unless its keyword sources alone pay the cost (`pays`), as a payment of the wrong type is for
 * "You can only spend [physical] resources" (`priceOf`).
 */
export function keywordCostFault(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
  cost: AbilityCost | undefined,
  pays?: KeywordSubsetPays,
): { readonly code: EngineErrorCode; readonly message: string } | null {
  const name = cost?.resourcesWithKeyword;
  if (!name) return null;
  if (payment.every((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name))) return null;
  // Its keyword sources alone pay the cost: the others are overpaid, not spent on it (see the header).
  const subset = payment.filter((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name));
  if (pays && subset.length > 0 && pays(subset, 0)) return null;
  return { code: "insufficient_resources", message: `only ${name} resources can pay this cost` };
}

/** The sources a cost with `resourcesWithKeyword` may spend: those whose card has the keyword; all of them otherwise. */
export function keywordCostSources<P extends Payment>(
  state: GameState,
  deps: EngineDeps,
  sources: readonly P[],
  cost: AbilityCost | undefined,
): readonly P[] {
  const name = cost?.resourcesWithKeyword;
  return name ? sources.filter((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name)) : sources;
}
