import { expect, it } from "vitest";
import { wipeClip } from "./mat-peek.js";

it("keeps the old mat on the left while the new one wipes in from the right edge", () => {
  const mat = { x: 100, y: 200, width: 800, height: 400 };
  const view = { width: 1000, height: 800 };
  expect(wipeClip(mat, view, 0)).toBe("inset(25.000% 10.000% 25.000% 10.000%)");
  expect(wipeClip(mat, view, 0.5)).toBe("inset(25.000% 50.000% 25.000% 10.000%)");
  expect(wipeClip(mat, view, 1)).toBe("inset(25.000% 90.000% 25.000% 10.000%)");
});
