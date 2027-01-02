/**
 * What keyboard and gamepad focus moves through on the pending-choice sheet.
 *
 * The Board's route (`focus.ts`) stops at the sheet: while a decision is open
 * the Board hands input over, and until now nothing picked it up, so a player
 * on a keyboard or a pad could walk the table and then not answer the question
 * it was waiting on. Same shape as the Board's route — a pure, stated order
 * rather than whatever order the draw calls happen to run in.
 *
 * The order is the sheet's own, top to bottom: the options as they are drawn,
 * then Confirm, then Decline when declining is legal. Nothing here decides
 * which answers are legal; the options are exactly `PendingChoice.options`.
 */

import { t } from "../i18n/translate.js";
import type { PendingChoice } from "@mc/engine";

export type ChoiceFocusTarget =
  | { readonly kind: "option"; readonly optionId: string }
  | { readonly kind: "confirm" }
  | { readonly kind: "decline" }
  /** "Show the choices" on a collapsed decision: it opens the full sheet and answers nothing. */
  | { readonly kind: "reopen" }
  /** A control of the banner a decision steps aside to while the table is looked over: back, move, or one seat's side. */
  | { readonly kind: "peek"; readonly control: string }
  /** The privacy cover over a look-at's cards in a hot-seat game (`view/look-at-choice.ts`, Q74). */
  | { readonly kind: "reveal" }
  /** One control of a whole-number report's stepper (`view/report-fact-entry.ts`): "minus", "plus" or "set:<n>". */
  | { readonly kind: "report"; readonly control: string }
  /** The bottom guide strip's own controls (`ui/guide-strip.ts`), when one is drawn over this sheet (guided mode
   * the lesson's defend step, §3.10/§7 accessibility fix) — appended by `ChoiceOverlay` itself, after the sheet's
   * own route, since `PendingChoice` carries nothing about the guide. `"guidePrimary"` only appears when the
   * strip actually drew one (`ui/guide-strip.ts#GuideStripContent.onPrimary`'s own doc comment). */
  | { readonly kind: "guideSkip" }
  | { readonly kind: "guideStop" }
  | { readonly kind: "guidePrimary" };

/**
 * The order a card choice draws its options in: the picked row first, in pick
 * order, then the unpicked stack in the engine's order — `ChoiceOverlay`'s two
 * rows, read left to right and top to bottom.
 */
export function cardChoiceDisplayOrder(
  options: PendingChoice["options"],
  selected: readonly string[],
): readonly string[] {
  const offered = new Set(options.map((option) => option.optionId));
  return [
    ...selected.filter((optionId) => offered.has(optionId)),
    ...options.map((option) => option.optionId).filter((optionId) => !selected.includes(optionId)),
  ];
}

/**
 * The sheet's route, given the option ids in the order they are drawn. Confirm
 * takes focus even while it can't be pressed, for the same reason the Board's
 * unusable buttons do: "choose 2 to continue" is on it.
 */
export function choiceFocusOrder(shownOptionIds: readonly string[], canDecline: boolean): readonly ChoiceFocusTarget[] {
  return [
    ...shownOptionIds.map((optionId): ChoiceFocusTarget => ({ kind: "option", optionId })),
    { kind: "confirm" },
    ...(canDecline ? [{ kind: "decline" } as const] : []),
  ];
}

/** Where a pad's A picks the sheet up with nothing focused: the first card not picked yet, else the first card. */
export function firstPickTarget(
  route: readonly ChoiceFocusTarget[],
  selected: readonly string[],
): ChoiceFocusTarget | null {
  const options = route.filter((target) => target.kind === "option");
  return options.find((target) => !selected.includes(target.optionId)) ?? options[0] ?? null;
}

/**
 * Where the ring stands as a question opens on the table for a controller, so it is never without one: on Confirm once
 * that can be pressed, which is what A means there, else on the first answer not picked yet, else the first stop.
 * `answers` are the options that answer it: a stop that only reads a card (the asking card's) is passed over, even when
 * the one answer there is starts picked.
 */
export function openingFocus(
  route: readonly ChoiceFocusTarget[],
  selected: readonly string[],
  ready: boolean,
  answers: readonly string[],
): ChoiceFocusTarget | null {
  const confirm = ready ? route.find((target) => target.kind === "confirm") : undefined;
  const own = route.filter((target) => target.kind === "option" && answers.includes(target.optionId));
  return confirm ?? firstPickTarget(own, selected) ?? route[0] ?? null;
}

/**
 * What a freshly opened choice starts with selected. A lone option ("Trigger an ability? · Backflip", "Choose a
 * target · The Break-In!") starts picked, so the sheet reads as the yes/no question it is: Confirm takes it, Decline
 * doesn't. Anything with more than one option starts empty — picking is the question.
 *
 * A discard or a payment is never a yes/no: nothing optional starts picked ("you may discard any number" with one
 * card in hand must not start with that card thrown away). Only an amount the rules force, with no choice left in
 * it (every card must go), starts picked.
 *
 * Nor is a lone interrupt that would leave a cost unpaid (`undoesCost`, #1655): Confirm must not undo a payment.
 */
