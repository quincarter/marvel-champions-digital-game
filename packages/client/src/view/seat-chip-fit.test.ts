import { describe, expect, it } from "vitest";
import {
  SEAT_CHIP_MIN,
  seatChipFit,
  seatChipFitFor,
  seatChipReserve,
  seatTextBudget,
  type SeatChipButton,
} from "./seat-chip-fit.js";

/** A pad combo (LB + B) or a keyboard chord (F2, Shift F2) at a base height, scaled by a hint size percent. */
const size = (width: number, base: number, percent: number) => ({
  width: (width * base * percent) / 1400,
  height: Math.round((base * percent) / 100),
});
const pad =
  (percent = 100) =>
  (_button: SeatChipButton, base: number) =>
    size(46, base, percent);
const keyboard =
  (percent = 100) =>
  (button: SeatChipButton, base: number) =>
    size(button === "view" ? 26 : 70, base, percent);

const fits = (fit: ReturnType<typeof seatChipFit>, width: number, budget: number, views = true, acts = true): void => {
  expect(seatChipReserve(fit, views, acts), "chips and glyphs stay inside the row").toBeLessThanOrEqual(width - budget);
};

describe("seatChipFit (#1079)", () => {
  it("keeps full-size chips and both glyphs on a wide desktop row", () => {
    const fit = seatChipFit({ rowWidth: 300, chipHeight: 24, textBudget: 0, views: true, acts: true, measure: pad() });
    expect(fit).toMatchObject({ chip: 64, glyph: 14, viewGlyph: true, actGlyph: true });
    expect(fit.actGap).toBeGreaterThan(46);
    fits(fit, 300, 0);
  });

  it("narrows the chips and glyphs on a tablet's rail before dropping a glyph", () => {
    const fit = seatChipFit({
      rowWidth: 184,
      chipHeight: 24,
      textBudget: 0,
      views: true,
      acts: true,
      measure: keyboard(),
    });
    expect(fit.chip).toBeLessThan(64);
    expect(fit.chip).toBeGreaterThanOrEqual(SEAT_CHIP_MIN);
    expect(fit).toMatchObject({ viewGlyph: true, actGlyph: true });
    fits(fit, 184, 0);
  });

  it("drops Act's glyph, then every glyph, rather than overflow; never widens a chip to do it", () => {
    const big = keyboard(200);
    const viewOnly = seatChipFit({
      rowWidth: 184,
      chipHeight: 24,
      textBudget: 0,
      views: true,
      acts: true,
      measure: big,
    });
    expect(viewOnly).toMatchObject({ viewGlyph: true, actGlyph: false, actGap: 0 });
    fits(viewOnly, 184, 0);
    const bare = seatChipFit({ rowWidth: 110, chipHeight: 24, textBudget: 0, views: true, acts: true, measure: big });
    expect(bare).toMatchObject({ glyph: null, viewGlyph: false, actGlyph: false, leadGap: 0 });
    fits(bare, 110, 0);
  });

  it("follows the hint size: a larger hint takes more room", () => {
    const at100 = seatChipFit({
      rowWidth: 300,
      chipHeight: 24,
      textBudget: 0,
      views: true,
      acts: true,
      measure: keyboard(100),
    });
    const at140 = seatChipFit({
      rowWidth: 300,
      chipHeight: 24,
      textBudget: 0,
      views: true,
      acts: true,
      measure: keyboard(140),
    });
    expect(at140.actGap).toBeGreaterThan(at100.actGap);
    fits(at140, 300, 0);
  });

  it("never counts a glyph taller than the chip: at 200% the 28px glyph does not fit a 24px chip, so none is drawn", () => {
    const fit = seatChipFit({
      rowWidth: 400,
      chipHeight: 24,
      textBudget: 0,
      views: true,
      acts: true,
      measure: keyboard(200),
    });
    // The 14px base scales to 28px, past the 24px chip; the 12px base (24px) is the first that fits.
    expect(fit.glyph).toBe(12);
    expect(fit.viewGlyph && fit.actGlyph).toBe(true);
    const short = seatChipFit({
      rowWidth: 400,
      chipHeight: 18,
      textBudget: 0,
      views: true,
      acts: true,
      measure: keyboard(200),
    });
    expect(short).toMatchObject({ glyph: null, viewGlyph: false, actGlyph: false, leadGap: 0 });
  });

  it("treats a chip with no glyph spec as bare, reserving nothing for it", () => {
    const fit = seatChipFit({
      rowWidth: 300,
      chipHeight: 24,
      textBudget: 0,
      views: true,
      acts: true,
      measure: (button, base) => (button === "act" ? null : size(46, base, 100)),
    });
    expect(fit).toMatchObject({ viewGlyph: true, actGlyph: false, actGap: 0 });
  });

  it("keeps the hero's text room on a row whose text shares the chips' line", () => {
    expect(seatTextBudget("one-line", 22)).toBeGreaterThan(0);
    expect(seatTextBudget("two-line", 40)).toBeGreaterThan(0);
    expect(seatTextBudget("two-line", 76)).toBe(0);
    const budget = seatTextBudget("one-line", 22);
    const fit = seatChipFit({
      rowWidth: 260,
      chipHeight: 20,
      textBudget: budget,
      views: true,
      acts: true,
      measure: pad(),
    });
    fits(fit, 260, budget);
  });

  it("draws no glyph without a measure (touch, hints off), and one chip wears its own", () => {
    expect(
      seatChipFit({ rowWidth: 300, chipHeight: 24, textBudget: 0, views: true, acts: true, measure: null }),
    ).toMatchObject({
      chip: 64,
      glyph: null,
      leadGap: 0,
    });
    const actOnly = seatChipFit({
      rowWidth: 300,
      chipHeight: 24,
      textBudget: 0,
      views: false,
      acts: true,
      measure: pad(),
    });
    expect(actOnly).toMatchObject({ viewGlyph: false, actGlyph: true, actGap: 0 });
    expect(actOnly.leadGap).toBeGreaterThan(0);
  });
});

it("narrows the chips for the text it can make room for, and not for text that never fits", () => {
  const input = { rowWidth: 126, chipHeight: 24, views: true, acts: false, measure: null };
  expect(seatChipFitFor(input, [0]).chip).toBe(64);
  expect(seatChipFitFor(input, [72, 0]).chip).toBeLessThan(52);
  expect(seatChipFitFor(input, [110, 0]).chip).toBe(64);
});
