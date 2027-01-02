import { expect, test } from "vitest";
import { lessonWindowStart } from "./lesson-window.js";

test("keeps one finished lesson above the current one, and never runs past either end", () => {
  const starts = Array.from({ length: 11 }, (_, focus) => lessonWindowStart(11, focus));
  expect(starts).toEqual([0, 0, 1, 2, 3, 4, 5, 6, 6, 6, 6]);
  expect(lessonWindowStart(4, 3)).toBe(0);
});
