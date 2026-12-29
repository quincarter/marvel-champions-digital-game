/** What a goal tile says: its count with the unit in words, and what happens at the end of it. Pure. */

import { en } from "../i18n/en.js";
import { t, tPlural, type PluralBase } from "../i18n/translate.js";
import { shownCounterName } from "./grid-space-name.js";
import type { EnvironmentGoal } from "./environment-goal.js";

/** "chimes" for 3 chime counters: the unit's own plural where the catalog has one, else the counter's name. */
function unitOf(name: string, count: number): string {
  if (name === "damage") return t("board.goal.damageWord");
  if (name === "threat") return t("board.threatWord").toLowerCase();
  const base = `board.goal.unit.${name}`;
  return Object.hasOwn(en, `${base}_other`) ? tPlural(base as PluralBase, count) : shownCounterName(name);
}

/**
 * "2 / 3 chimes" for a count that fills, "2 locks left" for one that runs down. A count down is never a bare number:
 * its word stays on a `narrow` bar, cut to "left".
 */
export function goalCount(
  goal: EnvironmentGoal,
  narrow = false,
): {
  readonly number: string;
  readonly rest: string;
  readonly word: string;
  readonly keepWord?: true;
} {
  const number = `${goal.count}`;
  if (!goal.down) return { number, rest: ` / ${goal.max}`, word: unitOf(goal.name, goal.max) };
  const word = narrow
    ? tPlural("board.goal.leftShort", goal.count)
    : tPlural("board.goal.left", goal.count, { unit: unitOf(goal.name, goal.count) });
  return { number, rest: "", word, keepWord: true };
}

/** "Flips at 3", "Lose at 4": null where the card does something there with no short word. */
export function goalOutcomeWords(goal: EnvironmentGoal): string | null {
  const count = goal.down ? 0 : goal.max;
  if (goal.outcome === "loss") return t("board.goal.loseAt", { count });
  if (goal.outcome === "win") return t("board.goal.winAt", { count });
  return goal.outcome === "flip" ? t("board.goal.flipsAt", { count }) : null;
}
