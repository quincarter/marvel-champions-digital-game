/**
 * The warning on an interrupt window whose damage is a cost being paid (issue #1655): taking less of it leaves the cost
 * unpaid, so what it pays for does not happen (RRG 1.8 "Cost", p. 14). Whether it is one is the engine's to say
 * (`damageCostPaysFor`), and so is which interrupts would lessen it (`couldLessenDamage`).
 */
import {
  couldLessenDamage,
  damageCostPaysFor,
  type DamageCostPaysFor,
  type EngineDeps,
  type GameState,
  type PendingChoice,
} from "@mc/engine";
import { t } from "../i18n/translate.js";

/** What the damage this window answers is paying for; null when it is no cost, or the choice is no trigger window. */
export function costDamagePaysFor(state: GameState, choice: PendingChoice): DamageCostPaysFor | null {
  const window = state.stack.find((frame) => frame.frameId === choice.frameId);
  return window?.kind === "window" ? damageCostPaysFor(state, window.eventFrameId) : null;
}

/** "This damage is a cost …", when an option on offer could lessen it; null for any other choice. */
export function costDamageWarningOf(
  state: GameState,
  choice: PendingChoice | null | undefined,
  deps: EngineDeps,
): string | null {
  if (choice?.prompt.kind !== "chooseTriggers" || choice.prompt.timing !== "interrupt") return null;
  const { event } = choice.prompt;
  if (event.kind !== "dealDamage") return null;
  const damage = {
    unpreventable: event.unpreventable === true,
    toIdentity: state.players.some((player) => player.identity.instanceId === event.targetInstanceId),
  };
  const lessens = choice.options.some(
    ({ ref }) => ref.kind === "ability" && couldLessenDamage(deps.abilities[ref.abilityId], damage),
  );
  if (!lessens) return null;
  const paysFor = costDamagePaysFor(state, choice);
  if (!paysFor) return null;
  return t(paysFor === "ability" ? "choice.costDamage" : `choice.costDamage.${paysFor}`);
}
