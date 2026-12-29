/**
 * Some blocks of a table changing ends: each takes the place opposite its own within the room they fill together, at its
 * size and height. What lies inside a block keeps its order, so it still reads from left to right.
 */

import { rectHull } from "../view/rect-hull.js";
import type { Rect } from "../view/layout.js";

export function mirrorBlocks<Zones extends { readonly [name: string]: Rect | null | undefined }>(
  zones: Zones,
  names: readonly (keyof Zones)[],
): Zones {
  const shown = names.flatMap((name) => zones[name] ?? []);
  if (shown.length === 0) return zones;
  const span = rectHull(shown);
  const mirrored = { ...zones };
  for (const name of names) {
    const rect: Rect | null | undefined = zones[name];
    if (rect) Object.assign(mirrored, { [name]: { ...rect, x: span.x * 2 + span.width - rect.x - rect.width } });
  }
  return mirrored;
}
