import { describe, expect, it } from "vitest";
import { artCutOf, BACK_CUT } from "./art-window.js";
import { MAIN_SCHEME_ART, SIDE_SCHEME_ART } from "./loose-scheme-tiles.js";

/** What a 1x1 box shows of a scan `width` by `height`, as shares of the scan. */
function shown(type: Parameters<typeof artCutOf>[0], width: number, height: number) {
  const { x, y, zoom = 1 } = artCutOf(type);
  const scale = zoom / Math.min(width, height);
  const [w, h] = [width * scale, height * scale];
  return {
    left: (x * (w - 1)) / w,
    right: (x * (w - 1) + 1) / w,
    top: (y * (h - 1)) / h,
    bottom: (y * (h - 1) + 1) / h,
  };
}

describe("a card's picture cut square", () => {
  it.each([
    ["main_scheme", MAIN_SCHEME_ART],
    ["side_scheme", SIDE_SCHEME_ART],
    ["player_side_scheme", SIDE_SCHEME_ART],
  ] as const)("keeps to the art of a %s, which is printed sideways", (type, art) => {
    const cut = shown(type, 88, 63);
    expect(cut.left).toBeGreaterThanOrEqual(art.x - 0.001);
    expect(cut.right).toBeLessThanOrEqual(art.x + art.width + 0.001);
    expect(cut.top).toBeGreaterThanOrEqual(art.y - 0.001);
    expect(cut.bottom).toBeLessThanOrEqual(art.y + art.height + 0.001);
  });

  it("shows a card's back whole across, from its middle", () => {
    expect(BACK_CUT).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  });

  it("cuts an upright card where the drawing does", () => {
    const cut = shown("villain", 63, 88);
    expect(cut.left).toBeCloseTo(0.297, 2);
    expect(cut.top).toBeCloseTo(0.12, 2);
  });
});
