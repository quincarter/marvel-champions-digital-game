import { describe, expect, test } from "vitest";
import { zoneLocalPoint } from "./zone-local-point.js";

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
