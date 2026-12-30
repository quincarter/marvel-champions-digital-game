/** Where each pile of a table of picture tiles stands in the place its layout gave them. Pure. */

import type { Rect } from "./layout.js";
import { stackedPileSlots } from "./loose-piles.js";

/** The gap between two side by side, and the narrowest each may be. */
const ABREAST = { gap: 4, each: 44 } as const;

/** A small table's piles: side by side (or in twos) in a place high and wide enough for it, else as `stackedPileSlots`. */
export function smallPileSlots(rect: Rect, count: number): readonly Rect[] {
  const { gap, each } = ABREAST;
  for (const columns of [count, 2]) {
    const rows = Math.ceil(count / columns);
    const width = (rect.width - gap * (columns - 1)) / columns;
    const height = (rect.height - gap * (rows - 1)) / rows;
    if (count >= 2 && width >= each && height >= each)
      return Array.from({ length: count }, (_unused, at) => ({
        x: rect.x + (at % columns) * (width + gap),
        y: rect.y + Math.floor(at / columns) * (height + gap),
        width,
        height,
      }));
  }
  return stackedPileSlots(rect, count);
}
