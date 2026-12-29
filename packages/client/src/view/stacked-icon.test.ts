import { describe, expect, it } from "vitest";
import { stackedIconSize } from "./stacked-icon.js";

describe("stackedIconSize", () => {
  it("draws the mark whole in a phone's foot button", () => {
    expect(stackedIconSize(56, 14)).toBe(18);
  });

  it("shrinks it in a low bar and leaves it out where the word takes the button", () => {
    expect(stackedIconSize(36, 14)).toBe(16);
    expect(stackedIconSize(44, 30)).toBeNull();
  });
});
