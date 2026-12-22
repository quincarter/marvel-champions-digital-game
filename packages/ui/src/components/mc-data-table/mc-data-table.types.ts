import type { McStampTone } from "../layout/mc-stamp/mc-stamp.types.js";

/**
 * Where a column goes once the table is too narrow for columns: the row's `title`, on the `line` under it, at the row's
 * `end`, under everything (`foot`, for buttons), or nowhere (`hide`).
 */
export type DataColumnNarrow = "title" | "line" | "end" | "foot" | "hide";

export interface DataColumn {
  readonly key: string;
  /** The heading, already translated. */
  readonly label: string;
  readonly narrow: DataColumnNarrow;
}

/** A button in a cell. */
export interface DataAction {
  readonly key: string;
  readonly label: string;
  /** What a screen reader says: the label and what it is done to. */
  readonly name: string;
}

/** What `mc-row-action` carries: the row's key and the button's. */
export interface DataActionDetail {
  readonly row: string;
  readonly action: string;
}

/** One cell, every word already translated. */
export interface DataCell {
  readonly text: string;
  /** Buttons, in place of the text. */
  readonly actions?: readonly DataAction[];
  /** A quieter second line. */
  readonly detail?: string;
  /** An `mc-stamp` under the words, for something about them that should stand out. */
  readonly badge?: { readonly label: string; readonly tone: McStampTone };
  /** Makes the text a link; on the title cell of a narrow table the whole row is its target. */
  readonly href?: string;
  /** Draws the text as an `mc-stamp` in this tone. */
  readonly stamp?: McStampTone;
  /** In the mono face: a room code, an address. */
  readonly mono?: boolean;
  /** In red and bold, for a value that needs a look; the words must say so too. */
  readonly alert?: boolean;
}

export interface DataRow {
  /** Stable across redraws. */
  readonly key: string;
  /** One cell per column, in the columns' order. */
  readonly cells: readonly DataCell[];
}

declare global {
  interface HTMLElementEventMap {
    "mc-row-action": CustomEvent<DataActionDetail>;
  }
}
