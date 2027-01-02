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
  /** The height every row has before any grows for its Team-Up blurb or lends to one that does. */
  readonly plainHeight: number;
}

/** A row's strip of tappable card chips, and the gap above it. */
export const TEAM_CHIP_HEIGHT = 24;
const CHIP_GAP = 2;

/** Where a row's third line starts, under the name and the detail line: pips, notes, pictures and the Team-Up blurb. */
export const SEAT_THIRD_LINE = 37;
/** The height of the pips and notes there, and of the blurb, which is always one line. */
export const SEAT_BLURB_HEIGHT = 16;

/**
 * Where the line of chips (View, Act), 24 tall, starts at the foot of a two-line row. A row shorter than a plain one has
 * them 2px lower, off its detail line.
 */
export const seatChipsTop = (row: Rect): number => row.y + row.height - (row.height < TEAM_ROW_MAX ? 26 : 28);

/** The least any row shrinks to, so another can hold its blurb: its chips stay below its detail line (22, 11 tall). */
const TEAM_ROW_LENDS = 22 + 11 + 2 + 26;

/** The least a row that pictures a card shrinks to: a shorter picture is under `THUMB_MIN_WIDTH`, and is not drawn. */
const TEAM_ROW_PICTURED = SEAT_THIRD_LINE + 33 + 4;

/** What a seat's row asks of the panel beyond an even share. */
export interface RowAsk {
  /** Height wanted on top of `TEAM_ROW_MAX`. */
  readonly grows: number;
  /** The height that still holds all it shows: it lends no more, and a waiting row that can't grow asks for this. */
  readonly least: number;
}

/** What a seat's row asks for. `waits`: it has a Team-Up blurb to show, and is wide enough for it. */
export function seatRowAsk(seat: {
  readonly waits: boolean;
  readonly pipsOrNotes: boolean;
  readonly pictured: boolean;
}): RowAsk {
  const least = seat.pictured ? TEAM_ROW_PICTURED : TEAM_ROW_LENDS;
  if (!seat.waits) return { grows: 0, least };
  const notes = seat.pipsOrNotes ? TEAM_ROW_NOTES : 0;
  // Without the height it asks for, the blurb can still sit beside the chips, under any pips and notes. Whether those
  // leave it the width is not asked, so no row changes height as View and Act come and go.
  return { grows: TEAM_ROW_BLURB + notes, least: Math.max(least, SEAT_THIRD_LINE + notes + SEAT_BLURB_HEIGHT) };
}

const plainRow = (share: number): number => Math.min(TEAM_ROW_MAX, share);

/**
 * Each row's height when `share` is an even split: a plain row, unless one asks to grow. That row gets all it asks for,
 * from the panel's spare room or from the other rows, smallest ask first; failing that, its `least`, or nothing.
 */
function rowHeights(share: number, count: number, asks: readonly RowAsk[]): readonly number[] {
  const total = share * count;
  const plain = plainRow(share);
  // A row already too short for all it shows has nothing to protect.
  const heights = Array.from({ length: count }, (_row, index) => {
    const least = asks[index]?.least ?? TEAM_ROW_MAX;
    return Math.min(plain, least <= share ? least : TEAM_ROW_LENDS);
  });
  const used = (): number => heights.reduce((sum, height) => sum + height, 0);
  const waiting = asks.flatMap(({ grows, least }, index) => (grows > 0 ? [{ grows, least, index }] : []));
  const wanted = [
    ...waiting.sort((a, b) => a.grows - b.grows).map(({ grows, index }) => ({ index, height: TEAM_ROW_MAX + grows })),
    ...waiting.map(({ least, index }) => ({ index, height: least })),
  ];
  const grown = new Set<number>();
  for (const { index, height } of wanted) {
    if (grown.has(index) || height <= plain || used() - heights[index]! + height > total) continue;
    heights[index] = height;
    grown.add(index);
  }
  if (grown.size === 0) return heights.map(() => plain);
  // What is left goes back to the rows that lent, evenly.
  const lent = heights.flatMap((height, index) => (!grown.has(index) && height < plain ? [index] : []));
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
  if (count <= 0) return { header: true, rows: [], rowStyle: "two-line", plainHeight: TEAM_ROW_MAX };
  const width = rect.width - SIDE * 2;
  const heights = (share: number): readonly number[] => rowHeights(share, count, asks);
  const roomy = (rect.height - 28) / count - GAP;
  if (roomy >= 40)
    return { ...stacked(rect, width, heights(roomy), rect.y + HEADER, GAP, true), plainHeight: plainRow(roomy) };
  const tight = (rect.height - TIGHT_PAD * 2 - TIGHT_GAP * (count - 1)) / count;
  const top = rect.y + TIGHT_PAD;
  if (tight >= TEAM_ROW_MIN)
    return { ...stacked(rect, width, heights(tight), top, TIGHT_GAP, false), plainHeight: plainRow(tight) };
  const line = Math.max(14, tight);
  return { ...stacked(rect, width, heights(line), top, TIGHT_GAP, false), rowStyle: "one-line", plainHeight: line };
}

