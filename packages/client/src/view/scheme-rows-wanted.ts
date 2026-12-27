/** Which rows of a scrolling scheme list a pick or the focus asks to see: the scheme's own, or a captive's under it. */

import type { InstanceId } from "@mc/engine";
import type { RowRange, VariableListScroll } from "./variable-list-scroll.js";

export interface WantedRow {
  readonly at: number;
  /** Asked for only by what the scheme holds, whose lines are at the foot of the row. */
  readonly held: boolean;
}

export function rowsWanted(
  ids: readonly InstanceId[],
  wanted: readonly InstanceId[],
  held: (scheme: InstanceId) => readonly InstanceId[],
): readonly WantedRow[] {
  return ids.flatMap((id, at): readonly WantedRow[] => {
    if (wanted.includes(id)) return [{ at, held: false }];
    return held(id).some((each) => wanted.includes(each)) ? [{ at, held: true }] : [];
  });
}

/** The part of a row to bring into view: all of it, or for what it holds the foot of a row taller than the view. */
export const rowPart = (row: WantedRow, height: number, view: number): RowRange | undefined =>
  row.held && height > view ? { y: height - view, height: view } : undefined;

export function showRow(
  scroll: VariableListScroll,
  row: WantedRow,
  index: number,
  heights: readonly number[],
  view: number,
): void {
  scroll.scrollIntoView(index, heights, view, rowPart(row, heights[index] ?? 0, view));
}
