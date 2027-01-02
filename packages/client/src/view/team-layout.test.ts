import { describe, expect, it } from "vitest";
import {
  SEAT_CHIPS_RISE,
  TEAM_ROW_BLURB,
  TEAM_ROW_LENDS,
  TEAM_ROW_MAX,
  TEAM_ROW_MIN,
  TEAM_ROW_NOTES,
  TEAM_ROW_TALLEST,
  seatBlurb,
  seatLineOffsets,
  teamLayout,
  type RowAsk,
} from "./team-layout.js";
import { boardLayout } from "../table-layouts/board-layout.js";
import { rectsOverlap, type Rect } from "./layout.js";

const panel = (height: number): Rect => ({ x: 1000, y: 100, width: 260, height });

describe("teamLayout", () => {
  it("keeps the caption and the roomy rows on a tall panel", () => {
    const layout = teamLayout(panel(300), 3);
    expect(layout.header).toBe(true);
    expect(layout.rows.every((row) => row.height === TEAM_ROW_MAX)).toBe(true);
  });

  it("drops the caption, not the rows, when 3 others share a 115px panel (1280x560)", () => {
    const layout = teamLayout(panel(115), 3);
    expect(layout.header).toBe(false);
    expect(layout.rowStyle).toBe("two-line");
    expect(layout.rows).toHaveLength(3);
    for (const row of layout.rows) expect(row.height).toBeGreaterThanOrEqual(TEAM_ROW_MIN);
  });

  it("never overlaps rows or leaves the panel, at any height and count", () => {
    for (const height of [60, 80, 100, 115, 140, 200, 300, 500]) {
      for (const count of [1, 2, 3]) {
        const rect = panel(height);
        const { rows } = teamLayout(rect, count);
        expect(rows).toHaveLength(count);
        rows.forEach((row, i) => {
          expect(row.y + row.height, `${count} in ${height}`).toBeLessThanOrEqual(rect.y + rect.height + 1e-6);
          rows.slice(i + 1).forEach((other) => expect(rectsOverlap(row, other)).toBe(false));
        });
      }
    }
  });

  it("falls to one line per row when even the two-line minimum cannot fit", () => {
    const layout = teamLayout(panel(80), 3);
    expect(layout.rowStyle).toBe("one-line");
  });

  it("fits the real long-table panel at 1280x560 with three others, two-line", () => {
    const { zones } = boardLayout({ x: 0, y: 0, width: 1280, height: 560 }, { playerCount: 4 });
    const layout = teamLayout(zones.team!, 3);
    expect(layout.rowStyle).toBe("two-line");
    for (const row of layout.rows) expect(row.height).toBeGreaterThanOrEqual(TEAM_ROW_MIN);
  });

  it("puts the detail line inside a short row", () => {
    const { detail } = seatLineOffsets(TEAM_ROW_MIN);
    expect(detail + 11).toBeLessThanOrEqual(TEAM_ROW_MIN);
  });
});

describe("teamLayout chip strips", () => {
  it("gives a seat with usable cards a 24px strip under its row and shifts the rows below it", () => {
    const plain = teamLayout(panel(400), 2);
    expect(plain.chips).toEqual([null, null]);
    const withChips = teamLayout(panel(400), 2, [true, false]);
    const first = withChips.rows[0]!;
    expect(withChips.chips[0]).toEqual({ x: first.x, y: first.y + first.height + 2, width: first.width, height: 24 });
    expect(withChips.chips[1]).toBeNull();
    expect(withChips.rows[1]!.y).toBeGreaterThanOrEqual(withChips.chips[0]!.y + 24);
    const last = withChips.rows[1]!;
    expect(last.y + last.height).toBeLessThanOrEqual(panel(400).y + panel(400).height);
  });
});

describe("a seat waiting on its hero form (the yellow Team-Up blurb)", () => {
  const tall = TEAM_ROW_MAX + TEAM_ROW_BLURB;
  const waits = { grows: TEAM_ROW_BLURB, least: TEAM_ROW_LENDS };
  const waitsWithNotes = { grows: TEAM_ROW_BLURB + TEAM_ROW_NOTES, least: 73 };
  const other = { grows: 0, least: TEAM_ROW_LENDS };
  const pictured = { grows: 0, least: TEAM_ROW_MAX };
  const heights = (height: number, asks: readonly RowAsk[]): readonly number[] => {
    const rect = panel(height);
    const { rows } = teamLayout(rect, asks.length, [], asks);
    rows.slice(1).forEach((row, index) => expect(row.y).toBeGreaterThan(rows[index]!.y + rows[index]!.height));
    expect(rows.at(-1)!.y + rows.at(-1)!.height).toBeLessThanOrEqual(rect.y + rect.height);
    return rows.map((row) => row.height);
  };

  it("grows that seat's row alone where the panel has room", () => {
    expect(heights(400, [other, waits, other])).toEqual([TEAM_ROW_MAX, tall, TEAM_ROW_MAX]);
  });

  it("borrows from the other rows, which keep their chips below their detail line", () => {
    const [first, ...rest] = heights(252, [waits, other, other]);
    expect(first).toBe(tall);
    for (const height of rest) expect(height - SEAT_CHIPS_RISE).toBeGreaterThanOrEqual(33);
  });

  it("never borrows from a row that pictures a card, nor grows by halves", () => {
    const even = heights(252, [other, other, other]);
    expect(heights(252, [waits, pictured, pictured])).toEqual(even);
    expect(heights(200, [waits, other, other])).toEqual(heights(200, [other, other, other]));
  });

  it("grows one of two waiting rows only while the other keeps the height its own blurb needs", () => {
    const [first, second] = heights(195, [waitsWithNotes, waits]);
    expect(first).toBeGreaterThanOrEqual(73);
    expect(second).toBe(tall);
    expect(heights(190, [waitsWithNotes, waitsWithNotes])).toEqual(heights(190, [other, other]));
  });

  it("holds a blurb beside View on the real panel at 1366x768 with three others", () => {
    const { zones } = boardLayout({ x: 0, y: 0, width: 1366, height: 768 }, { playerCount: 4 });
    const { rows } = teamLayout(zones.team!, 3, [], [waits, other, other]);
    expect(seatBlurb(rows[0]!, rows[0]!.x + 6, rows[0]!.y + 37, 70, { all: 100, chips: 70 })).not.toBeNull();
  });

  const row = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });
  const reserve = { all: 170, chips: 140 };

  it("gives the blurb the whole line above the chips in the grown row, pips and notes or not", () => {
    expect(seatBlurb(row(114, tall), 6, 37, 70, reserve)).toEqual({ width: 102, hidesGlyph: false });
    expect(seatBlurb(row(114, TEAM_ROW_TALLEST), 6, 57, 70, reserve)).toEqual({ width: 102, hidesGlyph: false });
  });

  it("keeps it clear of the chips and the key hint when it shares their line", () => {
    expect(seatBlurb(row(260, TEAM_ROW_MAX), 6, 37, 70, reserve)).toEqual({ width: 78, hidesGlyph: false });
  });

  it("drops the key hint before the blurb, and the blurb when its shortest wording does not fit", () => {
    expect(seatBlurb(row(230, TEAM_ROW_MAX), 6, 37, 70, reserve)).toEqual({ width: 78, hidesGlyph: true });
    expect(seatBlurb(row(210, TEAM_ROW_MAX), 6, 37, 70, reserve)).toBeNull();
  });

  it("leaves it out of a row too short to hold it", () => {
    expect(seatBlurb(row(260, 52), 6, 37, 70, reserve)).toBeNull();
  });
});
