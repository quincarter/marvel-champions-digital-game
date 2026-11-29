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

/** The layout for a list `width` px wide (the stand-in width until the list has measured itself). */
export type MeasuredLayoutFor = (width: number) => MeasuredLayout;
