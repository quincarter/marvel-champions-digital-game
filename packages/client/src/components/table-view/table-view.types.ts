import type { ControlGlyph, McSegmentOption } from "@mc/ui";
import type { CardLanguage } from "../../art/card-language.js";
import type { LayoutChoice } from "../../view/table-view-model.js";
import type { TableViewFit } from "../../view/table-view-fit.js";

/** Everything the Table view panel says to its scene (bubbles and composed), listed in `GUARDED_EVENTS`. */
export const TABLE_VIEW_EVENT = "mc-table-view";

export type TableViewEventDetail =
  | { readonly type: "layout"; readonly id: string }
  | { readonly type: "minions"; readonly value: string }
  | { readonly type: "stacks"; readonly value: string }
  | { readonly type: "forms"; readonly value: string }
  | { readonly type: "labels"; readonly value: string }
  | { readonly type: "all-settings" }
  /** Done, or back to the menu it was opened from. */
  | { readonly type: "done" };

/** A setting of the table with a few values, as a row of cells. */
export interface TableViewChoice {
  readonly title: string;
  readonly detail: string;
  readonly cells: readonly McSegmentOption[];
}

export interface TableViewPageModel {
  readonly fit: TableViewFit;
  readonly title: string;
  /** The Layout group's heading. A layout's own options get groups of their own under it. */
  readonly layoutTitle: string;
  readonly choices: readonly LayoutChoice[];
  /** The app's language, for the layout's own options. */
  readonly language: CardLanguage;
  /** Said under the tiles: a pick is loading, it or the saved layout could not be had, or this game keeps the table it has. */
  readonly note: string | null;
  /** The Minions choice, on a layout that lays them as the player picks; null elsewhere. */
  readonly minions: TableViewChoice | null;
  /** What the front card of a closed stack shows, on the same layouts; null elsewhere. */
  readonly stacks: TableViewChoice | null;
  /** The Forms choice, on a layout that asks "Which form?" in a yellow box; null elsewhere. */
  readonly forms: TableViewChoice | null;
  /** Where the villain's labels stand, on a layout that moves them; null elsewhere. */
  readonly labels: TableViewChoice | null;
  readonly doneLabel: string;
  /** The B / Esc glyph hung on Done while a keyboard or pad is in use. */
  readonly doneGlyph: ControlGlyph | null;
  readonly allSettingsLabel: string;
  /** The line under the table, on a side panel's screen: the game is still there and changes at once. */
  readonly live: string;
}

declare global {
  interface HTMLElementEventMap {
    "mc-table-view": CustomEvent<TableViewEventDetail>;
  }
  interface FeatureEvents {
    [TABLE_VIEW_EVENT]: TableViewEventDetail;
  }
}
