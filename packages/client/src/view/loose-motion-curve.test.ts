import { describe, expect, it } from "vitest";
import { stopsAt } from "./loose-motion-curve.js";

describe("a value read off stops", () => {
  it("runs straight between them, whether they count ms or shares of a way", () => {
    expect(
      stopsAt(150, [
        [100, 0],
        [200, 10],
      ]),
    ).toBe(5);
    expect(
      stopsAt(0.3, [
        [0, 1],
        [0.6, 2],
        [1, 1],
      ]),
    ).toBeCloseTo(1.5);
  });
});
