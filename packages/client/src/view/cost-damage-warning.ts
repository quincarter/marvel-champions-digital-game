/**
 * The warning on an interrupt window whose damage is a cost being paid (issue #1655): taking less of it leaves the cost
 * unpaid, so the ability the player just used does nothing (RRG 1.8 "Cost", p. 14: "If any of the damage is prevented,
 * then the cost has not been paid"). A cost of *dealing* damage stays paid whatever is prevented (same page), so it has
 * no warning. Read off the stack, not the card: only a cost of taking damage is followed by a `settleCostDamage` step
 * (`cost-damage.ts` in the engine).
 */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";

/** The effects that leave less of the damage taken (Energy Barrier prevents it, Metal Bracer reduces it). */
const LESSENS: ReadonlySet<unknown> = new Set(["preventDamage", "reduceDamage", "reduceDamageTo"]);

/** Whether an ability's effects lessen damage anywhere in their tree. */
function lessensDamage(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(lessensDamage);
  if (typeof node !== "object" || node === null) return false;
  return LESSENS.has((node as { kind?: unknown }).kind) || Object.values(node).some(lessensDamage);
}

/** Whether the window's damage is dealt as a cost still to be settled. */
function paysACost(state: GameState, choice: PendingChoice): boolean {
  const window = state.stack.find((frame) => frame.frameId === choice.frameId);
  const eventAt =
    window?.kind === "window" ? state.stack.findIndex((frame) => frame.frameId === window.eventFrameId) : -1;
  // The top of the stack is first. What dealt the damage is the effects frame right under it, a damage group at most between.
  for (let at = eventAt + 1; eventAt >= 0 && at < state.stack.length; at++) {
    const frame = state.stack[at]!;
    if (frame.kind === "damageGroup") continue;
    if (frame.kind !== "effects") return false;
    return frame.effects.slice(frame.cursor).some((effect) => effect.kind === "settleCostDamage");
  }
  return false;
}

/** "This damage is a cost …", when an option on offer could lessen it; null for any other choice. */
export function costDamageWarningOf(
  state: GameState,
  choice: PendingChoice | null | undefined,
  deps: EngineDeps,
): string | null {
  if (choice?.prompt.kind !== "chooseTriggers" || choice.prompt.timing !== "interrupt") return null;
  const { event } = choice.prompt;
  if (event.kind !== "dealDamage" || event.unpreventable) return null;
  const lessens = choice.options.some(
    ({ ref }) => ref.kind === "ability" && lessensDamage(deps.abilities[ref.abilityId]),
  );
  if (!lessens) return null;
  return paysACost(state, choice) ? t("choice.costDamage") : null;
}
