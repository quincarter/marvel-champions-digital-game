import { describe, expect, it } from "vitest";
import { layerMarkerSpot } from "./layer-marker.js";

const phoneZone = { x: 8, y: 309, width: 374, height: 262 };

describe("layerMarkerSpot", () => {
  it("sits in the header row past the caption when the header's right-hand contents leave room", () => {
    // "N CARDS" drawn from x 300: 140 + 110 + 8 still fits.
    const spot = layerMarkerSpot(phoneZone, { width: 110, height: 14, headerRight: 300 });
    expect(spot).toEqual({ x: 140, y: 321 });
  });

  it("moves above the zone when it would cover what the header's right end holds", () => {
    // The Sort button and the count drawn from x 220 (#1584): the marker would run into them.
    const spot = layerMarkerSpot(phoneZone, { width: 110, height: 14, headerRight: 220 });
    expect(spot.y).toBeLessThan(phoneZone.y);
    expect(spot.x).toBe(16);
  });

  it("uses the edge as drawn, not the zone's: a side column narrows the row (#1584 review)", () => {
    // Doctor Strange's Invocation column takes the zone's right side, so the row, and the Sort button, end at x 240.
    const wide = { ...phoneZone, width: 700 };
    expect(layerMarkerSpot(wide, { width: 110, height: 14, headerRight: null }).y).toBe(321);
    expect(layerMarkerSpot(wide, { width: 110, height: 14, headerRight: 240 }).y).toBeLessThan(wide.y);
  });

  it("starts past a caption a side column pushed right, and leaves the row when nothing is left of it", () => {
    const wide = { ...phoneZone, width: 700 };
    const at = (captionRight: number) =>
      layerMarkerSpot(wide, { width: 110, height: 14, headerRight: 500, captionRight });
    expect(at(260)).toEqual({ x: 260, y: 321 });
    expect(at(420).y).toBeLessThan(wide.y);
  });

  it("never leaves the top of the screen", () => {
    const top = { x: 0, y: 2, width: 100, height: 100 };
    expect(layerMarkerSpot(top, { width: 110, height: 14, headerRight: null }).y).toBe(7);
  });
});
