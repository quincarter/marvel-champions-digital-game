/** The line under a whole scheme card in a group: what it gains each round, which the card alone says in small print. */

import { rectsOverlap, type Rect } from "./layout.js";

const GAP = 6;

/** Its place under `card`, or null where `area` ends too soon or one of `others` lies there. */
export function schemeNoteUnder(card: Rect, area: Rect, others: readonly Rect[], height: number): Rect | null {
  const at: Rect = { x: card.x, y: card.y + card.height + GAP, width: card.width, height };
  if (at.y + height > area.y + area.height) return null;
  return others.some((other) => rectsOverlap(at, other)) ? null : at;
}
