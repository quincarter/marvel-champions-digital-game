import { describe, expect, test } from "vitest";
import { QUICK_NUMBERS_MAX, quickNumbers } from "./quick-numbers.js";

const upTo = (max: number, min = 0): readonly number[] => Array.from({ length: max - min + 1 }, (_, i) => min + i);

describe("the quick numbers of a long count", () => {
  test("are round, and end at all of them", () => {
    expect(quickNumbers(upTo(9))).toEqual([2, 4, 6, 8, 9]);
    expect(quickNumbers(upTo(20))).toEqual([5, 10, 15, 20]);
    expect(quickNumbers(upTo(30))).toEqual([5, 10, 15, 20, 25, 30]);
    expect(quickNumbers(upTo(33))).toEqual([10, 20, 30, 33]);
  });

  test("never outgrow one row, however many counters there are", () => {
    for (const max of [13, 47, 99, 100, 250, 1000]) {
      const quick = quickNumbers(upTo(max, 1));
      expect(quick.length, String(max)).toBeLessThanOrEqual(QUICK_NUMBERS_MAX);
      expect(quick.at(-1)).toBe(max);
    }
  });

  test("are fewer, still round, where a bar has room for fewer", () => {
    expect(quickNumbers(upTo(30, 1), 3)).toEqual([10, 20, 30]);
    expect(quickNumbers(upTo(30, 1), 2)).toEqual([20, 30]);
  });

  test("offer only numbers that can be paid", () => {
    const payable = [1, 2, 5, 9, 11, 12, 13, 14, 16, 40];
    for (const value of quickNumbers(payable)) expect(payable).toContain(value);
    expect(quickNumbers([3])).toEqual([]);
    expect(quickNumbers([])).toEqual([]);
  });
});
