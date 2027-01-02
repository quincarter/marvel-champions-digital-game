import { describe, expect, it } from "vitest";
import {
  SEAT_THIRD_LINE,
  TEAM_ROW_BLURB,
  TEAM_ROW_MAX,
  TEAM_ROW_MIN,
  TEAM_ROW_NOTES,
  seatBlurbWidth,
  seatChipsTop,
  seatLineOffsets,
  seatRowAsk,
  seatTextBudgets,
  teamLayout,
  type RowAsk,
} from "./team-layout.js";
import { seatChipFitFor, seatChipReserve } from "./seat-chip-fit.js";
import { rowRings } from "./team-up-layout.js";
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
  const waits = seatRowAsk({ waits: true, pipsOrNotes: false, pictured: false });
  const waitsWithNotes = seatRowAsk({ waits: true, pipsOrNotes: true, pictured: false });
  const other = seatRowAsk({ waits: false, pipsOrNotes: false, pictured: false });
  const pictured = seatRowAsk({ waits: false, pipsOrNotes: false, pictured: true });
  const least = 70;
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
    for (const height of rest) expect(seatChipsTop({ x: 0, y: 0, width: 200, height })).toBeGreaterThanOrEqual(35);
  });

  it("never borrows from a row that pictures a card, unless it is too short for the picture anyway", () => {
    expect(heights(265, [waits, pictured, pictured])).toEqual(heights(265, [other, other, other]));
    expect(heights(252, [waits, pictured, pictured])[0]).toBe(tall);
    expect(heights(200, [waits, other, other])).toEqual(heights(200, [other, other, other]));
  });

  it("grows one of two waiting rows only while the other keeps the height its own blurb needs", () => {
    const [first, second] = heights(195, [waitsWithNotes, waits]);
    expect(first).toBeGreaterThanOrEqual(73);
    expect(second).toBe(tall);
    expect(heights(190, [waitsWithNotes, waitsWithNotes])).toEqual(heights(190, [other, other]));
  });

  it("borrows just enough for the blurb beside the chips where the whole ask does not fit", () => {
    const [first, ...rest] = heights(249, [waitsWithNotes, other, other]);
    expect(first).toBe(73);
    for (const height of rest) expect(height).toBeGreaterThan(65);
  });

  it("gives the height a plain row has, for the first player token to keep its place by", () => {
    for (const height of [400, 252, 200, 115, 80]) {
      const plain = teamLayout(panel(height), 3).rows[0]!.height;
      expect(teamLayout(panel(height), 3, [], [waits, other, other]).plainHeight).toBe(plain);
    }
  });

  it("finds room for the blurb beside View on the real panels with three others", () => {
    for (const [width, height] of [
      [1366, 768],
      [1024, 768],
    ] as const) {
      const { zones } = boardLayout({ x: 0, y: 0, width, height }, { playerCount: 4 });
      const { rows } = teamLayout(zones.team!, 3, [], [waits, other, other]);
      const drawn = rowRings(rows[0]!, ["pair"], 64).row;
      const input = { rowWidth: drawn.width, chipHeight: 24, views: true, acts: false, measure: null };
      const budgets = seatTextBudgets(drawn, "two-line", { blurbLeast: least, pipsWidth: 0, pipsOrNotes: false });
      const reserve = seatChipReserve(seatChipFitFor(input, budgets), true, false);
      const top = drawn.y + SEAT_THIRD_LINE;
      expect(seatBlurbWidth(drawn, drawn.x + 6, top, least, reserve), `${width}x${height}`).not.toBeNull();
    }
  });

  const row = (width: number, height: number): Rect => ({ x: 0, y: 0, width, height });

  it("asks the chips for the blurb's width first, then the pips', and for neither where they sit above the chips", () => {
    const seat = { blurbLeast: least, pipsWidth: 40, pipsOrNotes: true };
    expect(seatTextBudgets(row(200, 73), "two-line", seat)).toEqual([least + 6, 46]);
    expect(seatTextBudgets(row(200, 73), "two-line", { ...seat, blurbLeast: null })).toEqual([46]);
    expect(seatTextBudgets(row(200, TEAM_ROW_MAX + waitsWithNotes.grows), "two-line", seat)).toEqual([0]);
  });

  it("keeps room for the name and HP on a row whose text shares the chips' line", () => {
    const seat = { blurbLeast: least, pipsWidth: 40, pipsOrNotes: true };
    expect(seatTextBudgets(row(200, 22), "one-line", seat)).toEqual([96]);
    expect(seatTextBudgets(row(200, 40), "two-line", seat)).toEqual([96]);
  });

  it("gives the blurb the whole line above the chips in the grown row, pips and notes or not", () => {
    expect(seatBlurbWidth(row(114, TEAM_ROW_MAX + waits.grows), 6, SEAT_THIRD_LINE, least, 170)).toBe(102);
    const top = SEAT_THIRD_LINE + TEAM_ROW_NOTES;
    expect(seatBlurbWidth(row(114, TEAM_ROW_MAX + waitsWithNotes.grows), 6, top, least, 170)).toBe(102);
  });

  it("keeps it clear of the chips and their glyphs on their line, and leaves it out where it does not fit", () => {
    expect(seatBlurbWidth(row(260, TEAM_ROW_MAX), 6, SEAT_THIRD_LINE, least, 170)).toBe(78);
    expect(seatBlurbWidth(row(230, TEAM_ROW_MAX), 6, SEAT_THIRD_LINE, least, 170)).toBeNull();
    expect(seatBlurbWidth(row(260, 52), 6, SEAT_THIRD_LINE, least, 170)).toBeNull();
  });
});
