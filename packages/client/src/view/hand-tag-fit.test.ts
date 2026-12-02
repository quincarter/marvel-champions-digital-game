import { describe, expect, it } from "vitest";
import { oneLineTagFit, oneLineTagSteps, type TagFitStep } from "./hand-tag-fit.js";

/** A stand-in for the canvas: each character is `size * 0.6` wide plus the tracking. */
const widthOf =
  (text: string) =>
  ({ size, letterSpacing }: TagFitStep): number =>
    text.length * (size * 0.6 + letterSpacing);

describe("hand tag fit (#1126)", () => {
  it("tries every size down to the floor tracked, then untracked", () => {
    expect(oneLineTagSteps(9, 8, 1.2)).toEqual([
      { size: 9, letterSpacing: 1.2 },
      { size: 8, letterSpacing: 1.2 },
      { size: 9, letterSpacing: 0 },
      { size: 8, letterSpacing: 0 },
    ]);
  });

  it("has no untracked pass for an untracked tag, and never starts below its own size", () => {
    expect(oneLineTagSteps(9, 8, 0)).toEqual([
      { size: 9, letterSpacing: 0 },
      { size: 8, letterSpacing: 0 },
    ]);
    expect(oneLineTagSteps(7, 8, 0)).toEqual([{ size: 7, letterSpacing: 0 }]);
  });

  it("keeps a tag that fits at full size as it is", () => {
    expect(oneLineTagFit(oneLineTagSteps(9, 8, 1.2), 200, widthOf("CAN'T AFFORD"))).toEqual({
      size: 9,
      letterSpacing: 1.2,
    });
  });

  it("puts NOTHING TO HEAL on one line on a Pixel-width card by shrinking, then dropping the tracking", () => {
    // 15 characters: 99 tracked at 9, 90 tracked at 8, 81 untracked at 9.
    expect(oneLineTagFit(oneLineTagSteps(9, 8, 1.2), 92, widthOf("NOTHING TO HEAL"))).toEqual({
      size: 8,
      letterSpacing: 1.2,
    });
    expect(oneLineTagFit(oneLineTagSteps(9, 8, 1.2), 85, widthOf("NOTHING TO HEAL"))).toEqual({
      size: 9,
      letterSpacing: 0,
    });
  });

  it("wraps (null) when even the floor untracked is too wide", () => {
    expect(oneLineTagFit(oneLineTagSteps(9, 8, 1.2), 60, widthOf("NEEDS WEB-WARRIOR IN PLAY"))).toBeNull();
  });
});
