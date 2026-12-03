import { describe, expect, it } from "vitest";
import { keptOptionalRows, largestFit } from "./column-budget.js";

const rows = [
  { key: "trait", height: 20 },
  { key: "limit", height: 14 },
];

describe("keptOptionalRows", () => {
  it("keeps every optional row when the column has room", () => {
    expect([...keptOptionalRows(200, 100, rows)]).toEqual(["trait", "limit"]);
  });

  it("drops the last (the limit suffix) before the first", () => {
    expect([...keptOptionalRows(125, 100, rows)]).toEqual(["trait"]);
  });

  it("drops everything optional rather than overrun the required rows", () => {
    expect(keptOptionalRows(100, 100, rows).size).toBe(0);
    expect(keptOptionalRows(80, 100, rows).size).toBe(0);
  });

  it("never lets a lower-priority row take room a higher one was refused", () => {
    const kept = keptOptionalRows(110, 100, [
      { key: "big", height: 30 },
      { key: "small", height: 5 },
    ]);
    expect(kept.size).toBe(0);
  });
});

describe("largestFit", () => {
  it("finds the tallest height accepted", () => {
    expect(largestFit(100, (height) => height <= 37)).toBe(37);
    expect(largestFit(20, () => true)).toBe(20);
    expect(largestFit(20, () => false)).toBe(0);
  });
});
