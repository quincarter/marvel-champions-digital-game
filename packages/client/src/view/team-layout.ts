/**
 * The "other heroes" panel's rows (`scenes/board/zones.ts#drawTeam`), as pure geometry.
 *
 * Every other seat is a row: name, then form / HP / hand on a second line. On the 1440x900 table the panel is tall
 * enough for a caption and a roomy row each, but at 560px tall the band is ~115px, and three other heroes were each
 * given ~26px: the second line was drawn past the row's own bottom edge, over the next row. So the caption gives up
 * its 24px first, and a row never shrinks below what its two lines need (`TEAM_ROW_MIN`); a panel that still cannot
 * hold that many rows (a short phone with three others) falls back to one line per row, name and HP side by side.
 */

import type { Rect } from "./layout.js";

/** The widest a row ever grows: a name, a detail line, status pips and a Team-Up blurb. */
export const TEAM_ROW_MAX = 76;
/** What a row grows by, where the panel has the room, so the yellow Team-Up blurb gets a line above the chips. */
export const TEAM_ROW_BLURB = 10;
/** And by this much more when status pips or notes already take the line under the detail line. */
export const TEAM_ROW_NOTES = 20;
/** The shortest row that holds a name line and a detail line, each on its own, with their padding. */
export const TEAM_ROW_MIN = 32;
/** A one-line row: the name and the HP on a single line. */
export const TEAM_ROW_LINE = 22;

const HEADER = 24;
const SIDE = 8;
const GAP = 4;
const TIGHT_PAD = 6;
const TIGHT_GAP = 3;

export interface TeamLayout {
  /** Whether the "other heroes" caption is drawn above the rows. */
  readonly header: boolean;
  readonly rows: readonly Rect[];
  /** `lines`: name and detail on separate lines (two when the row is `TEAM_ROW_MIN` or more); `line`: one line. */
  readonly rowStyle: "two-line" | "one-line";
  /** Per row: the strip under it for that seat's usable cards (`view/other-seat-abilities.ts`), or null. */
  readonly chips: readonly (Rect | null)[];
}

/** A row's strip of tappable card chips, and the gap above it. */
export const TEAM_CHIP_HEIGHT = 24;
const CHIP_GAP = 2;

/** The least a row lends down to, for another to hold its blurb: its chips stay below its own detail line. */
const TEAM_ROW_LENDS = 64;

/**
 * Each row's height when `share` is an even split: up to `TEAM_ROW_MAX`, and the rows in `tallest` that ask for more get
 * it from the panel's spare room or from the other rows, or not at all.
 */
function rowHeights(share: number, count: number, tallest: readonly number[]): readonly number[] {
  const even = Array.from({ length: count }, () => Math.min(TEAM_ROW_MAX, share));
  const asking = even.map((_height, index) => (tallest[index] ?? 0) > TEAM_ROW_MAX);
  const asked = tallest.reduce((sum, height, index) => (asking[index] ? sum + height : sum), 0);
  const lenders = asking.filter((asks) => !asks).length;
  const left = share * count - asked;
  if (left < lenders * TEAM_ROW_LENDS) return even;
  return asking.map((asks, index) => (asks ? tallest[index]! : Math.min(TEAM_ROW_MAX, left / lenders)));
}

/** `tallest`: the height each row asks for (`TEAM_ROW_MAX` when absent); see `rowHeights`. */
export function teamLayout(
  rect: Rect,
  count: number,
  chipSeats: readonly boolean[] = [],
  tallest: readonly number[] = [],
): TeamLayout {
  const withChips = chipSeats.filter(Boolean).length;
  if (withChips === 0 || count <= 0)
    return { ...baseLayout(rect, count, tallest), chips: Array.from({ length: Math.max(count, 0) }, () => null) };
  // Each seat with cards to show gives up a strip under its row; the rows share what is left.
  const strip = TEAM_CHIP_HEIGHT + CHIP_GAP;
  const base = baseLayout({ ...rect, height: rect.height - strip * withChips }, count, tallest);
  let before = 0;
  const rows: Rect[] = [];
  const chips: (Rect | null)[] = [];
  base.rows.forEach((row, index) => {
    const moved = { ...row, y: row.y + before * strip };
    rows.push(moved);
    if (chipSeats[index]) {
      chips.push({ x: moved.x, y: moved.y + moved.height + CHIP_GAP, width: moved.width, height: TEAM_CHIP_HEIGHT });
      before += 1;
    } else chips.push(null);
  });
  return { ...base, rows, chips };
}

function baseLayout(rect: Rect, count: number, tallest: readonly number[]): Omit<TeamLayout, "chips"> {
  if (count <= 0) return { header: true, rows: [], rowStyle: "two-line" };
  const width = rect.width - SIDE * 2;
  const heights = (share: number): readonly number[] => rowHeights(share, count, tallest);
  const roomy = (rect.height - 28) / count - GAP;
  if (roomy >= 40) return stacked(rect, width, heights(roomy), rect.y + HEADER, GAP, true);
  const tight = (rect.height - TIGHT_PAD * 2 - TIGHT_GAP * (count - 1)) / count;
  const top = rect.y + TIGHT_PAD;
  if (tight >= TEAM_ROW_MIN) return stacked(rect, width, heights(tight), top, TIGHT_GAP, false);
  return { ...stacked(rect, width, heights(Math.max(14, tight)), top, TIGHT_GAP, false), rowStyle: "one-line" };
}

function stacked(
  rect: Rect,
  width: number,
  heights: readonly number[],
  top: number,
  gap: number,
  header: boolean,
): Omit<TeamLayout, "chips"> {
  let y = top;
  const rows = heights.map((height) => {
    const row: Rect = { x: rect.x + SIDE, y, width, height };
    y += height + gap;
    return row;
  });
  return { header, rowStyle: "two-line" as const, rows };
}

/** The line of chips (View, Act) at a two-line row's foot: this far up from the row's bottom edge. */
export const SEAT_CHIPS_RISE = 28;
/** The height of the Team-Up blurb on one line. */
const BLURB_LINE = 20;
/** The narrowest blurb that can be read: "TEAM-UP:" over "HERO FORM". */
const BLURB_MIN = 72;

/** Where a seat's yellow Team-Up blurb goes, and whether the shortcut glyph before the chips makes way for it. */
export interface SeatBlurb {
  readonly width: number;
  readonly hidesGlyph: boolean;
}

/**
 * The blurb's width from (`left`, `top`) in `row`: the whole line when it ends above the chips, else what is left
 * beside them and their glyph. Too narrow there, the glyph goes, since the blurb says what the hero must do and the
 * key still works. Null when it could not be read even so; the pair's dashed ring beside the row still tells.
 */
export function seatBlurb(
  row: Rect,
  left: number,
  top: number,
  reserve: { readonly all: number; readonly chips: number },
): SeatBlurb | null {
  const line = row.x + row.width - 6 - left;
  if (reserve.all === 0 || top + BLURB_LINE <= row.y + row.height - SEAT_CHIPS_RISE)
    return { width: line, hidesGlyph: false };
  if (line - reserve.all >= BLURB_MIN) return { width: line - reserve.all, hidesGlyph: false };
  if (line - reserve.chips >= BLURB_MIN) return { width: line - reserve.chips, hidesGlyph: true };
  return null;
}

/** Where the name and detail lines sit inside a row of this height (the roomy rows keep their original offsets). */
export function seatLineOffsets(rowHeight: number): { readonly name: number; readonly detail: number } {
  return rowHeight >= 40 ? { name: 5, detail: 22 } : { name: 3, detail: 17 };
}
