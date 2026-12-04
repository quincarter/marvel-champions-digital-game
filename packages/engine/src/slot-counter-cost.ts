/**
 * Counter costs read off the cost's own picks and counter costs of any type (#1172):
 *
 * - "Remove all flame counters from X enemies →" (Radiate, community pack `human-torch-dh`): a `spendCounters` whose
 *   `target` names a slot the cost binds (`chooseTarget`, with a count), read once the picks are bound. With `all`
 *   every holder in the slot gives up every counter of the type, and the total is what `bind` reads.
 * - "Remove a counter from a [[Tech]] upgrade →" (Energy Surge, community pack `infamous-iron-man-aqt`):
 *   `counterType` `ANY_COUNTER` takes counters of whatever type the holder stores (`anyCounterTake`).
 *
 * RRG 1.8 "Initiating Abilities" (p. 24): the cost is determined (step 3) before it is paid (step 5), so the holders
 * are read after the picks; "Cost" (p. 13): paid in full or not at all, so each card an "all" cost names must give up
 * at least one counter (a card holding none pays nothing); "Cost" (p. 14): "up to" needs at least one counter, as an
 * "any number" cost does (by analogy, the reading `spendCounters.all` already takes).
 */

import type { AbilityCost, EngineDeps } from "./abilities.js";
import type { CostSelection } from "./commands.js";
import { allPurposeCountersOn, ANY_COUNTER, anyCounterTake, countersOfType } from "./counter-types.js";
import type { EngineErrorCode } from "./errors.js";
import type { InstanceId, PlayerId } from "./ids.js";
import { mustPlayer } from "./query.js";
import { cardsInPlay, type EffectContext, resolveRef, resolveValue } from "./select.js";
import type { Bindings, Vars } from "./stack.js";
import type { GameState } from "./state.js";
import type { TriggerEvent } from "./trigger-events.js";

type CounterCost = NonNullable<AbilityCost["spendCounters"]>;

interface CostFault {
  readonly code: EngineErrorCode;
  readonly message: string;
}

/** Whether a value reads a card the cost binds (a `slot` ref, an `inSlot` query). */
function readsSlot(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(readsSlot);
  if (value === null || typeof value !== "object") return false;
  const record = value as Readonly<Record<string, unknown>>;
  if (record.kind === "slot" || record.inSlot !== undefined) return true;
  return Object.values(record).some(readsSlot);
}

/** Whether a counter cost's holder is read from the cost's own picks, so it is planned after them. */
export const counterTargetReadsSlot = (target: CounterCost["target"]): boolean =>
  target !== undefined && target !== "self" && target !== "identity" && readsSlot(target);

/** The cards a counter cost names, in play, read with the payer as `you`, the ability's card as `self`. */
export function counterCostHolders(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  target: CounterCost["target"],
  bindings: Bindings,
): readonly InstanceId[] {
  if (target === undefined || target === "self") return [sourceId];
  if (target === "identity") return [mustPlayer(state, playerId).identity.instanceId];
  const context: EffectContext = { selfInstanceId: sourceId, controllerId: playerId, event: null, bindings, deps };
  const inPlay = cardsInPlay(state);
  return resolveRef(state, target, context).filter((id) => inPlay.includes(id));
}

/**
 * A counter cost whose holder is read from the picks (`counterTargetReadsSlot`), determined against them: `all`
 * counts every holder's counters (at least one on each), `upTo` takes `selection.counters` (the most it can, with none)
 * from its one holder, and a fixed or board-given amount must be on its one holder. Returns the cost to pay (a number
 * for `amount`; `all` kept, so `counterCostRemovals` takes everything from each holder) and the number to bind.
 */
export function planSlotCounterCost(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  counters: CounterCost,
  selection: CostSelection,
  bindings: Bindings,
  vars: Vars,
  event: TriggerEvent | null,
): { readonly counters: CounterCost; readonly bound: number } | CostFault {
  const { counterType } = counters;
  const holders = counterCostHolders(state, deps, sourceId, playerId, counters.target, bindings);
  if (holders.length === 0) return { code: "no_valid_target", message: "no card in play to remove counters from" };
  if (counters.all) {
    if (counters.upTo) return { code: "invalid_choice", message: "a counter cost is either 'up to' or 'each'" };
    // Each card named must give up at least one counter: one with none pays nothing (RRG 1.8 "Cost", p. 13).
    const held = holders.map((id) => countersOfType(state, id, counterType));
    if (held.some((count) => count < 1))
      return { code: "insufficient_resources", message: `a card named holds no ${counterType} counters to remove` };
    const total = held.reduce((sum, count) => sum + count, 0);
    return { counters: { ...counters, amount: total }, bound: total };
  }
  if (holders.length > 1) {
    return {
      code: "invalid_choice",
      message: `the counter cost names ${holders.length} cards; it needs exactly one`,
    };
  }
  const held = countersOfType(state, holders[0]!, counterType);
  if (counters.upTo) {
    if (typeof counters.amount !== "number")
      return { code: "invalid_choice", message: "an 'up to' counter cost needs a printed number" };
    const count = selection.counters ?? Math.min(counters.amount, held);
    if (!Number.isInteger(count) || count < 1 || count > counters.amount)
      return { code: "invalid_choice", message: `remove 1 to ${counters.amount} ${counterType} counters` };
    if (count > held) return { code: "insufficient_resources", message: `not enough ${counterType} counters` };
    const { upTo: _upTo, ...fixed } = counters;
    return { counters: { ...fixed, amount: count }, bound: count };
  }
  const context: EffectContext = { selfInstanceId: sourceId, controllerId: playerId, event, bindings, vars, deps };
  const amount =
    typeof counters.amount === "number"
      ? counters.amount
      : Math.max(0, Math.floor(resolveValue(state, counters.amount, context, deps)));
  if (held < amount) return { code: "insufficient_resources", message: `not enough ${counterType} counters` };
  return { counters: { ...counters, amount }, bound: amount };
}

