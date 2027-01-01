import { expect, test } from "vitest";
import { frameTimesOf, medianOf } from "./frame-times.js";

test("a steady 60 with one long frame keeps its p95 and reports the long one", () => {
  const gaps = [...Array.from({ length: 99 }, () => 1000 / 60), 120];
  expect(frameTimesOf(gaps)).toEqual({ fps: 56, p95: 17, worst: 120 });
});

test("nothing measured reads as zero, not as NaN", () => {
  expect(frameTimesOf([])).toEqual({ fps: 0, p95: 0, worst: 0 });
  expect(medianOf([])).toBe(0);
});

test("one slow rebuild does not stand for the rest", () => {
  expect(medianOf([40, 300, 42])).toBe(42);
});
