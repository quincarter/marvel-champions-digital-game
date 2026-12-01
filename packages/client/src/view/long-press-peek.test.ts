import { describe, expect, test } from "vitest";
import {
  PEEK_FINGER_GAP,
  PEEK_MAX_SHARE,
  PEEK_MIN_SHARE,
  longPressRowShown,
  peekMinHeight,
  peekPlacement,
} from "./long-press-peek.js";

test("the setting shows where a finger can hold a card", () => {
  expect(longPressRowShown("phoneLandscape", 5)).toBe(true);
  expect(longPressRowShown("tabletLandscape", 0)).toBe(true);
  expect(longPressRowShown("desktop", 10)).toBe(true);
  expect(longPressRowShown("desktop", 0)).toBe(false);
});

const PHONE = { x: 0, y: 0, width: 390, height: 844 };
const LANDSCAPE = { x: 0, y: 0, width: 915, height: 412 };

describe("peekMinHeight", () => {
  test("takes the room above the finger", () => {
    expect(peekMinHeight({ x: 200, y: 600 }, PHONE)).toBe(600 - PEEK_FINGER_GAP - 8);
  });

  test("never more than the largest share of the screen", () => {
    expect(peekMinHeight({ x: 200, y: 840 }, PHONE)).toBe(844 * PEEK_MAX_SHARE);
  });

  test("never less than the smallest share, when the finger is near the top", () => {
    expect(peekMinHeight({ x: 200, y: 60 }, PHONE)).toBe(844 * PEEK_MIN_SHARE);
  });
});

describe("peekPlacement", () => {
  test("above the finger, centred on it, its bottom clear of the fingertip", () => {
    const size = { width: 300, height: 420 };
    const at = peekPlacement({ x: 195, y: 700 }, size, PHONE);
    expect(at).toEqual({ x: 45, y: 700 - PEEK_FINGER_GAP - 420 });
  });

  test("kept on screen sideways when the finger is near an edge", () => {
    const at = peekPlacement({ x: 380, y: 700 }, { width: 300, height: 420 }, PHONE);
    expect(at.x).toBe(390 - 8 - 300);
  });

  test("beside the finger, on the side with room, when there is no room above", () => {
    const size = { width: 160, height: 226 };
    // Landscape phone, a card in the top row: too little room above it.
    const right = peekPlacement({ x: 100, y: 120 }, size, LANDSCAPE);
    expect(right.x).toBeGreaterThan(100);
    expect(right.y).toBe(8);
    const left = peekPlacement({ x: 850, y: 200 }, size, LANDSCAPE);
    expect(left.x + size.width).toBeLessThan(850);
    expect(left.y).toBe(200 - 113);
  });

  test("never off screen, even when nothing clears the finger", () => {
    const size = { width: 360, height: 600 };
    const at = peekPlacement({ x: 195, y: 100 }, size, PHONE);
    expect(at.x).toBeGreaterThanOrEqual(8);
    expect(at.x + size.width).toBeLessThanOrEqual(390 - 8 + 0.001);
    expect(at.y).toBeGreaterThanOrEqual(8);
  });
});
