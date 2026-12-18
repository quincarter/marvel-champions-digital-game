/**
 * The height budget of a wide character panel's text column (#1135).
 *
 * The column stacks notes, the ready-ability line and the attachment chips above the stat badges. When they ask for
 * more than the column has, the chips used to spill onto the foot of the card picture and cover its text. The rule
 * here is that the required rows (hand size, the base ability line, the attachment chips) are never traded away,
 * and the optional ones are kept in priority order only while everything still fits: the first that does not fit,
 * and every one after it, is left off. Words are dropped before anything overlaps the card.
 */

export interface OptionalRow {
  readonly key: string;
  /** What the row costs in the column, gap included. */
  readonly height: number;
}

/**
 * Which optional rows to keep. `room` is the height the column can give, `required` the rows that always draw, and
 * `optional` the rest in priority order (the last is the first to go). Stops at the first row that does not fit, so
 * a lower-priority row never takes the room a higher one was refused.
 */
export function keptOptionalRows(
  room: number,
  required: number,
  optional: readonly OptionalRow[],
): ReadonlySet<string> {
  const kept = new Set<string>();
  let used = required;
  for (const row of optional) {
    if (used + row.height > room) break;
    used += row.height;
    kept.add(row.key);
  }
  return kept;
}

/**
 * The most `fits(n)` accepts, searched in `0..limit`. `fits` must be monotonic: once a height is refused, every taller
 * one is too.
 */
export function largestFit(limit: number, fits: (height: number) => boolean): number {
  let low = 0;
  let high = Math.max(0, Math.floor(limit));
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}

/** The status tag row's sizes (`drawStatusTags`): a full row on a roomy panel, a small one where the column is short. */
export const TAG_ROW = {
  full: { height: 18, gap: 5, pad: 6, rowGap: 4, after: 5 },
  compact: { height: 16, gap: 5, pad: 5, rowGap: 4, after: 4 },
} as const;

/**
 * The height the status tags take, tags `captionWidths` wide (their words alone) wrapping within `maxWidth` the way
 * `drawStatusTags` places them, the gap under the last row included. No tags take no height.
 */
export function tagRowsHeight(captionWidths: readonly number[], maxWidth: number, compact: boolean): number {
  if (captionWidths.length === 0) return 0;
  const size = compact ? TAG_ROW.compact : TAG_ROW.full;
  let cursor = 0;
  let rows = 1;
  for (const caption of captionWidths) {
    const width = Math.ceil(caption) + size.pad * 2;
    if (cursor > 0 && cursor + width > maxWidth) {
      cursor = 0;
      rows += 1;
    }
    cursor += width + size.gap;
  }
  return rows * size.height + (rows - 1) * size.rowGap + size.after;
}
