/**
 * "Cards that can't be played" (owner, 2026-10-03): the sheet both seat screens open when the player presses Play (Take your
 * seats) or Sign (Sign the roster) while a card in a seated deck cannot enter play beside another seat's hero. The contract of
 * its elements: the one `mc-name-conflict` event and the models the scene hands the sheet. Words arrive translated.
 *
 * Focus stops keep the names the specs and the pad route use: `replace:<n>` and `keep:<n>` per row, `back` and `continue`
 * in the list; `pick:<card id>`, `cancel` and `confirm` in the replacement picker.
 */
import type { HintGlyph, ControlGlyph } from "@mc/ui";

export const NAME_CONFLICT_EVENT = "mc-name-conflict";

export type NameConflictEvent =
  /** A row's Replace (opens the picker for it). */
  | { readonly type: "replace"; readonly index: number }
  /** A row's Keep as a resource. */
  | { readonly type: "keep"; readonly index: number }
  /** A candidate in the picker chosen (a tap; a tap on the chosen one confirms it). */
  | { readonly type: "select"; readonly cardId: string }
  /** A candidate held (or the route's Inspect): look at the card. */
  | { readonly type: "inspect"; readonly cardId: string }
  /** The picker's Replace button. */
  | { readonly type: "confirm" }
  /** The picker's Back. */
  | { readonly type: "cancel" }
  /** The list's Back. */
  | { readonly type: "back" }
  /** The list's Continue (every card answered). */
  | { readonly type: "continue" };

export type ConflictStatus = "pending" | "replaced" | "kept";

/** One clash in the list. */
export interface ConflictRowModel {
  readonly index: number;
  /** The clash in one short line. */
  readonly line: string;
  readonly status: ConflictStatus;
  /** What is said about the answer so far: "Replaced with X", "Kept as a resource", or what is still to do. */
  readonly statusText: string;
  /** A hero's own card with no qualifying Team-Up cannot be swapped: no Replace, one full-width acknowledgment. */
  readonly canReplace: boolean;
  readonly replaceLabel: string;
  readonly keepLabel: string;
}

/** One legal replacement in the picker. */
export interface ReplacementModel {
  readonly cardId: string;
  /** The name, with a leading tick on the chosen one (selection reads by a heavy border and a tick, never colour alone). */
  readonly name: string;
  readonly selected: boolean;
  /** Type, Team-Up and Recommended, one line. */
  readonly meta: string;
  /** "Cost 2". */
  readonly cost: string;
  /** The aspect's word in capitals. */
  readonly badge: string;
  readonly src: string | null;
  readonly retry?: string;
  /** "Start Replace" on a pad, beside the chosen row: a key hint that the forward button is Start. */
  readonly start: { readonly label: string; readonly glyph: ControlGlyph | undefined } | null;
}

export interface SheetButtonModel {
  readonly label: string;
  readonly glyph: HintGlyph | null;
}

export interface NameConflictSheetModel {
  readonly mode: "list" | "picker";
  readonly title: string;
  readonly subtitle: string;
  readonly rows: readonly ConflictRowModel[];
  readonly candidates: readonly ReplacementModel[];
  /** Words in place of the candidates when none is legal, or null. */
  readonly noLegal: string | null;
  readonly back: SheetButtonModel;
  readonly forward: SheetButtonModel & {
    readonly enabled: boolean;
    /** Why it is dimmed (a tooltip). */
    readonly reason: string;
  };
}

declare global {
  interface FeatureEvents {
    [NAME_CONFLICT_EVENT]: NameConflictEvent;
  }
}
