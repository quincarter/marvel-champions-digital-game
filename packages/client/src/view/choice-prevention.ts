/**
 * What each option of a damage window prevents, for the tile's frame and its words (#1135): green when it prevents all
 * of the incoming damage, yellow when some, grey when none ("prevents 0": the card may still be worth playing for its
 * other effect, so it is marked, not removed). Colour is never the whole signal: every level carries its note, "prevents
 * 2 of 3". Read off the ability's own `preventDamage` effect and the window's damage event by `preventionAmountOf`, the
 * engine's `resolveValue` and no card id; an option with no such effect, or an amount only fixed by playing it, has no
 * entry.
 */
import type { EngineDeps, GameState, PendingChoice } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { attackedEnemyNotesOf } from "./combat-reminders.js";
import { preventionAmountOf } from "./interrupt-prevention.js";

/**
 * `warn`: not a prevention but a note the player should read first (the enemy a "when you attack" pick is about,
 * #1424).
 */
export type PreventionLevel = "all" | "some" | "none" | "warn";

export interface OptionPrevention {
  readonly level: PreventionLevel;
  readonly note: string;
  /**
   * Shorter wordings of `note`, longest first, for a tile too narrow for it: the tile takes the first that fits, so a
   * number is never cut from its unit by an ellipsis (#1424). Absent for notes that have none.
   */
  readonly shorter?: readonly string[];
}

export function preventionNoteOf(prevented: number, incoming: number): OptionPrevention {
  if (prevented <= 0) return { level: "none", note: t("choice.preventsNone", { total: incoming }) };
  if (prevented >= incoming) return { level: "all", note: t("choice.preventsAll", { total: incoming }) };
  return { level: "some", note: t("choice.preventsSome", { amount: prevented, total: incoming }) };
}

export function optionPreventionsOf(
  state: GameState,
  choice: PendingChoice,
  deps: EngineDeps,
): ReadonlyMap<string, OptionPrevention> {
  // The enemy under attack, on a pick made in the attack's interrupt window (`attackedEnemyNotesOf`).
  const notes = new Map<string, OptionPrevention>(attackedEnemyNotesOf(state, choice, deps));
  if (choice.prompt.kind !== "chooseTriggers" || choice.prompt.event.kind !== "dealDamage") return notes;
  for (const option of choice.options) {
    if (option.ref.kind !== "card" && option.ref.kind !== "ability") continue;
    const amount = preventionAmountOf(state, deps, {
      instanceId: option.ref.instanceId,
      abilityId: option.ref.kind === "ability" ? option.ref.abilityId : null,
    });
    if (amount) notes.set(option.optionId, preventionNoteOf(amount.prevented, amount.incoming));
  }
  return notes;
}
