/**
 * The plates at the foot of a whole card, just over its health: that it guards, and that it is tough. Both decide what
 * the next attack may do, so they are said in words there and not as a mark in a corner.
 */

import type { CharacterPanel } from "./board-model.js";
import type { Rect } from "./layout.js";
import { PLATE_HEIGHT, plateWidth } from "./picture-tile.js";
import { activeKeywords, isGuard, keywordWord } from "./tile-plates.js";

/** The keyword as a plate says it, or null while the character has none or it is off. */
export function guardWord(panel: CharacterPanel): string | null {
  const guard = activeKeywords(panel).find(isGuard);
  return guard === undefined ? null : keywordWord(guard);
}

/** The keywords that still need words of their own once Guard has its plate. */
export const withoutGuard = (keywords: readonly string[]): readonly string[] =>
  keywords.filter((word) => !isGuard(word));

/** Whether a whole card `rect` tall has the health bar that its Guard and Tough plates stand over. */
export const platesFit = (panel: Pick<CharacterPanel, "hp" | "stats">, rect: Pick<Rect, "height">): boolean =>
  panel.hp !== null && panel.stats.length > 0 && rect.height > 60;

/** Whether marks stand in the top right corner of a whole card: a Tough with its plate is not one of them. */
export const cornerMarked = (
  panel: Pick<CharacterPanel, "hp" | "stats" | "statuses" | "retaliate">,
  rect: Pick<Rect, "height">,
): boolean =>
  (panel.retaliate ?? 0) > 0 || panel.statuses.some(({ status }) => status !== "tough" || !platesFit(panel, rect));

const GAP = 4;
/** Clear of the health bar, whose edge reaches a little over it. */
const LIFT = 4;
/** A plate's height as a share of the card's width, between a tile's own plate and the largest worth reading. */
const SHARE = 0.105;
const TALLEST = 26;

/**
 * A place for each of `words`, over `foot` in the middle of `span`: side by side, or one over another where they are too
 * wide for that. Nothing lies on `obstacles` (stat badges down the left side): the plates move to the right of them.
 */
export function footPlateRects(
  words: readonly string[],
  span: Pick<Rect, "x" | "width">,
  foot: number,
  obstacles: readonly Rect[] = [],
): readonly Rect[] {
  if (words.length === 0) return [];
  const height = Math.round(Math.min(TALLEST, Math.max(PLATE_HEIGHT, span.width * SHARE)));
  const top = foot - LIFT - height;
  const beside = obstacles.filter((one) => one.y < foot && one.y + one.height > top);
  const left = Math.max(span.x + GAP, ...beside.map((one) => one.x + one.width + GAP));
  const room = Math.max(0, span.x + span.width - GAP - left);
  const widths = words.map((word) => Math.min(room, Math.ceil((plateWidth(word) * height) / PLATE_HEIGHT)));
  const across = widths.reduce((sum, width) => sum + width, GAP * (words.length - 1));
  if (across > room)
    return widths.map((width, index) => ({
      x: left + (room - width) / 2,
      y: top - index * (height + 2),
      width,
      height,
    }));
  let x = left + (room - across) / 2;
  return widths.map((width) => {
    const at = { x, y: top, width, height };
    x += width + GAP;
    return at;
  });
}
