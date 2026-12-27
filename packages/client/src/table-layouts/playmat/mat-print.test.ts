import { describe, expect, it } from "vitest";
import { picturePlace } from "./mat-bake.js";
import { dominantHue, inksOf, luminanceOf, matColoursOf } from "./mat-palette.js";

const MATS = [
  [1392, 330],
  [1132, 290],
  [788, 411],
  [3392, 600],
] as const;

describe("where the picture stands", () => {
  it.each(MATS)("is never stretched, leaves no floor or ceiling and keeps right of a %sx%s mat", (width, height) => {
    for (const aspect of [0.56, 0.7, 1, 1.8]) {
      for (const focus of [{}, { x: 0.2, y: 0.05 }, { x: 0.8, y: 0.9 }]) {
        const at = picturePlace(width, height, aspect, "bright", focus);
        expect(at.width / at.height).toBeCloseTo(aspect, 5);
        expect(at.y).toBeLessThanOrEqual(0);
        expect(at.y + at.height).toBeGreaterThanOrEqual(height - 0.001);
        expect(at.x + at.width * (focus.x ?? 0.5)).toBeGreaterThan(width * 0.49);
      }
    }
  });
});

describe("a mat's inks", () => {
  const contrastWithWhite = (colour: number): number => 1.05 / (luminanceOf(colour) + 0.05);

  it("keeps small white text readable on every hue", () => {
    for (let hue = 0; hue < 360; hue += 15) {
      for (const mood of ["bright", "brooding"] as const) {
        expect(contrastWithWhite(inksOf(hue, 0.75, mood).ground), `${mood} ${hue}`).toBeGreaterThan(6);
      }
    }
  });

  const flat = (r: number, g: number, b: number): Uint8ClampedArray =>
    new Uint8ClampedArray(Array.from({ length: 64 }, () => [r, g, b, 255]).flat());

  it("takes a picture's hue, and a slate for a gray one", () => {
    expect(dominantHue(flat(30, 60, 200), 8)!.hue).toBeGreaterThan(200);
    expect(dominantHue(flat(30, 60, 200), 8)!.hue).toBeLessThan(250);
    expect(dominantHue(flat(90, 92, 94), 8)).toBeNull();
    const slate = matColoursOf(null, "brooding").ground;
    expect(slate & 255).toBeGreaterThan(slate >> 16);
  });
});