/**
 * The choice a determined "remove a counter of any type" cost (`counterType` `ANY_COUNTER`, a number of counters, one
 * holder) leaves its payer: which types go, when the holder stores more than one and fewer go than it holds (Energy
 * Surge on a Uses upgrade holding its last Uses counter and an all-purpose one; review of #1172). Null when there is no
 * choice: another counter type, `all`, an amount still unread, or one type or every counter on the card.
 */
export function anyCounterCostTake(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  counters: CounterCost | undefined,
  bindings: Bindings,
): {
  readonly instanceId: InstanceId;
  readonly amount: number;
  readonly byType: Readonly<Record<string, number>>;
} | null {
  if (counters?.counterType !== ANY_COUNTER || counters.all || typeof counters.amount !== "number") return null;
  const holders = counterCostHolders(state, deps, sourceId, playerId, counters.target, bindings);
  if (holders.length !== 1) return null;
  const instanceId = holders[0]!;
  const { take, ambiguous } = anyCounterTake(state, instanceId, counters.amount, undefined, deps);
  if (!ambiguous) return null;
  return { instanceId, amount: take, byType: Object.fromEntries(allPurposeCountersOn(state, instanceId)) };
}

/**
 * The payer's named types for an "any type" counter cost (`CostSelection.counterTypes`), checked against the choice
 * the cost leaves (`anyCounterCostTake`): whole counts of types the card holds, no more of a type than it holds,
 * adding up to the counters removed. No `pick` when nothing was named or there is no choice to make (the name is
 * ignored, as `CostSelection` fields are on a cost without the decision).
 */
export function anyCounterCostPick(
  choice: ReturnType<typeof anyCounterCostTake>,
  named: Readonly<Record<string, number>> | undefined,
): { readonly pick?: Readonly<Record<string, number>> } | CostFault {
  if (!choice || !named) return {};
  const entries = Object.entries(named).filter(([, count]) => count !== 0);
  const fits = entries.every(
    ([type, count]) => Number.isInteger(count) && count > 0 && count <= (choice.byType[type] ?? 0),
  );
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  if (!fits || total !== choice.amount) {
    const held = Object.entries(choice.byType)
      .map(([type, count]) => `${count} ${type}`)
      .join(", ");
    return { code: "invalid_choice", message: `choose ${choice.amount} of the counters it holds (${held})` };
  }
  return { pick: Object.fromEntries(entries) };
}

/**
 * "Remove all flame counters from X enemies →" on an event printed with cost X (`InPlayCostPick.count`; Radiate,
 * community pack `human-torch-dh`; review of #1172): the cost's `chooseTargets` sized to exactly the number its count
 * reads now, with `vars` (the X paid for the card, a `chooseX` cost's X) bound. RRG 1.8 "Initiating Abilities" (p. 24):
 * the cost is determined (step 3) before anything is paid. A count below 1 chooses nothing and cannot be paid. The
 * cost as it is when it has no counted pick.
 */
export function sizeCostPicks(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
  vars: Vars,
  event: TriggerEvent | null = null,
): AbilityCost | CostFault {
  const pick = cost.chooseTargets;
  if (pick?.count === undefined) return cost;
  const context: EffectContext = { selfInstanceId: sourceId, controllerId: playerId, event, bindings: {}, vars, deps };
  const n = Math.max(0, Math.floor(resolveValue(state, pick.count, context, deps)));
  if (n < 1) return { code: "invalid_choice", message: "this cost chooses no card: its count is 0" };
  const { count: _count, max: _max, ...rest } = pick;
  return { ...cost, chooseTargets: { ...rest, min: n, max: n } };
}

/**
 * What a determined counter cost removes, holder by holder and type by type: one holder (or, for `all`, each one the
 * picks name), and for `ANY_COUNTER` the types the holder stores: `pick` when the payer named them
 * (`anyCounterCostPick`), else its own defined type first (`anyCounterTake`'s default order).
 */
export function counterCostRemovals(
  state: GameState,
  deps: EngineDeps,
  holders: readonly InstanceId[],
  counters: CounterCost,
  pick?: Readonly<Record<string, number>>,
): readonly (readonly [InstanceId, string, number])[] {
  if (typeof counters.amount !== "number") return [];
  const amount = counters.amount;
  return holders.flatMap((id) => {
    const take = counters.all ? undefined : amount;
    if (counters.counterType !== ANY_COUNTER) {
      const held = state.instances[id]?.counters[counters.counterType] ?? 0;
      return [[id, counters.counterType, take ?? held] as const];
    }
    return anyCounterTake(state, id, take, pick, deps).byType.map(([type, count]) => [id, type, count] as const);
  });
}