export function initialChoiceSelection(
  choice: Pick<PendingChoice, "options" | "maxSelections"> & Partial<Pick<PendingChoice, "prompt" | "minSelections">>,
  undoesCost = false,
): readonly string[] {
  if (choice.prompt && NEVER_PRESELECTED.has(choice.prompt.kind)) {
    const forced = (choice.minSelections ?? 0) > 0 && choice.minSelections === choice.options.length;
    return forced ? choice.options.map((option) => option.optionId) : [];
  }
  if (undoesCost && !choice.minSelections) return [];
  const [only] = choice.options;
  return choice.options.length === 1 && choice.maxSelections >= 1 && only ? [only.optionId] : [];
}

const NEVER_PRESELECTED: ReadonlySet<string> = new Set([
  "spendResources",
  "discardDownToHandSize",
  "discardOverAllyLimit",
  "discardOverPlayerSideSchemeLimit",
  "discardRestricted",
  // Paying is optional too: a lone card to spend is not already spent.
  "payForCard",
  "payForAbility",
]);

/**
 * A choice whose only legal answer is the empty one: nothing can be picked, the options are there to be *seen*
 * (`ChoicePrompt lookAt`, "look at the top card of any deck"). The sheet shows them and answers with a single
 * "Done" — no Decline, since there is nothing to decline.
 */
export const isAcknowledgeOnly = (choice: Pick<PendingChoice, "maxSelections">): boolean => choice.maxSelections === 0;

/**
 * True when the sheet offers Decline: picking nothing is legal, and picking something is too. A window's payment
 * (`payForAbility` / `payForCard`) declines by paying nothing, so it keeps its Decline even with nothing to pick:
 * its Confirm needs a payment, and without Decline the sheet had no way forward (issue #654, Machine Man with an
 * empty hand).
 */
export const canDeclineChoice = (
  choice: Pick<PendingChoice, "minSelections" | "maxSelections"> & { readonly prompt?: PendingChoice["prompt"] },
): boolean =>
  choice.minSelections === 0 &&
  (!isAcknowledgeOnly(choice) || choice.prompt?.kind === "payForAbility" || choice.prompt?.kind === "payForCard");

/** The commit button's label: "Done" for an acknowledge-only sheet, "Confirm" for a decision. */
export const commitLabelOf = (choice: Pick<PendingChoice, "maxSelections">): string =>
  t(isAcknowledgeOnly(choice) ? "choice.done" : "choice.confirm");

/**
 * The fewest picks Confirm needs. When declining is legal the sheet already has
 * a Decline button for "none", so Confirm with nothing picked is the same answer
 * wearing the wrong label — and read in play as a Confirm that did nothing.
 * An acknowledge-only sheet has no Decline, and its "Done" needs nothing picked.
 */
export function confirmMinimum(choice: Pick<PendingChoice, "options" | "minSelections" | "maxSelections">): number {
  if (isAcknowledgeOnly(choice)) return 0;
  return choice.minSelections === 0 && choice.options.length > 0 ? 1 : choice.minSelections;
}

/**
 * The picks after pressing `optionId`: a picked option is dropped, a single pick is replaced, and otherwise the option
 * joins the end while there is room. For an `ordered` choice the list's order is the answer's order, so the n-th press
 * is the n-th to resolve (the sheet's number chips read this list).
 */
export function toggledSelection(selected: readonly string[], optionId: string, max: number): readonly string[] {
  if (selected.includes(optionId)) return selected.filter((id) => id !== optionId);
  if (max === 1) return [optionId];
  return selected.length < max ? [...selected, optionId] : selected;
}

/** True when Confirm can be pressed with `selectedCount` picks. */
export function canConfirmChoice(
  choice: Pick<PendingChoice, "options" | "minSelections" | "maxSelections">,
  selectedCount: number,
): boolean {
  return selectedCount >= confirmMinimum(choice) && selectedCount <= choice.maxSelections;
}

/** One string per focusable thing on the sheet, so a rect can be looked up by what it is. */
export const choiceFocusKey = (target: ChoiceFocusTarget): string =>
  target.kind === "option"
    ? `option:${target.optionId}`
    : target.kind === "report"
      ? `report:${target.control}`
      : target.kind === "peek"
        ? target.control
        : target.kind;

/** True when two targets name the same thing, so focus survives a rebuild — and a card moving between rows. */
export const sameChoiceTarget = (a: ChoiceFocusTarget | null, b: ChoiceFocusTarget | null): boolean =>
  a !== null && b !== null && choiceFocusKey(a) === choiceFocusKey(b);
