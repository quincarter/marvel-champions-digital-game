/**
 * A card pick with a cap on part of its options (`ChoicePrompt chooseCostCards.atMostOf`, #1235): the payer of a
 * discard at random beside each player's discard from hand picks their own cards, but at most `atMost` of the cards the
 * random discard can take, so it can still be paid (costs are paid together and in full, RRG 1.8 "Cost", p. 13-14).
 * The engine refuses a selection over the cap; this keeps the sheet from offering one: once the cap is reached, the
 * rest of those cards are drawn disabled and a tap on one does nothing, and a line under the prompt says why.
 */

import type { PendingChoice } from "@mc/engine";
import { tPlural } from "../i18n/translate.js";
import type { CardLanguage } from "../art/card-language.js";
import { toggledSelection } from "./choice-focus.js";

type Cap = { readonly cards: ReadonlySet<string>; readonly atMost: number };

/** The cap on `choice`'s options, or null when it has none. */
export function pickCapOf(choice: Pick<PendingChoice, "prompt">): Cap | null {
  const prompt = choice.prompt;
  if (prompt.kind !== "chooseCostCards" || !prompt.atMostOf) return null;
  return { cards: new Set(prompt.atMostOf.cards), atMost: prompt.atMostOf.atMost };
}

/** The options a tap cannot add now: the capped cards not yet picked, once `atMost` of them are. */
export function cappedOptionIds(
  choice: Pick<PendingChoice, "prompt">,
  selected: readonly string[],
): ReadonlySet<string> {
  const cap = pickCapOf(choice);
  if (!cap) return new Set();
  const taken = selected.filter((id) => cap.cards.has(id)).length;
  if (taken < cap.atMost) return new Set();
  return new Set([...cap.cards].filter((id) => !selected.includes(id)));
}

/**
 * `toggledSelection` that never adds a capped card: a picked one can still be taken back. With room for one pick only
 * (`max` 1) a tap swaps picks, so a capped card is let in only when the swap keeps the count under the cap.
 */
export function cappedToggle(
  choice: Pick<PendingChoice, "prompt">,
  selected: readonly string[],
  optionId: string,
  max: number,
): readonly string[] {
  const next = toggledSelection(selected, optionId, max);
  const cap = pickCapOf(choice);
  if (!cap) return next;
  return next.filter((id) => cap.cards.has(id)).length > cap.atMost ? selected : next;
}

/** The line under the prompt saying why some cards stop being offered, or null without a cap. */
export function pickCapNoteOf(choice: Pick<PendingChoice, "prompt">, lang?: CardLanguage): string | null {
  const cap = pickCapOf(choice);
  if (!cap) return null;
  return tPlural("choice.randomDiscardCap", cap.atMost, undefined, lang);
}

/** The height a note wrapped over `lines` lines takes beyond its first line, given its whole `height`: 0 for one line. */
export function wrappedNoteExtra(height: number, lines: number): number {
  if (lines <= 1) return 0;
  return Math.ceil((height * (lines - 1)) / lines);
}
