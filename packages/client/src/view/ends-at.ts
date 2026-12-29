import type { Rect } from "./layout.js";

/** `rects` moved as one so that the last of them ends at `right`: a block at the other end, read as before. */
export function endingAt<Each extends Rect>(rects: readonly Each[], right: number): Each[] {
  const dx = right - Math.max(...rects.map((rect) => rect.x + rect.width));
  return rects.map((rect) => ({ ...rect, x: rect.x + dx }));
}
