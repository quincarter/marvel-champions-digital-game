import { describe, expect, it } from "vitest";
import { pixelatedSizeOf } from "./pixelate.js";

describe("pixelatedSizeOf", () => {
  it("is a few cells across and as many down as keeps the crop's aspect, never fewer than one", () => {
    expect(pixelatedSizeOf({ crop: { x: 0, y: 0, w: 1000, h: 500 }, cells: 24 })).toEqual({ width: 24, height: 12 });
    expect(pixelatedSizeOf({ crop: { x: 0, y: 0, w: 1000, h: 1 }, cells: 24 })).toEqual({ width: 24, height: 1 });
  });
});
