import { describe, expect, it } from "vitest";
import {
  isSidewaysScan,
  looseSchemeTiles,
  MAIN_SCHEME_ART,
  MAIN_TILE_MAX_WIDTH,
  SIDE_SCHEME_ART,
  SIDE_TILE_MIN_WIDTH,
  tileLineSlots,
  TILE_ROW_GAP,
  windowCrop,
} from "./loose-scheme-tiles.js";

const zone = { x: 300, y: 60, width: 784, height: 104 };

describe("looseSchemeTiles", () => {
  it("centers a lone main scheme, no wider than it looks good", () => {
    const { slots, scrolls } = looseSchemeTiles(zone, { mains: 1, sides: 0 });
    expect(scrolls).toBe(false);
    expect(slots[0]!.width).toBeLessThanOrEqual(MAIN_TILE_MAX_WIDTH);
    expect(slots[0]!.width).toBeGreaterThan(400);
    expect(slots[0]!.height).toBe(104);
    expect(slots[0]!.x + slots[0]!.width / 2).toBeCloseTo(zone.x + zone.width / 2, 0);
  });

  it("stands the schemes side by side inside the row, the main one first and wider", () => {
    const { slots, scrolls } = looseSchemeTiles(zone, { mains: 1, sides: 2 });
    expect(scrolls).toBe(false);
    expect(slots[0]!.width).toBeGreaterThan(slots[1]!.width);
    expect(slots[1]!.x).toBe(slots[0]!.x + slots[0]!.width + TILE_ROW_GAP);
    expect(slots[2]!.x + slots[2]!.width).toBeLessThanOrEqual(zone.x + zone.width);
  });

  it("scrolls rather than narrowing a tile past readable", () => {
    const { slots, scrolls } = looseSchemeTiles(zone, { mains: 1, sides: 6 });
    expect(scrolls).toBe(true);
    expect(slots[0]!.x).toBe(zone.x);
    for (const slot of slots) expect(slot.width).toBeGreaterThanOrEqual(SIDE_TILE_MIN_WIDTH);
  });
});

describe("windowCrop", () => {
  const scan = { width: 900, height: 630 };
  const tile = { x: 0, y: 0, width: 450, height: 104 };

  it("cuts inside the art window and fills the tile", () => {
    for (const window of [MAIN_SCHEME_ART, SIDE_SCHEME_ART]) {
      const { crop, scale } = windowCrop(scan, window, tile);
      expect(crop.x).toBeGreaterThanOrEqual(window.x * scan.width - 0.01);
      expect(crop.x + crop.width).toBeLessThanOrEqual((window.x + window.width) * scan.width + 0.01);
      expect(crop.y).toBeGreaterThanOrEqual(window.y * scan.height - 0.01);
      expect(crop.y + crop.height).toBeLessThanOrEqual((window.y + window.height) * scan.height + 0.01);
      expect(crop.width * scale).toBeCloseTo(tile.width);
      expect(crop.height * scale).toBeCloseTo(tile.height);
    }
  });

  it("keeps a main scheme's cut right of its text and a side scheme's left of it", () => {
    expect(windowCrop(scan, MAIN_SCHEME_ART, tile).crop.x).toBeGreaterThan(scan.width / 2);
    const side = windowCrop(scan, SIDE_SCHEME_ART, tile).crop;
    expect(side.x + side.width).toBeLessThan(scan.width / 2);
  });

  it("takes only a sideways scan as the printed template", () => {
    expect(isSidewaysScan(900, 630)).toBe(true);
    expect(isSidewaysScan(630, 900)).toBe(false);
  });
});

describe("tileLineSlots", () => {
  const area = { x: 4, y: 4, width: 440, height: 40 };
  const line = (natural: number, must = false) => ({ natural, height: () => 18, ...(must ? { must } : {}) });

  it("stacks lines in one column, each only as wide as its words", () => {
    const slots = tileLineSlots(area, [line(120), line(200)]);
    expect(slots.map((slot) => slot?.width)).toEqual([120, 200]);
    expect(slots[1]!.y).toBeGreaterThan(slots[0]!.y);
  });

  it("goes to two columns when one is too short, and drops none that fit there", () => {
    const slots = tileLineSlots(area, [line(120), line(120), line(120), line(120)]);
    expect(slots.every(Boolean)).toBe(true);
    expect(new Set(slots.map((slot) => slot!.x)).size).toBe(2);
  });

  it("keeps a must line when not all fit, and stays inside the area", () => {
    const narrow = { ...area, width: 240 };
    const slots = tileLineSlots(narrow, [line(120), line(120), line(120, true)]);
    expect(slots[2]).not.toBeNull();
    expect(slots.filter(Boolean)).toHaveLength(2);
    for (const slot of slots) if (slot) expect(slot.y + slot.height).toBeLessThanOrEqual(narrow.y + narrow.height);
  });
});
