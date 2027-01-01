import { expect, test } from "vitest";
import { frameTimesOf, medianOf, refreshRateOf } from "./frame-times.js";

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

test("a screen's refresh rate reads through calls that came late", () => {
  // 180 Hz as WebKit's whole milliseconds show it, with one call in ten missed.
  const calls = Array.from({ length: 200 }, (_, n) => n)
    .filter((n) => n % 10 !== 5)
    .map((n) => Math.round((n * 1000) / 180));
  expect(Math.abs(refreshRateOf(calls) - 180)).toBeLessThanOrEqual(2);
  expect(refreshRateOf([])).toBe(0);
  // A 60 Hz screen where most calls come a refresh late.
  const late = Array.from({ length: 120 }, (_, n) => n)
    .filter((n) => n % 2 === 0 || n % 10 === 1)
    .map((n) => (n * 1000) / 60);
  expect(refreshRateOf(late)).toBe(60);
  // A browser that rounds the times, so that some calls share one.
  expect(Number.isFinite(refreshRateOf([0, 0, 16, 16, 33, 33, 50]))).toBe(true);
});
