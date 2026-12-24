/**
 * What a target pick will be used for, when the amount is known: "Deal 3 damage", "Remove 3 threat" (issue #1655, In
 * Harm's Way's X). One line for the whole pick when every target would take the same, else a note on each target. The
 * number is the engine's `pendingTargetAmount`, never worked out here.
 */

import {
  pendingTargetAmount,
  type EngineDeps,
  type GameState,
  type InstanceId,
  type PendingAmount,
  type PendingChoice,
} from "@mc/engine";
import { t } from "../i18n/translate.js";

/** Null for a choice that is not the open one, not a target pick, or whose amount cannot be known yet. */
const pendingOf = (state: GameState, choice: PendingChoice, deps: EngineDeps): PendingAmount | null =>
  state.pendingChoice?.choiceId === choice.choiceId ? pendingTargetAmount(state, deps) : null;

const worded = (kind: PendingAmount["kind"], amount: number): string =>
  t(kind === "damage" ? "pendingAmount.damage" : "pendingAmount.threatRemoved", { amount });

/** The line for the whole pick; null too when the targets would take different amounts (`pendingAmountNotesOf`). */
export function pendingAmountNoteOf(state: GameState, choice: PendingChoice, deps: EngineDeps): string | null {
  const pending = pendingOf(state, choice, deps);
  const [amount, ...others] = new Set(pending?.amounts.values());
  return pending && amount !== undefined && others.length === 0 ? worded(pending.kind, amount) : null;
}

/** Each target's own amount, where they differ; empty when one line says it for all of them. */
export function pendingAmountNotesOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
): ReadonlyMap<InstanceId, string> {
  const pending = pendingOf(state, choice, deps);
  if (!pending || new Set(pending.amounts.values()).size < 2) return new Map();
  return new Map([...pending.amounts].map(([id, amount]) => [id, worded(pending.kind, amount)]));
}
