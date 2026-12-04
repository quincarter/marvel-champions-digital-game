/**
 * Costs whose size the payer chooses or the board gives (#1172): the X a cost names (`AbilityCost.chooseX`), cost
 * amounts read as values (`damageCards.amount`, `dealDamage.amount`), and "reduce your REC by X" for the answered event
 * (`AbilityCost.reduceStat`). `planCost` (`actions.ts`) calls these; `payCost` pays `reduceStat` here.
 *
 * RRG 1.8 "Non-Numerical Variable" (p. 30): "For costs involving the letter X, the value of X is defined by card ability
 * or player choice". RRG 1.8 "Initiating Abilities" (p. 24): the cost is determined (step 3) before it is paid (step 5),
 * so X is picked, and every amount it sizes read, before anything is paid. RRG 1.8 "Cost" (p. 13): a cost is paid in
 * full or not at all, so an X the rest of the cost cannot pay is not a legal pick.
 */

import type { AbilityCost, ChosenXCost, EngineDeps, ReduceStatCost } from "./abilities.js";
import type { CostSelection } from "./commands.js";
import type { Ctx } from "./ctx.js";
import { addLastingEffect } from "./effects.js";
import { EngineInvariantError, type EngineErrorCode } from "./errors.js";
import type { FrameId, InstanceId, PlayerId } from "./ids.js";
import { characterProfile, mustPlayer } from "./query.js";
import { type EffectContext, resolveValue } from "./select.js";
import type { ValueSpec } from "./spec.js";
import type { Frame } from "./resolve/frames.js";
import { basicPowerUseFrameId } from "./stack.js";
import type { GameState } from "./state.js";
import type { TriggerEvent } from "./trigger-events.js";

interface CostFault {
  readonly code: EngineErrorCode;
  readonly message: string;
}

const contextOf = (
  sourceId: InstanceId,
  playerId: PlayerId,
  event: TriggerEvent | null,
  deps: EngineDeps,
  bindings: EffectContext["bindings"] = {},
  vars: Readonly<Record<string, number>> = {},
): EffectContext => ({ selfInstanceId: sourceId, controllerId: playerId, event, bindings, vars, deps });

const whole = (state: GameState, spec: number | ValueSpec, context: EffectContext, deps: EngineDeps): number =>
  Math.max(0, Math.floor(typeof spec === "number" ? spec : resolveValue(state, spec, context, deps)));

/**
 * A bound of a `chooseX` range, read now as a whole number of at least 0, or null when it is no number at all. A
 * printed bound must be a safe integer (`validateDefinition` refuses any other, and a pack that skipped it is refused
 * here: no X, so a printed 2.5, Infinity or NaN gives none). A computed one is rounded down and clamped to `Number.MAX_SAFE_INTEGER` (a value past it, Infinity included,
 * leaves the range open above; `payableChosenX` bounds what it lists by the table), and NaN is refused.
 */
function rangeBound(
  state: GameState,
  spec: number | ValueSpec,
  context: EffectContext,
  deps: EngineDeps,
): number | null {
  if (typeof spec === "number") return Number.isSafeInteger(spec) ? Math.max(0, spec) : null;
  const value = resolveValue(state, spec, context, deps);
  if (Number.isNaN(value)) return null;
  return Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(value)));
}

/** The range a `chooseX` cost's X is picked from, read now: whole numbers, `min` never below 0. Null when empty. */
export function chosenXRange(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  chooseX: ChosenXCost,
  event: TriggerEvent | null,
): { readonly min: number; readonly max: number } | null {
  const context = contextOf(sourceId, playerId, event, deps);
  const min = rangeBound(state, chooseX.min, context, deps);
  const max = rangeBound(state, chooseX.max, context, deps);
  return min === null || max === null || max < min ? null : { min, max };
}

/** The most X values `payableChosenX` ever tries (engine-specific; see `chosenXCeiling`). */
export const X_LIST_CAP = 10_000;

