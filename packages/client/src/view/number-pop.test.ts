import { describe, expect, it } from "vitest";
import { comesFromRight, NUMBER_POP_MS, numberPop, numberSpot } from "./number-pop.js";

describe("the number that bursts over a card", () => {
  it("is at its biggest in the first tenth of a second", () => {
    expect(numberPop(90).scale).toBeGreaterThan(1.1);
    expect(numberPop(90).scale).toBeGreaterThan(numberPop(40).scale);
    expect(numberPop(90).scale).toBeGreaterThan(numberPop(160).scale);
  });

  it("settles, stays readable, and floats away from about 650 ms", () => {
    expect(numberPop(400)).toEqual({ scale: 1, angle: 0, alpha: 1, dy: 0 });
    expect(numberPop(600)).toMatchObject({ scale: 1, alpha: 1, dy: 0 });
    expect(numberPop(750).dy).toBeLessThan(0);
    expect(numberPop(750).alpha).toBeLessThan(1);
  });

  it("starts small and ends unseen, whatever time a slow frame asks for", () => {
    expect(numberPop(-5).scale).toBe(0.2);
    expect(numberPop(NUMBER_POP_MS + 400).alpha).toBe(0);
  });
});

describe("where the number on a card that was hit goes", () => {
  const table = { x: 0, y: 0, width: 1440, height: 900 };
  const half = { width: 48, height: 40 };
  const card = { x: 600, y: 300, width: 100, height: 140 };

  const at = (x: number, width = 100) => ({ x, y: 600, width, height: 140 });

  const spotFrom = (from: ReturnType<typeof at> | null) => numberSpot(card, comesFromRight(card, from), half, table);

  it("is the top corner away from the blow, so the blow is seen", () => {
    expect(spotFrom(at(50))).toEqual({ x: 700, y: 300 });
    expect(spotFrom(at(1250))).toEqual({ x: 600, y: 300 });
    // A wide one is told by its middle, which is to the right of the card, not by its left edge.
    expect(spotFrom(at(500, 400))).toEqual({ x: 600, y: 300 });
    expect(spotFrom(null)).toEqual({ x: 700, y: 300 });
  });

  it("is near the middle of one who fills a side of the table, where the blow is", () => {
    const spot = numberSpot({ x: 2960, y: 0, width: 480, height: 1440 }, false, half, {
      x: 0,
      y: 0,
      width: 3440,
      height: 1440,
    });
    expect(spot.x).toBeLessThan(3440 - half.width);
    expect(spot.y).toBeGreaterThan(400);
  });

  it("stays on the table, however near its edge the card is", () => {
    const spot = numberSpot({ x: 1340, y: 0, width: 100, height: 140 }, false, half, table);
    expect(spot.x + half.width).toBeLessThan(1440);
    expect(spot.y - half.height).toBeGreaterThan(0);
  });
});
