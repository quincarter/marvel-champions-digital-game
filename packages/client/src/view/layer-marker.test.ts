import { describe, expect, it } from "vitest";
import { layerMarkerAmong, layerMarkerSpot } from "./layer-marker.js";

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

describe("layerMarkerAmong", () => {
  const zone = { x: 8, y: 380, width: 396, height: 340 };
  const marker = { width: 22, height: 18 };
  const allies = { x: 140, y: 380, width: 110, height: 18 };
  const sort = { x: 356, y: 380, width: 44, height: 18 };

  it("lies on the headings' own line, as far right as it covers none", () => {
    const supports = { x: 330, y: 540, width: 60, height: 18 };
    expect(layerMarkerAmong(zone, marker, [supports, allies], null)).toEqual({ x: 382, y: 389 });
    expect(layerMarkerAmong(zone, { ...marker, width: 40 }, [allies, sort], null)).toEqual({ x: 312, y: 389 });
  });

  it("goes left of a heading that reaches Sort, and above the zone on a full line", () => {
    const wide = { ...allies, width: 212 };
    expect(layerMarkerAmong(zone, marker, [wide, { ...sort, width: 48 }], null)).toEqual({ x: 114, y: 389 });
    expect(
      layerMarkerAmong(
        zone,
        marker,
        [
          { ...wide, x: 10, width: 342 },
          { ...sort, width: 48 },
        ],
        null,
      ),
    ).toEqual({ x: 16, y: 369 });
  });

  it("stands at the right end with no headings", () => {
    expect(layerMarkerAmong(zone, marker, [], null)).toEqual({ x: 382, y: 392 });
  });

  it("never lies on the hero's card, which stands at the left of the same line", () => {
    const hero = { x: 8, y: 380, width: 126, height: 170 };
    const wide = { ...allies, width: 212 };
    expect(layerMarkerAmong(zone, marker, [wide, { ...sort, width: 48 }], hero)).toEqual({ x: 16, y: 369 });
    expect(layerMarkerAmong(zone, marker, [allies], hero)).toEqual({ x: 382, y: 389 });
  });
});
