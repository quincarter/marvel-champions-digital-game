import type { McSegmentOption } from "@mc/ui";
import type { TextRange } from "../../../view/settings-search-line.js";

/**
 * What a search-results list draws, whichever screen asked. Every row carries the `action` its owner wants back: the list
 * knows no screen's event vocabulary, and the screen that composes it (Pause, Settings) reads the presses of its own rows.
 */

/** A row that opens something: a search result (a flat line with what matched marked) or a panel / compact row. */
export interface SearchLinkRow {
  readonly stop: string;
  readonly title: string;
  readonly detail: string;
  /** Where a search result was found ("Pause", "Settings"). */
  readonly place?: string;
  readonly variant: "panel" | "compact" | "result";
  /** Dimmed, and a press does nothing (a row with no target yet). */
  readonly disabled?: boolean;
  readonly titleRanges?: readonly TextRange[];
  readonly detailRanges?: readonly TextRange[];
  readonly action: unknown;
}

/** A row with a switch on its right: ON / OFF, or a door ("Open"). */
export interface SearchSwitchRow {
  readonly stop: string;
  readonly title: string;
  readonly detail: string;
  /** The switch's word. */
  readonly state: string;
  readonly on: boolean;
  readonly unavailable: boolean;
  readonly action: unknown;
}

/** A choice: a title, an optional line of detail, and one cell per option. */
export interface SearchChoiceRow {
  /** Stable and not translated (the setting's id): the row's identity across a changing list. */
  readonly id: string;
  readonly title: string;
  readonly detail: string;
  readonly look: "cell" | "tile";
  readonly options: readonly McSegmentOption[];
}

export type SearchResultRow =
  | { readonly kind: "switch"; readonly row: SearchSwitchRow }
  | { readonly kind: "choice"; readonly row: SearchChoiceRow }
  | { readonly kind: "link"; readonly row: SearchLinkRow };

export interface SearchResultsInput {
  /** What stands in place of the groups: "Searching..." or "Nothing ... matches that". */
  readonly note: string;
  readonly groups: readonly {
    /** Stable and not translated (`settings`, `rules`): the group's identity across a changing list. */
    readonly id: string;
    readonly title: string;
    readonly rows: readonly SearchResultRow[];
  }[];
}

export interface McSearchResultsProps {
  readonly input: SearchResultsInput | null;
}