/**
 * How far up `payableChosenX` looks when no part of the cost gives X an exact limit (`exactXLimit`): past every amount
 * the table holds, and never past `X_LIST_CAP`. Whatever a cost's X sizes is paid out of the game state (resources
 * generated from cards, cards picked, counters or threat removed, damage dealt), so an X larger than `PER_CARD` per card
 * plus every token on the table sizes more than any part of a real cost could hold; the fixed cap keeps an absurd
 * token count (1e12 counters from a mod) from making the scan absurd too.
 *
 * Engine-specific (no rules source sets a cap): it bounds only the X values *listed* (`LegalAction.costX`, the window's
 * `chooseNumber` prompt, the smallest-X default). A cost whose X nothing limits ("deal X damage to a character you
 * control" with a computed or huge printed max) lists X up to here; an X a command names past it is still checked
 * against the range and the cost by `chosenXFault` and `planCost`, and paid if they allow it.
 */
export function chosenXCeiling(state: GameState): number {
  const PER_CARD = 10;
  let total = 0;
  for (const instance of Object.values(state.instances ?? {})) {
    total += PER_CARD + safeCount(instance.damage) + safeCount(instance.threat);
    for (const n of Object.values(instance.statuses ?? {})) total += safeCount(n);
    for (const n of Object.values(instance.counters ?? {})) total += safeCount(n);
    if (total >= X_LIST_CAP) return X_LIST_CAP;
  }
  return total;
}

const safeCount = (n: number | undefined): number => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : 0);

/**
 * The most X a part of the cost can take, exactly, when one is sized by X itself: "reduce your REC by X" is payable
 * only up to the REC the identity has (`sizeCostAmounts`). Null when no part gives one (X sizes only damage, say).
 */
function exactXLimit(
  state: GameState,
  deps: EngineDeps,
  playerId: PlayerId,
  cost: AbilityCost,
  bind: string,
): number | null {
  const amount = cost.reduceStat?.amount;
  if (!cost.reduceStat || typeof amount !== "object" || amount.kind !== "var" || amount.name !== bind || amount.of)
    return null;
  const identity = mustPlayer(state, playerId).identity.instanceId;
  const held = characterProfile(state, identity, deps)?.[cost.reduceStat.stat] ?? 0;
  return Number.isFinite(held) ? Math.max(0, Math.floor(held)) : null;
}

/**
 * The X values of a `chooseX` cost that the whole cost can pay right now, in increasing order: each X in the range
 * for which `plans(x)` (the cost planned with that X named) succeeds. Every X from the range's least is tried (a
 * payable X may follow unpayable ones, so there is no stopping at the first that fails) up to the range's most, or
 * less: the exact limit a part of the cost sets (`exactXLimit`), else `chosenXCeiling`; never more than
 * `X_LIST_CAP` values, so a huge or open range returns.
 */
export function payableChosenX(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost | undefined,
  event: TriggerEvent | null,
  plans: (x: number) => boolean,
): readonly number[] {
  if (!cost?.chooseX) return [];
  const range = chosenXRange(state, deps, sourceId, playerId, cost.chooseX, event);
  if (!range) return [];
  const limit = exactXLimit(state, deps, playerId, cost, cost.chooseX.bind) ?? chosenXCeiling(state);
  const last = Math.min(range.max, range.min + X_LIST_CAP - 1, Math.max(range.min, limit));
  const payable: number[] = [];
  for (let x = range.min; x <= last; x++) if (plans(x)) payable.push(x);
  return payable;
}

/** Whether a named X (`CostSelection.x`) is a whole number in the cost's range; the fault if not. */
export function chosenXFault(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  chooseX: ChosenXCost,
  selection: CostSelection,
  event: TriggerEvent | null,
): CostFault | null {
  const range = chosenXRange(state, deps, sourceId, playerId, chooseX, event);
  if (!range) return { code: "invalid_choice", message: "there is no X this cost can be paid with" };
  const x = selection.x;
  if (x === undefined || !Number.isInteger(x) || x < range.min || x > range.max) {
    return { code: "invalid_choice", message: `X for this cost is ${range.min} to ${range.max}, not ${x}` };
  }
  return null;
}

