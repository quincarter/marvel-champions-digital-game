/**
 * Resources named by the keyword of the card that generated them: "Focus resources" (community pack `brainstorm-dh`,
 * issue #1169). "Cards in your hand with the Tactic trait gain Focus. (If you pay for a card using only Focus
 * resources, reduce its resource cost by 1.)" (Brainstorming) and "Spend 3 Focus resources →" (Strained Relationships).
 *
 * A resource is a Focus resource when the card it comes from has the Focus keyword as the payment is priced: a card
 * spent from a hand, or the card in play whose "Resource" ability generated it. Engine reading (the keyword is not in
 * RRG 1.8; its only definition is the reminder text above): each source of a payment is judged by its own card, so a
 * payment is "only Focus resources" when it has at least one source and every source has the keyword.
 *
 * - `paid.onlyKeyword.<name>` (`Predicate paidWithOnlyKeyword`): 1 when every source of the payment has keyword
 *   `<name>`, for each such keyword. Absent for an empty payment.
 * - `PAID_ONLY_WITH_KEYWORD_REDUCTION`: the keywords whose reminder text reduces a card's resource cost when it is
 *   paid for with only their resources (`pricePlay`). Focus reduces by 1.
 * - `AbilityCost.resourcesWithKeyword`: every source spent on the cost has the keyword (`keywordCostFault`), and only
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

/** `paid.onlyKeyword.<name>` = 1 for each keyword every source of the payment has. */
export function paidOnlyKeywordVars(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
): Record<string, number> {
  const vars: Record<string, number> = {};
  for (const name of keywordsOfEverySource(state, deps, payment)) vars[`${PAID_ONLY_KEYWORD_PREFIX}${name}`] = 1;
  return vars;
}

/** How much paying with only one keyword's resources takes off a played card's resource cost (the largest that applies). */
export function paidOnlyKeywordReduction(state: GameState, deps: EngineDeps, payment: readonly Payment[]): number {
  let reduction = 0;
  for (const name of keywordsOfEverySource(state, deps, payment))
    reduction = Math.max(reduction, PAID_ONLY_WITH_KEYWORD_REDUCTION[name] ?? 0);
  return reduction;
}

const hasKeywordNow = (state: GameState, deps: EngineDeps, id: InstanceId, name: KeywordName): boolean =>
  keywordsOf(state, id, deps).some((keyword) => keyword.name === name);

/**
 * "Spend 3 Focus resources →" (`AbilityCost.resourcesWithKeyword`): a payment holding a source whose card does not have
 * the keyword is refused, as a payment of the wrong type is for "You can only spend [physical] resources" (`priceOf`).
 */
export function keywordCostFault(
  state: GameState,
  deps: EngineDeps,
  payment: readonly Payment[],
  cost: AbilityCost | undefined,
): { readonly code: EngineErrorCode; readonly message: string } | null {
  const name = cost?.resourcesWithKeyword;
  if (!name) return null;
  if (payment.every((entry) => hasKeywordNow(state, deps, paymentSourceId(entry), name))) return null;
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
