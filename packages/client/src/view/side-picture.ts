/** The picture of a character with a whole side of the table, moved in place: it swings, grows and shrinks there. */

import type { Rect } from "./layout.js";
import type { FormStyle } from "./loose-motion-special.js";
import { stopsAt } from "./loose-motion-curve.js";
import { clampedProgress } from "./motion-math.js";

/** `scale` is about where the character stands: the middle of the picture, at its `foot`. */
export interface PicturePose {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
  readonly alpha: number;
}

export const AT_REST: PicturePose = { dx: 0, dy: 0, scale: 1, alpha: 1 };

/** The old picture is gone and the new one is due: when a side's table is let go. */
export const SIDE_SWAP_MS = 230;
const SWING_IN_MS = 420;
/** A giant stands behind the shrinking picture sooner than it lands. */
export const SIDE_GROW_SWAP_MS = 300;

/** Where `x` across or `y` down the picture goes under `pose`. */
export const posedX = (region: Rect, pose: PicturePose, x: number): number => {
  const middle = region.x + region.width / 2;
  return middle + (x - middle) * pose.scale + pose.dx;
};
export const posedY = (foot: number, pose: PicturePose, y: number): number => foot + (y - foot) * pose.scale + pose.dy;

/**
 * What `strip` of the slanted picture shows under `pose`: never outside the strip, so a picture on the move stays on its
 * own side of the table. Null when none of it does.
 */
export function posedStrip(strip: Rect, region: Rect, foot: number, pose: PicturePose): Rect | null {
  const x = Math.max(strip.x, posedX(region, pose, strip.x));
  const y = Math.max(strip.y, posedY(foot, pose, region.y));
  const right = Math.min(strip.x + strip.width, posedX(region, pose, strip.x + strip.width));
  const bottom = Math.min(strip.y + strip.height, posedY(foot, pose, region.y + region.height));
  return right - x > 0.01 && bottom - y > 0.01 ? { x, y, width: right - x, height: bottom - y } : null;
}

/** The picture `t` ms into a change of form. `away`: which way is off the table, -1 for left. */
export function formPose(style: FormStyle, t: number, { width, height }: Rect, away: -1 | 1): PicturePose {
  if (t <= 0) return AT_REST;
  switch (style) {
    case "grow":
      return {
        ...AT_REST,
        dx: stopsAt(t, [
          [0, 0],
          [80, -4],
          [160, 5],
          [240, -5],
          [SIDE_GROW_SWAP_MS, 0],
        ]),
        scale: stopsAt(t, [
          [0, 1],
          [160, 0.94],
          [SIDE_GROW_SWAP_MS, 0.82],
          [440, 0.9],
          [500, 0.86],
          [610, 1.15],
          [670, 1.05],
          [760, 1.5],
          [860, 1.5],
          [1000, 1],
        ]),
      };
    case "shrink":
      return {
        ...AT_REST,
        dx: stopsAt(t, [
          [560, 0],
          [720, width * 0.25],
          [850, 0],
        ]),
        dy: stopsAt(t, [
          [560, 0],
          [640, -height * 0.3],
          [720, 0],
          [780, -height * 0.15],
          [850, 0],
        ]),
        scale: stopsAt(t, [
          [0, 1],
          [90, 1.06],
          [225, 0.5],
          [280, 0.58],
          [425, 0.2],
          [560, 0.07],
          [780, 0.1],
          [850, 0.08],
          [1000, 1],
        ]),
      };
    case "solid":
      return {
        ...AT_REST,
        scale: stopsAt(t, [
          [0, 1],
          [160, 1.35],
          [420, 1.35],
          [620, 1],
        ]),
      };
    case "phase":
      return {
        ...AT_REST,
        dx: stopsAt(t, [
          [0, 0],
          [210, -width * 0.08],
          [420, width * 0.08],
          [630, -width * 0.05],
          [840, 0],
        ]),
        alpha: stopsAt(t, [
          [0, 1],
          [210, 0.45],
          [350, 0.6],
          [500, 0.3],
          [1000, 1],
        ]),
      };
    default: {
      const out = clampedProgress(t, SIDE_SWAP_MS) ** 3;
      const back = (1 - clampedProgress(t - SIDE_SWAP_MS, SWING_IN_MS)) ** 3;
      return { ...AT_REST, dx: away * width * (t < SIDE_SWAP_MS ? out : back) };
    }
  }
}
