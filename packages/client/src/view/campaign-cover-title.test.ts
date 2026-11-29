import { describe, expect, it } from "vitest";
import { balancedTwoLines, coverTitleSize } from "./campaign-cover-title.js";

describe("balancedTwoLines", () => {
  it("splits a name where the two lines are closest in length", () => {
    expect(balancedTwoLines("The Rise of Red Skull")).toEqual(["The Rise of", "Red Skull"]);
    expect(balancedTwoLines("Galaxy's Most Wanted")).toEqual(["Galaxy's", "Most Wanted"]);
  });

  it("leaves a one-word or empty name on one line", () => {
    expect(balancedTwoLines("Shadowland")).toEqual(["Shadowland", ""]);
    expect(balancedTwoLines("")).toEqual(["", ""]);
  });
});

describe("coverTitleSize", () => {
  it("fills the height given, up to 96", () => {
    expect(coverTitleSize(200, true)).toBe(96);
    expect(coverTitleSize(100, true)).toBeCloseTo(58.1, 1);
    expect(coverTitleSize(100, false)).toBeCloseTo(96, 0);
  });
});
