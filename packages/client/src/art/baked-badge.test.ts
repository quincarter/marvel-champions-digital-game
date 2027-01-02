import { afterEach, describe, expect, it, vi } from "vitest";
import { shrunk } from "./baked-badge.js";

interface Step {
  readonly from: readonly [width: number, height: number];
  readonly to: readonly [width: number, height: number];
  readonly quality: string;
}

/** Runs `shrunk` on canvases that only write down each draw. */
function stepsOf(crop: readonly [number, number], size: readonly [number, number]): readonly Step[] {
  const steps: Step[] = [];
  vi.stubGlobal("document", {
    createElement: () => {
      const canvas = { width: 0, height: 0, getContext: () => context };
      const context = {
        imageSmoothingQuality: "low",
        drawImage: (source: { width: number; height: number }, ...at: number[]) =>
          steps.push({
            from: at.length === 8 ? [at[2]!, at[3]!] : [source.width, source.height],
            to: [at.at(-2)!, at.at(-1)!],
            quality: context.imageSmoothingQuality,
          }),
      };
      return canvas;
    },
  });
  const rect = { x: 0, y: 0, width: crop[0], height: crop[1] };
  shrunk({} as CanvasImageSource, rect, { width: size[0], height: size[1] });
  return steps;
}

afterEach(() => vi.unstubAllGlobals());

describe("shrunk", () => {
  // WebKitGTK (the Linux app) sharpens under "high" and on uneven steps, which turns line art into speckle. The browser
  // tests run in Chrome, which forgives both, so the steps themselves are checked here.
  it.each([
    [
      [900, 900],
      [64, 64],
    ],
    [
      [429, 429],
      [160, 160],
    ],
    [
      [1071, 1071],
      [47, 47],
    ],
    [
      [1488, 2000],
      [310, 417],
    ],
  ] as const)("takes %j to %j in exact halves, after a first step of under 2:1, never at high", (crop, size) => {
    const [first, ...halves] = stepsOf(crop, size);
    expect(first!.from).toEqual(crop);
    for (const side of [0, 1] as const) {
      expect(first!.to[side]).toBeLessThanOrEqual(crop[side]);
      expect(crop[side] / first!.to[side]).toBeLessThan(2.02);
    }
    for (const { from, to } of halves) expect(from).toEqual([to[0] * 2, to[1] * 2]);
    expect((halves.at(-1) ?? first!).to).toEqual(size);
    for (const { quality } of [first!, ...halves]) expect(quality).toBe("medium");
  });

  it("never makes a copy larger than the crop", () => {
    expect(stepsOf([233, 233], [475, 475]).map((step) => step.to)).toEqual([[233, 233]]);
  });
});
