import { describe, expect, it } from "vitest";
import { countAt } from "../count.js";

describe("countAt", () => {
  it("steps in whole units both ways and stops at the ends", () => {
    expect([0, 0.25, 0.5, 0.75, 1].map((p) => countAt(6, 2, p))).toEqual([6, 5, 4, 3, 2]);
    expect([0, 0.5, 1].map((p) => countAt(1, 5, p))).toEqual([1, 3, 5]);
    expect(countAt(6, 2, -1)).toBe(6);
    expect(countAt(6, 2, 7)).toBe(2);
  });
});
