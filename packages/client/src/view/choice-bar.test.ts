import { describe, expect, it } from "vitest";
import { choiceBarLayout } from "./choice-bar.js";

describe("choiceBarLayout", () => {
  const long = "Atlantis discards 2 cards from hand (1/2)";
  it("keeps the one-row bar on a wide sheet", () => {
    expect(choiceBarLayout({ seat: true, hasSubtitle: false, sheetWidth: 700, title: long })).toEqual({
      height: 56,
      topHeight: 56,
      stacked: false,
    });
    expect(choiceBarLayout({ seat: false, hasSubtitle: true, sheetWidth: 380, title: long }).height).toBe(52);
    expect(choiceBarLayout({ seat: false, hasSubtitle: false, sheetWidth: 380, title: long }).height).toBe(38);
  });
  it("gives a seated title its own two-line row on a narrow sheet", () => {
    const bar = choiceBarLayout({ seat: true, hasSubtitle: false, sheetWidth: 395, title: long });
    expect(bar).toEqual({ height: 102, topHeight: 56, stacked: true });
  });
  it("makes a short title's row one line, and room for a subtitle", () => {
    expect(choiceBarLayout({ seat: true, hasSubtitle: false, sheetWidth: 395, title: "Mulligan" }).height).toBe(84);
    expect(choiceBarLayout({ seat: true, hasSubtitle: true, sheetWidth: 395, title: "Mulligan" }).height).toBe(100);
  });
});
