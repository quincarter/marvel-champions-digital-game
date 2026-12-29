/**
 * The arithmetic every timed Board motion shares: clamping "how far along is
 * this" into [0, 1], and interpolating between a from-value and a to-value.
 *
 * Nothing here is specific to one kind of motion — it is what `phase-wipe.ts`,
 * `status-motion.ts`, `hp-motion.ts`, `threat-motion.ts` and `motion.ts` all
 * reach for to recreate a motion already partway along after a redraw, since
 * every Board draw tears down and rebuilds the display list
 * (`scenes/board/motion.ts`'s own file comment).
 */

/**
 * 0 at `elapsedMs <= 0`, 1 at `elapsedMs >= durationMs`, linear between.
 * `durationMs <= 0` is always 1 (nothing to animate, already at the end).
 */
export function clampedProgress(elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0) return 1;
  if (elapsedMs <= 0) return 0;
  if (elapsedMs >= durationMs) return 1;
  return elapsedMs / durationMs;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Eased at both ends: slow off, slow to land. `t` runs from 0 to 1. */
export const easeBoth = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** The curve CSS calls `cubic-bezier(x1, y1, x2, y2)`: how far along the motion is when `t` of its time has passed. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const axis = (a: number, b: number, s: number): number =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (axis(x1, x2, mid) < t) low = mid;
      else high = mid;
    }
    return axis(y1, y2, (low + high) / 2);
  };
}
