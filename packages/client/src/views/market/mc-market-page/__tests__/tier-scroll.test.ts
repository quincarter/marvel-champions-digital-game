import { describe, expect, it } from "vitest";
import { tierScrollDelta } from "../tier-scroll.js";

describe("tierScrollDelta", () => {
  it("brings a tier that fits to the top, with a little air", () => {
    // Scrollport 300..780; the tier's heading is at 500 and it ends at 800: 300 tall, it fits.
    expect(tierScrollDelta({ headingTop: 500, tierBottom: 800, portTop: 300, portHeight: 480 })).toBe(188);
  });

  it("ends a tier taller than the scrollport above the action bar, not under it", () => {
    // 4 cards from 500 to 1200 (700 tall) in a 480 tall port: heading at the top would leave the last card at 1012 - 188.. below 780.
    const delta = tierScrollDelta({ headingTop: 500, tierBottom: 1200, portTop: 300, portHeight: 480 });
    expect(1200 - delta).toBeLessThanOrEqual(780);
    expect(delta).toBe(420);
  });

  it("scrolls up for a tier above", () => {
    expect(tierScrollDelta({ headingTop: 100, tierBottom: 400, portTop: 300, portHeight: 480 })).toBe(-212);
  });
});
