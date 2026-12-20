import type { OnlineEventDetail } from "../shared/online-events.types.js";

/** One pick chip. `key` is its focus stop; a press says `action`. */
export interface OnlineQuickChip {
  readonly key: string;
  readonly label: string;
  readonly selected: boolean;
  readonly action: OnlineEventDetail;
}

/** A labelled group where one chip is picked ("Any", "Standard", ...). */
export interface OnlineQuickGroup {
  readonly id: "scenario" | "difficulty" | "kind";
  readonly label: string;
  readonly chips: readonly OnlineQuickChip[];
}

/** The panel's open form. */
export interface OnlineQuickForm {
  /** The scenario search: its text and placeholder (focus stop `quick-search`); typing says `{ type: "quick-query", text }`. */
  readonly query: string;
  readonly placeholder: string;
  /** Scenario, difficulty and mode, in that order. */
  readonly groups: readonly OnlineQuickGroup[];
  /** The picks in words, so what was chosen is said ("Any scenario · Expert · Standard"). */
  readonly summary: string;
  /** "Find a seat" (stop `quick-go`). */
  readonly go: { readonly label: string; readonly action: OnlineEventDetail };
}

/** What Play online's Quick match block shows. */
export interface OnlineQuickModel {
  /** The one line under the heading: what Quick match does. */
  readonly detail: string;
  /** The "Quick match" button (stop `quick`): opens and closes the form. */
  readonly toggle: { readonly label: string; readonly open: boolean; readonly action: OnlineEventDetail };
  /** The form while it is open and nothing is being looked for; null otherwise. */
  readonly form: OnlineQuickForm | null;
  /** A seat is being looked for: "Looking for a seat…" and Cancel (stop `quick-cancel`). */
  readonly looking: { readonly label: string; readonly cancel: string; readonly action: OnlineEventDetail } | null;
  /** A room is opening for another reason: the button does nothing. */
  readonly disabled: boolean;
}
