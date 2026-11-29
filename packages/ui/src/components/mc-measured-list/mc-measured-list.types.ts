import type { TemplateResult } from "lit";

/** What `mc-measured-list` lays out for a given width: how the list's items sit in rows. */
export interface MeasuredLayout {
  /** Items per row. */
  readonly columns: number;
  /** One row's height in px, the gap under it included. */
  readonly rowHeight: number;
  /** The gap between items of a row, px (0). */
  readonly columnGap?: number;
  /** The empty space under each row, px, inside `rowHeight` (0). */
  readonly rowGap?: number;
  /** CSS custom properties set on the list for its items to read (`--cell-width`: `"120px"`). */
  readonly vars?: Readonly<Record<string, string>>;
}

/** One item: what it is (a card id) and what it looks like. */
export interface MeasuredItem {
  /** The item's identity: unique among the items, the same card keeps the same key wherever it sits. */
  readonly key: unknown;
  readonly template: TemplateResult;
}

/** The item at an index, asked for only while it is near the viewport. */
export type MeasuredItemAt = (index: number) => MeasuredItem;

/** The layout for a list `width` px wide (the stand-in width until the list has measured itself). */
export type MeasuredLayoutFor = (width: number) => MeasuredLayout;
