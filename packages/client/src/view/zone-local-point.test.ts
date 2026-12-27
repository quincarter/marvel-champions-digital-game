import { describe, expect, test } from "vitest";
import { turnedZonePoint, zoneLocalPoint } from "./zone-local-point.js";

describe("zoneLocalPoint", () => {
  test("an unscaled zone: the point less the zone's top-left", () => {
    expect(
      zoneLocalPoint({ x: 100, y: 50, width: 80, height: 120 }, undefined, { width: 80, height: 120 }, 130, 60),
    ).toEqual({ x: 30, y: 10 });
  });

  test("a scaled zone reads in unscaled zone pixels", () => {
    expect(
      zoneLocalPoint(
        { x: 0, y: 0, width: 160, height: 240 },
        { x: 0, y: 0, width: 80, height: 120 },
        { width: 80, height: 120 },
        80,
        120,
      ),
    ).toEqual({ x: 40, y: 60 });
  });

  test("a hit area cropped to an offset keeps its offset, as Phaser measures from the zone's top-left", () => {
    // The zone is 80x120; its hit area is the lower half (y 60..120), which sits on screen at y 160..220.
    expect(
      zoneLocalPoint(
        { x: 10, y: 160, width: 80, height: 60 },
        { x: 0, y: 60, width: 80, height: 60 },
        { width: 80, height: 120 },
        20,
        170,
      ),
    ).toEqual({ x: 10, y: 70 });
  });

  test("a zero-size rect has no inside", () => {
    expect(zoneLocalPoint({ x: 0, y: 0, width: 0, height: 10 }, undefined, { width: 0, height: 10 }, 0, 0)).toBeNull();
  });
});

describe("turnedZonePoint", () => {
  const zone = { width: 100, height: 140, originX: 0, originY: 0 };

  it("answers as the box test does for a zone that is not turned", () => {
    const matrix = { a: 1, b: 0, c: 0, d: 1, tx: 30, ty: 40 };
    expect(turnedZonePoint(matrix, zone, 35, 50)).toEqual({ x: 5, y: 10 });
  });

  it("follows the tilt, so a point beside a tilted card's edge is not on it", () => {
    const radians = (6 * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const matrix = { a: cos, b: sin, c: -sin, d: cos, tx: 0, ty: 0 };
    // The card's own bottom-left corner, and the same point straight below its top-left corner.
    const corner = turnedZonePoint(matrix, zone, -140 * sin + 0.5, 140 * cos - 0.5)!;
    expect(corner.x).toBeGreaterThan(0);
    expect(corner.y).toBeLessThan(140);
    expect(turnedZonePoint(matrix, zone, 1, 139)!.x).toBeGreaterThan(14);
    expect(turnedZonePoint(matrix, zone, -12, 10)!.x).toBeLessThan(0);
  });
});
