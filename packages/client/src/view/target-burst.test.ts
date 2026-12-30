import { describe, expect, it } from "vitest";
import { BURST_RADIUS, burstSpot, LEAST_BURST } from "./target-burst.js";

const card = { x: 100, y: 50, width: 200, height: 280 };
/** Where the arrow's head starts, which the burst stands on. */
const HEAD = 50 + 140 - 22;
const topOf = (spot: { y: number; scale: number }) => spot.y - BURST_RADIUS.y * spot.scale;
const footOf = (spot: { y: number; scale: number }) => spot.y + BURST_RADIUS.y * spot.scale;

describe("burstSpot", () => {
  it("lies in the upper part of a card with no arrow on it", () => {
    expect(burstSpot(card, false)).toEqual({ x: 200, y: 130, scale: 1 });
  });

  it("stands on the arrow's head, and keeps its size beside a label clear of it", () => {
    const spot = burstSpot(card, true)!;
    expect(spot.scale).toBe(0.85);
    expect(footOf(spot)).toBeCloseTo(HEAD);
    expect(burstSpot(card, true, { x: 60, y: 10, width: 280, height: 60 })).toEqual(spot);
    expect(burstSpot(card, true, { x: 320, y: 100, width: 100, height: 60 })).toEqual(spot);
  });

  it("shrinks under a label over the top of the card, still on the arrow's head", () => {
    const label = { x: 60, y: 40, width: 280, height: 75 };
    const spot = burstSpot(card, true, label)!;
    expect(spot.scale).toBeGreaterThanOrEqual(LEAST_BURST);
    expect(spot.scale).toBeLessThan(0.85);
    expect(topOf(spot)).toBeGreaterThan(label.y + label.height);
    expect(footOf(spot)).toBeCloseTo(HEAD);
  });

  it("is left out where the label or a low card leaves its number too small to read", () => {
    expect(burstSpot(card, true, { x: 60, y: 40, width: 280, height: 110 })).toBeNull();
    expect(burstSpot(card, true, { x: 60, y: 150, width: 280, height: 60 })).toBeNull();
    expect(burstSpot({ ...card, height: 90 }, true)).toBeNull();
  });
});
