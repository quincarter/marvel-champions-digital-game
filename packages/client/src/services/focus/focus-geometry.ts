/** The boxes the focus service measures with: a stop's box, the ring's inset, and the top row's button above a stop. */
import type { Box } from "./focus-ring.js";

export const insetBox = (box: Box, by: number): Box =>
  by === 0 ? box : { x: box.x + by, y: box.y + by, width: box.width - by * 2, height: box.height - by * 2 };

export const overlaps = (a: Box, b: Box): boolean =>
  a.y < b.y + b.height && a.y + a.height > b.y && a.x < b.x + b.width && a.x + a.width > b.x;

export const elementBox = (element: HTMLElement): Box => {
  const r = element.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

/** The top row's button (an id starting `chrome:`) nearest across `focus` and wholly above it, or null. */
export function chromeAboveOf(
  focus: string | null,
  ids: readonly string[],
  rects: ReadonlyMap<string, Box>,
): string | null {
  const from = focus === null ? undefined : rects.get(focus);
  if (!from || focus === null || focus.startsWith("chrome:")) return null;
  const centre = from.x + from.width / 2;
  let best: { id: string; distance: number } | null = null;
  for (const id of ids) {
    if (!id.startsWith("chrome:")) continue;
    const box = rects.get(id);
    if (!box || box.y + box.height > from.y) continue;
    const distance = Math.abs(box.x + box.width / 2 - centre);
    if (!best || distance < best.distance) best = { id, distance };
  }
  return best?.id ?? null;
}
