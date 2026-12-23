/**
 * The warning on an interrupt window whose damage is a cost being paid (issue #1655): taking less of it leaves the cost
 * unpaid, so what it pays for does not happen (RRG 1.8 "Cost", p. 14). Whether it is one is the engine's to say
 * (`damageCostPaysFor`).
 */
import { damageCostPaysFor, type EngineDeps, type GameState, type PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";

/** The effects that leave less of the damage taken (Energy Barrier prevents it, Metal Bracer reduces it). */
const LESSENS: ReadonlySet<unknown> = new Set(["preventDamage", "reduceDamage", "reduceDamageTo"]);

/** Whether an ability's effects lessen damage anywhere in their tree. */
function lessensDamage(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(lessensDamage);
  if (typeof node !== "object" || node === null) return false;
  return LESSENS.has((node as { kind?: unknown }).kind) || Object.values(node).some(lessensDamage);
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
  const window = state.stack.find((frame) => frame.frameId === choice.frameId);
  const paysFor = window?.kind === "window" ? damageCostPaysFor(state, window.eventFrameId) : null;
  if (!paysFor) return null;
  return t(paysFor === "thwart" ? "choice.costDamage.thwart" : "choice.costDamage");
}
