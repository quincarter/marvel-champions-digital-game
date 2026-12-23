/**
 * The typed resources still owed, written into a line of prose with room left after each for its icon (issue #1655:
 * "1 physical" followed by the fist). A Phaser `Text` has one font family and the icon font draws ordinary letters as
 * pictures, so the glyph cannot be part of the string: the string holds a run of non-breaking spaces, and the scene
 * draws the glyph over it wherever the wrap put it. The run keeps count, word and icon on one line.
 */
import type { ResourceIconType } from "@mc/content";

const NBSP = "\u00a0";

/** The room an icon takes: the gap before it, then about one em of spaces. */
export const ICON_ROOM = NBSP.repeat(6);

/** One typed requirement the picks do not cover yet. */
export interface OwedResource {
  readonly type: ResourceIconType;
  readonly count: number;
}

/** "1 physical ‹room›, 1 mental ‹room›". `words` is the count and type in the game's language. */
export function owedProse(owed: readonly OwedResource[], words: (entry: OwedResource) => string): string {
  return owed.map((entry) => `${words(entry).replaceAll(" ", NBSP)}${ICON_ROOM}`).join(", ");
}

/** Where one icon's room landed in the wrapped lines. `entry` indexes the owed list. */
export interface IconSpot {
  readonly entry: number;
  readonly line: number;
  /** The room's first character in its line. */
  readonly start: number;
}

/** The icon rooms in the wrapped lines, in reading order. A room cut away by a clamp has no spot. */
export function iconSpots(lines: readonly string[]): readonly IconSpot[] {
  const spots: IconSpot[] = [];
  lines.forEach((text, line) => {
    for (let start = text.indexOf(ICON_ROOM); start >= 0; start = text.indexOf(ICON_ROOM, start + ICON_ROOM.length)) {
      spots.push({ entry: spots.length, line, start });
    }
  });
  return spots;
}
