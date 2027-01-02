import { describe, expect, it } from "vitest";
import { averagedSquare } from "./area-average.js";

/** A square of opaque grays, one number for each pixel. */
const grays = (values: readonly number[]): Uint8ClampedArray =>
  new Uint8ClampedArray(values.flatMap((value) => [value, value, value, 255]));
const redOf = (pixels: Uint8ClampedArray): number[] => [...pixels].filter((_, index) => index % 4 === 0);

describe("averagedSquare", () => {
  it("counts every pixel, where sampling a few would turn fine lines into speckle", () => {
    // One-pixel stripes, shrunk 8 to 2: every pixel of the copy covers as much black as white.
    const stripes = grays(Array.from({ length: 64 }, (_, index) => (index % 2 === 0 ? 0 : 200)));
    expect(redOf(averagedSquare(stripes, 8, 2))).toEqual([100, 100, 100, 100]);
  });

  it("shares a pixel that two pixels of the copy both cover", () => {
    // 3 to 2: the middle column is half in each.
    const columns = grays([0, 90, 240, 0, 90, 240, 0, 90, 240]);
    expect(redOf(averagedSquare(columns, 3, 2))).toEqual([30, 190, 30, 190]);
  });

  it("leaves a clear pixel's color out", () => {
    const pixels = new Uint8ClampedArray([200, 0, 0, 255, 0, 255, 0, 0, 200, 0, 0, 255, 0, 255, 0, 0]);
    expect([...averagedSquare(pixels, 2, 1)]).toEqual([200, 0, 0, 128]);
  });
});