function stacked(
  rect: Rect,
  width: number,
  heights: readonly number[],
  top: number,
  gap: number,
  header: boolean,
): Omit<TeamLayout, "chips" | "plainHeight"> {
  let y = top;
  const rows = heights.map((height) => {
    const row: Rect = { x: rect.x + SIDE, y, width, height };
    y += height + gap;
    return row;
  });
  return { header, rowStyle: "two-line" as const, rows };
}

/** Whether a line `SEAT_BLURB_HEIGHT` tall from `top` reaches down beside the row's chips. */
export const besideSeatChips = (row: Rect, top: number): boolean => top + SEAT_BLURB_HEIGHT > seatChipsTop(row);

/**
 * The width of a seat's yellow Team-Up blurb from (`left`, `top`) in `row`: the whole line when it ends above the chips,
 * else what `reserve` (the chips and their glyphs) leaves of it. Null when that is under `least`, its shortest wording,
 * or it would run out of the row: the pair's dashed ring beside the row says it on hover (`ringLabel`), and so does its
 * panel.
 */
export function seatBlurbWidth(row: Rect, left: number, top: number, least: number, reserve: number): number | null {
  if (top + SEAT_BLURB_HEIGHT > row.y + row.height) return null;
  const width = row.x + row.width - 6 - left - (besideSeatChips(row, top) ? reserve : 0);
  return width >= least ? width : null;
}

/** Where the name and detail lines sit inside a row of this height (the roomy rows keep their original offsets). */
export function seatLineOffsets(rowHeight: number): { readonly name: number; readonly detail: number } {
  return rowHeight >= 40 ? { name: 5, detail: 22 } : { name: 3, detail: 17 };
}

/** Width a row keeps for the hero's name and HP where they share the chips' line (`seat-chip-fit.ts`). */
const SEAT_LINE_TEXT = 96;

/** Where a seat's Team-Up blurb goes: under the name and HP lines, and under any pips or notes. */
export const seatBlurbTop = (row: Rect, pipsOrNotes: boolean): number =>
  row.y + SEAT_THIRD_LINE + (pipsOrNotes ? TEAM_ROW_NOTES : 0);

/**
 * The widths a row's own text wants left of its chips, the most wanted first (`seatChipFitFor`): with the Team-Up blurb
 * (`blurbLeast`, its shortest wording, null when this hero holds no pair back), then with the status pips alone.
 */
export function seatTextBudgets(
  row: Rect,
  rowStyle: TeamLayout["rowStyle"],
  seat: { readonly blurbLeast: number | null; readonly pipsWidth: number; readonly pipsOrNotes: boolean },
): readonly number[] {
  if (rowStyle === "one-line" || row.height < 52) return [SEAT_LINE_TEXT];
  const pips = besideSeatChips(row, row.y + SEAT_THIRD_LINE) && seat.pipsWidth > 0 ? seat.pipsWidth + 6 : 0;
  const top = seatBlurbTop(row, seat.pipsOrNotes);
  // A blurb above the chips, or one that would run out of the row, takes none of their width.
  if (seat.blurbLeast === null || !besideSeatChips(row, top) || seatBlurbWidth(row, row.x + 6, top, 0, 0) === null)
    return [pips];
  return [Math.max(pips, seat.blurbLeast + 6), pips];
}
