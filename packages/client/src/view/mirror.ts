import type { Rect } from "./layout.js";
import { rectHull } from "./rect-hull.js";

/**
 * A block of rects at the place opposite its own within `span`, moved as one: what lies inside it keeps its order, so it
 * still reads from left to right.
 */
export function mirrored<Each extends Rect>(block: readonly Each[], span: Pick<Rect, "x" | "width">): Each[] {
  if (block.length === 0) return [];
  const hull = rectHull(block);
  const dx = span.x * 2 + span.width - hull.x * 2 - hull.width;
  return block.map((rect) => ({ ...rect, x: rect.x + dx }));
}