/**
 * The cost with its value-sized amounts read (`damageCards.amount`, `dealDamage.amount`, `reduceStat.amount`), with the
 * cost's picks and X bound, so the plan carries numbers and the payment pays what was checked; or why it cannot be
 * paid (`reduceStat` past the stat, or with no event to last for). The same object when nothing was read.
 */
export function sizeCostAmounts(
  state: GameState,
  deps: EngineDeps,
  sourceId: InstanceId,
  playerId: PlayerId,
  cost: AbilityCost,
  bindings: EffectContext["bindings"],
  vars: Readonly<Record<string, number>>,
  event: TriggerEvent | null,
): AbilityCost | CostFault {
  const context = contextOf(sourceId, playerId, event, deps, bindings, vars);
  let sized = cost;
  if (cost.damageCards && typeof cost.damageCards.amount !== "number") {
    sized = {
      ...sized,
      damageCards: { ...cost.damageCards, amount: whole(state, cost.damageCards.amount, context, deps) },
    };
  }
  if (cost.dealDamage && typeof cost.dealDamage.amount !== "number") {
    sized = {
      ...sized,
      dealDamage: { ...cost.dealDamage, amount: whole(state, cost.dealDamage.amount, context, deps) },
    };
  }
  if (cost.reduceStat) {
    if (event === null) {
      return { code: "invalid_choice", message: "a stat reduced as a cost lasts for the event the ability answers" };
    }
    const amount = whole(state, cost.reduceStat.amount, context, deps);
    const identity = mustPlayer(state, playerId).identity.instanceId;
    const held = characterProfile(state, identity, deps)?.[cost.reduceStat.stat] ?? 0;
    if (held < amount) {
      return {
        code: "insufficient_resources",
        message: `your ${cost.reduceStat.stat.toUpperCase()} is ${held}; this cost reduces it by ${amount}`,
      };
    }
    if (typeof cost.reduceStat.amount !== "number") sized = { ...sized, reduceStat: { ...cost.reduceStat, amount } };
  }
  return sized;
}

/** A cost amount `sizeCostAmounts` has read: a number by the time the cost is paid. */
export function sizedAmount(amount: number | ValueSpec): number {
  if (typeof amount !== "number") throw new EngineInvariantError("a cost amount was paid before it was read");
  return amount;
}

/**
 * Pays "reduce your REC by X →" (`AbilityCost.reduceStat`): a lasting modifier on the payer's identity that ends with
 * the event the ability answers. For a "when you use a basic power" trigger that is the use itself (its attack, thwart,
 * or the recovery's own `basicRecovery` event, `basicPowerUseFrameId`), which is where the stat is read; for any other
 * event, that event's frame. Nothing to time it to (the event has already finished), nothing is added.
 */
export function payReduceStatCost(
  ctx: Ctx,
  sourceId: InstanceId,
  playerId: PlayerId,
  reduce: ReduceStatCost,
  paidFor: Frame<"ability"> | Frame<"playCard"> | null,
): void {
  const amount = sizedAmount(reduce.amount);
  const frameId = reducedForFrame(ctx.state.stack, paidFor);
  if (amount <= 0 || frameId === null) return;
  addLastingEffect(
    ctx,
    {
      kind: "statModifier",
      stat: reduce.stat,
      amount: { kind: "const", value: -amount },
      targets: [mustPlayer(ctx.state, playerId).identity.instanceId],
      affects: null,
      scope: { selfInstanceId: sourceId, controllerId: playerId, vars: {}, bindings: {} },
    },
    { kind: "endOfEvent", frameId },
  );
}

function reducedForFrame(
  stack: GameState["stack"],
  paidFor: Frame<"ability"> | Frame<"playCard"> | null,
): FrameId | null {
  const event = paidFor?.event;
  if (event?.kind === "basicPowerUsing") return basicPowerUseFrameId(stack, event.power, event.characterInstanceId);
  const frameId = paidFor?.eventFrameId ?? null;
  return frameId !== null && stack.some((f) => f.frameId === frameId) ? frameId : null;
}
