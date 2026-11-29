import { describe, expect, it } from "vitest";
import { SEAT_CHIP_MIN, seatChipFit, seatChipReserve, seatTextBudget, type SeatChipButton } from "./seat-chip-fit.js";

/** A pad combo (LB + B) or a keyboard chord (F2, Shift F2) at a base height, scaled by a hint size percent. */
const pad =
  (percent = 100) =>
  (_button: SeatChipButton, base: number): number =>
    (46 * base * percent) / 1400;
const keyboard =
  (percent = 100) =>
  (button: SeatChipButton, base: number): number =>
    ((button === "view" ? 26 : 70) * base * percent) / 1400;

const fits = (fit: ReturnType<typeof seatChipFit>, width: number, budget: number, views = true, acts = true): void => {
  expect(seatChipReserve(fit, views, acts).all, "chips and glyphs stay inside the row").toBeLessThanOrEqual(
    width - budget,
  );
};

describe("seatChipFit (#1079)", () => {
  it("keeps full-size chips and both glyphs on a wide desktop row", () => {
    const fit = seatChipFit({ rowWidth: 300, textBudget: 0, views: true, acts: true, measure: pad() });
    expect(fit).toMatchObject({ chip: 64, glyph: 14, viewGlyph: true, actGlyph: true });
    expect(fit.actGap).toBeGreaterThan(46);
    fits(fit, 300, 0);
  });

  it("narrows the chips and glyphs on a tablet's rail before dropping a glyph", () => {
    const fit = seatChipFit({ rowWidth: 184, textBudget: 0, views: true, acts: true, measure: keyboard() });
    expect(fit.chip).toBeLessThan(64);
    expect(fit.chip).toBeGreaterThanOrEqual(SEAT_CHIP_MIN);
    expect(fit).toMatchObject({ viewGlyph: true, actGlyph: true });
    fits(fit, 184, 0);
  });

  it("drops Act's glyph, then every glyph, rather than overflow; never widens a chip to do it", () => {
    const big = keyboard(200);
    const viewOnly = seatChipFit({ rowWidth: 184, textBudget: 0, views: true, acts: true, measure: big });
    expect(viewOnly).toMatchObject({ viewGlyph: true, actGlyph: false, actGap: 0 });
    fits(viewOnly, 184, 0);
    const bare = seatChipFit({ rowWidth: 110, textBudget: 0, views: true, acts: true, measure: big });
    expect(bare).toMatchObject({ glyph: null, viewGlyph: false, actGlyph: false, leadGap: 0 });
    fits(bare, 110, 0);
  });

  it("follows the hint size: a larger hint takes more room", () => {
    const at100 = seatChipFit({ rowWidth: 300, textBudget: 0, views: true, acts: true, measure: keyboard(100) });
    const at140 = seatChipFit({ rowWidth: 300, textBudget: 0, views: true, acts: true, measure: keyboard(140) });
    expect(at140.actGap).toBeGreaterThan(at100.actGap);
    fits(at140, 300, 0);
  });

  it("keeps the hero's text room on a row whose text shares the chips' line", () => {
    expect(seatTextBudget("one-line", 22)).toBeGreaterThan(0);
    expect(seatTextBudget("two-line", 40)).toBeGreaterThan(0);
    expect(seatTextBudget("two-line", 76)).toBe(0);
    const budget = seatTextBudget("one-line", 22);
    const fit = seatChipFit({ rowWidth: 260, textBudget: budget, views: true, acts: true, measure: pad() });
    fits(fit, 260, budget);
  });

  it("draws no glyph without a measure (touch, hints off), and one chip wears its own", () => {
    expect(seatChipFit({ rowWidth: 300, textBudget: 0, views: true, acts: true, measure: null })).toMatchObject({
      chip: 64,
      glyph: null,
      leadGap: 0,
    });
    const actOnly = seatChipFit({ rowWidth: 300, textBudget: 0, views: false, acts: true, measure: pad() });
    expect(actOnly).toMatchObject({ viewGlyph: false, actGlyph: true, actGap: 0 });
    expect(actOnly.leadGap).toBeGreaterThan(0);
  });
});
