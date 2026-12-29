import { describe, expect, test } from "vitest";
import {
  peekReadable,
  PEEK_ABOVE_SHARE,
  PEEK_MARGIN,
  PEEK_MAX_SHARE,
  fingerZone,
  longPressRowShown,
  peekCardSize,
  peekPlacement,
} from "./long-press-peek.js";
import type { Rect } from "./layout.js";

const PHONE = { x: 0, y: 0, width: 390, height: 844 };
const SE = { x: 0, y: 0, width: 375, height: 667 };
const LANDSCAPE = { x: 0, y: 0, width: 924, height: 412 };
const TABLET = { x: 0, y: 0, width: 1024, height: 768 };
const PORTRAIT = 0.716;
const SIDEWAYS = 1 / 0.716;

/** Overlapping by more than a rounding error. */
const overlaps = (a: Rect, b: Rect, e = 0.01): boolean =>
  a.x + e < b.x + b.width && b.x + e < a.x + a.width && a.y + e < b.y + b.height && b.y + e < a.y + a.height;

/** The popover, card and strip, for a hold at `point`: sized, then placed, exactly as the Board does it. */
function peek(point: { x: number; y: number }, ratio: number, extra: number, area: Rect): Rect {
  const card = peekCardSize(point, ratio, extra, area);
  const size = { width: card.width, height: card.height + extra };
  return { ...peekPlacement(point, size, area), ...size };
}

test("the setting shows where a finger can hold a card", () => {
  expect(longPressRowShown("phoneLandscape", true)).toBe(true);
  expect(longPressRowShown("tabletLandscape", false)).toBe(true);
  expect(longPressRowShown("desktop", true)).toBe(true);
  expect(longPressRowShown("desktop", false)).toBe(false);
});

describe("peekCardSize", () => {
  test("a phone held sideways shows a card held at any height, over a table's foot too", () => {
    for (const height of [375, 300])
      for (const y of [60, 120, 200, 240, 280])
        expect(peekReadable({ x: 300, y }, { x: 0, y: 0, width: 667, height }), `${height} tall, held at ${y}`).toBe(
          true,
        );
  });
  test("above the finger on a phone held upright, as wide as the screen allows", () => {
    const size = peekCardSize({ x: 195, y: 780 }, PORTRAIT, 0, PHONE);
    // A hand card held low: the screen's width is the limit, never more.
    expect(size.width).toBeLessThanOrEqual(390 - PEEK_MARGIN * 2 + 0.001);
    expect(size.height).toBeLessThanOrEqual(844 * PEEK_MAX_SHARE);
    expect(size.height).toBeGreaterThan(844 * PEEK_ABOVE_SHARE);
  });

  test("leaves room for the state strip under the card", () => {
    const bare = peekCardSize({ x: 195, y: 300 }, PORTRAIT, 0, PHONE);
    const strip = peekCardSize({ x: 195, y: 300 }, PORTRAIT, 80, PHONE);
    expect(strip.height).toBeLessThanOrEqual(bare.height);
  });

  test("never depends on anything but the finger, the card's shape and the screen", () => {
    expect(peekCardSize({ x: 100, y: 200 }, PORTRAIT, 40, LANDSCAPE)).toEqual(
      peekCardSize({ x: 100, y: 200 }, PORTRAIT, 40, LANDSCAPE),
    );
  });
});

describe("peekPlacement", () => {
  test("above the finger, centred on it, when there is room", () => {
    const rect = peek({ x: 195, y: 700 }, PORTRAIT, 0, PHONE);
    expect(rect.y + rect.height).toBeLessThanOrEqual(fingerZone({ x: 195, y: 700 }).y);
    expect(Math.abs(rect.x + rect.width / 2 - 195)).toBeLessThan(1);
  });

  test("under the finger when it holds a card near the top of an upright phone", () => {
    const point = { x: 195, y: 100 };
    const rect = peek(point, PORTRAIT, 0, PHONE);
    expect(rect.y).toBeGreaterThanOrEqual(point.y);
  });

  // Every hold, on every screen size, with and without a state strip, for upright and sideways cards: the popover is
  // wholly on screen and never under the finger.
  const AREAS = { PHONE, SE, LANDSCAPE, TABLET };
  for (const [name, area] of Object.entries(AREAS)) {
    test(`never off screen and never under the finger: ${name}`, () => {
      for (let x = 10; x < area.width; x += 37) {
        for (let y = 10; y < area.height; y += 41) {
          for (const ratio of [PORTRAIT, SIDEWAYS]) {
            for (const extra of [0, 70]) {
              const point = { x, y };
              const rect = peek(point, ratio, extra, area);
              const where = `${name} at ${x},${y} ratio ${ratio.toFixed(2)} strip ${extra}`;
              expect(rect.x, where).toBeGreaterThanOrEqual(area.x + PEEK_MARGIN - 0.001);
              expect(rect.y, where).toBeGreaterThanOrEqual(area.y + PEEK_MARGIN - 0.001);
              expect(rect.x + rect.width, where).toBeLessThanOrEqual(area.x + area.width - PEEK_MARGIN + 0.001);
              expect(rect.y + rect.height, where).toBeLessThanOrEqual(area.y + area.height - PEEK_MARGIN + 0.001);
              expect(overlaps(rect, fingerZone(point)), where).toBe(false);
              expect(rect.height, where).toBeGreaterThan(0);
            }
          }
        }
      }
    });
  }
});
