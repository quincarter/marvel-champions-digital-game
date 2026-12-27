import { describe, expect, it } from "vitest";
import type { TableSide } from "./layout.js";
import type { FormStyle } from "./loose-motion-special.js";
import { pictureStrips } from "./side-panel-layout.js";
import { AT_REST, formPose, posedStrip, SIDE_SWAP_MS } from "./side-picture.js";

const side: TableSide = {
  rect: { x: 40, y: 60, width: 300, height: 700 },
  info: { x: 54, y: 560, width: 220, height: 190 },
  lean: { edge: "right", by: 40 },
};
const strips = pictureStrips(side);
const STYLES: readonly FormStyle[] = ["flip", "grow", "shrink", "solid", "phase", "energy"];

describe("a side's own picture through a change of form", () => {
  it("begins and ends where it was drawn", () => {
    for (const style of STYLES)
      for (const t of [-50, 0, 2000]) {
        const pose = formPose(style, t, side.rect, -1);
        expect(pose, `${style} at ${t}`).toMatchObject({ scale: 1, alpha: 1 });
        expect(Math.abs(pose.dx) + Math.abs(pose.dy)).toBe(0);
        for (const strip of strips) expect(posedStrip(strip, side.rect, side.info.y, pose)).toEqual(strip);
      }
  });

  it("never leaves its own side of the table", () => {
    for (const style of STYLES)
      for (let t = 0; t <= 1100; t += 20)
        for (const strip of strips) {
          const shown = posedStrip(strip, side.rect, side.info.y, formPose(style, t, side.rect, -1));
          if (!shown) continue;
          expect(shown.x).toBeGreaterThanOrEqual(strip.x);
          expect(shown.x + shown.width).toBeLessThanOrEqual(strip.x + strip.width + 0.01);
          expect(shown.y).toBeGreaterThanOrEqual(strip.y);
          expect(shown.y + shown.height).toBeLessThanOrEqual(strip.y + strip.height + 0.01);
        }
  });

  it("is off the table as one face takes the other's place, whichever edge it leaves by", () => {
    for (const away of [-1, 1] as const) {
      const pose = formPose("flip", SIDE_SWAP_MS, side.rect, away);
      expect(Math.sign(pose.dx)).toBe(away);
      for (const strip of strips) expect(posedStrip(strip, side.rect, side.info.y, pose)).toBeNull();
    }
  });

  it("stands a tiny hero over the name and the stats", () => {
    const pose = { ...AT_REST, scale: 0.07 };
    const shown = strips.flatMap((strip) => posedStrip(strip, side.rect, side.info.y, pose) ?? []);
    expect(shown.length).toBeGreaterThan(0);
    const above = shown.filter((at) => at.y < side.info.y);
    expect(above.length).toBeGreaterThan(shown.length / 2);
  });
});
