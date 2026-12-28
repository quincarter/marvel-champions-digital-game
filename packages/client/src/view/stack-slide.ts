/** The time and place arithmetic of cards moving at once (`scenes/board/loose/group-motion.ts`). */

import type { Rect } from "./layout.js";
import { lerp } from "./motion-math.js";

/** `cubic-bezier(.3,.85,.3,1)`: the share of the way gone at share `t` of the time. */
export function swipeEase(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const at = (p: number, one: number, two: number): number =>
    3 * (1 - p) * (1 - p) * p * one + 3 * (1 - p) * p * p * two + p * p * p;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (at(mid, 0.3, 0.3) < t) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, 0.85, 1);
}

export function windowAt(from: Rect, to: Rect, share: number): Rect {
  return {
    x: lerp(from.x, to.x, share),
    y: lerp(from.y, to.y, share),
    width: lerp(from.width, to.width, share),
    height: lerp(from.height, to.height, share),
  };
}
