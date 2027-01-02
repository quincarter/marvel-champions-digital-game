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

/** The tallest a row is, unless it asks for more (`RowAsk`): a name, a detail line and a line of status pips or chips. */
export const TEAM_ROW_MAX = 76;
/** What a row asks for on top, so the yellow Team-Up blurb gets a line of its own above the chips. */
export const TEAM_ROW_BLURB = 8;
/** And this much more when status pips or notes already take the line under the detail line. */
export const TEAM_ROW_NOTES = 20;
/** The tallest any row gets. */
export const TEAM_ROW_TALLEST = TEAM_ROW_MAX + TEAM_ROW_BLURB + TEAM_ROW_NOTES;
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

/** The line of chips (View, Act) at a two-line row's foot: this far up from the row's bottom edge. */
export const SEAT_CHIPS_RISE = 28;
/** The least any row shrinks to, so another can hold its blurb: its chips stay below its detail line (22, 11 tall). */
export const TEAM_ROW_LENDS = 22 + 11 + SEAT_CHIPS_RISE;

/** What a seat's row asks of the panel beyond an even share. */
export interface RowAsk {
  /** Height wanted on top of `TEAM_ROW_MAX`. */
  readonly grows: number;
  /** The height it may shrink to for a row that grows (`TEAM_ROW_LENDS`, or more for what it shows). */
  readonly least: number;
}

/**
 * Each row's height when `share` is an even split: up to `TEAM_ROW_MAX`. A row that asks to grow gets all it asks for,
 * from the panel's spare room or from the other rows, or nothing; the smallest asks are met first.
 */
function rowHeights(share: number, count: number, asks: readonly RowAsk[]): readonly number[] {
  const total = share * count;
  const heights = Array.from({ length: count }, (_row, index) =>
    Math.min(share, TEAM_ROW_MAX, asks[index]?.least ?? TEAM_ROW_MAX),
  );
  const used = (): number => heights.reduce((sum, height) => sum + height, 0);
  const grown = new Set<number>();
  const wanting = asks.map(({ grows }, index) => ({ grows, index })).filter(({ grows }) => grows > 0);
  for (const { grows, index } of wanting.sort((a, b) => a.grows - b.grows)) {
    if (used() - heights[index]! + TEAM_ROW_MAX + grows > total) continue;
    heights[index] = TEAM_ROW_MAX + grows;
    grown.add(index);
  }
  if (grown.size === 0) return heights.map(() => Math.min(TEAM_ROW_MAX, share));
  // What is left goes back to the rows that lent, evenly.
  const lent = heights.flatMap((height, index) =>
    !grown.has(index) && height < Math.min(share, TEAM_ROW_MAX) ? [index] : [],
  );
  const back = (total - used()) / Math.max(1, lent.length);
  for (const index of lent) heights[index] = Math.min(TEAM_ROW_MAX, heights[index]! + back);
  return heights;
}

export function teamLayout(
  rect: Rect,
  count: number,
  chipSeats: readonly boolean[] = [],
  asks: readonly RowAsk[] = [],
): TeamLayout {
  const withChips = chipSeats.filter(Boolean).length;
  if (withChips === 0 || count <= 0)
    return { ...baseLayout(rect, count, asks), chips: Array.from({ length: Math.max(count, 0) }, () => null) };
  // Each seat with cards to show gives up a strip under its row; the rows share what is left.
  const strip = TEAM_CHIP_HEIGHT + CHIP_GAP;
  const base = baseLayout({ ...rect, height: rect.height - strip * withChips }, count, asks);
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

function baseLayout(rect: Rect, count: number, asks: readonly RowAsk[]): Omit<TeamLayout, "chips"> {
  if (count <= 0) return { header: true, rows: [], rowStyle: "two-line" };
  const width = rect.width - SIDE * 2;
  const heights = (share: number): readonly number[] => rowHeights(share, count, asks);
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

/** The height of the Team-Up blurb in a row, always one line: as tall as the status pips and notes it sits among. */
export const SEAT_BLURB_HEIGHT = 16;

/** Where a seat's yellow Team-Up blurb goes, and whether the shortcut glyph before the chips makes way for it. */
export interface SeatBlurb {
  readonly width: number;
  readonly hidesGlyph: boolean;
}

/**
 * The blurb's width from (`left`, `top`) in `row`: the whole line when it ends above the chips, else what is left
 * beside them and their glyph. `least` is the width of its shortest wording. With less than that, the glyph goes, since
 * the blurb says what the hero must do and the key still works. Null when there is no room for it even so, or it would
 * run out of the row: the pair's dashed ring beside the row says it on hover (`ringLabel`), and so does its panel.
 */
export function seatBlurb(
  row: Rect,
  left: number,
  top: number,
  least: number,
  reserve: { readonly all: number; readonly chips: number },
): SeatBlurb | null {
  const foot = row.y + row.height;
  const line = row.x + row.width - 6 - left;
  if (top + SEAT_BLURB_HEIGHT > foot) return null;
  const alone = reserve.all === 0 || top + SEAT_BLURB_HEIGHT <= foot - SEAT_CHIPS_RISE;
  if (line - (alone ? 0 : reserve.all) >= least) return { width: line - (alone ? 0 : reserve.all), hidesGlyph: false };
  if (!alone && line - reserve.chips >= least) return { width: line - reserve.chips, hidesGlyph: true };
  return null;
}

/** Where the name and detail lines sit inside a row of this height (the roomy rows keep their original offsets). */
export function seatLineOffsets(rowHeight: number): { readonly name: number; readonly detail: number } {
  return rowHeight >= 40 ? { name: 5, detail: 22 } : { name: 3, detail: 17 };
}
