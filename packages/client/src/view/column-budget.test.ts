import { describe, expect, it } from "vitest";
import { keptOptionalRows, largestFit, tagRowsHeight } from "./column-budget.js";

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

describe("tagRowsHeight (#1576)", () => {
  it("no tags take no height", () => {
    expect(tagRowsHeight([], 120, false)).toBe(0);
  });

  it("tags that fit side by side take one row and the gap under it", () => {
    // 40 + 12 padding = 52, then 5 gap: 52 + 5 + 52 = 109 fits in 120.
    expect(tagRowsHeight([40, 40], 120, false)).toBe(18 + 5);
    expect(tagRowsHeight([40, 40], 120, true)).toBe(16 + 4);
  });

  it("a tag that does not fit beside the last wraps to a row of its own", () => {
    // Stunned, Retaliate 1 and Exhausted in a 103 px column: one tag a row.
    expect(tagRowsHeight([60, 70, 70], 103, true)).toBe(3 * 16 + 2 * 4 + 4);
    expect(tagRowsHeight([60, 70], 103, false)).toBe(2 * 18 + 4 + 5);
  });

  it("a tag wider than the column still takes one row", () => {
    expect(tagRowsHeight([200], 100, false)).toBe(18 + 5);
  });
});
