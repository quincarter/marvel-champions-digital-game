/**
 * The pure rules behind a sideways swipe that steps to the next or previous item (#1498: the card view steps through the
 * hand it was opened from). A swipe is decided in two parts: the axis, once, the first time the finger has moved past
 * the slop (a vertical drag scrolls the text and never steps, however far it drifts sideways later), then, at the lift,
 * whether the sideways travel was far or fast enough to count.
 */

/** Movement under this (px) is still a press, not a swipe: the same slop a tap allows (`view/press-arm.ts`). */
export const SWIPE_AXIS_SLOP_PX = 10;
/** A sideways move must be this many times the vertical one to lock sideways: a loose thumb arc still counts. */
export const SWIPE_AXIS_RATIO = 1.2;
/** A sideways swipe this long (px) steps at any speed. */
export const SWIPE_STEP_MIN_PX = 56;
/** A flick at least this fast (px per ms) and `SWIPE_FLICK_MIN_PX` long steps too. */
export const SWIPE_FLICK_SPEED = 0.45;
export const SWIPE_FLICK_MIN_PX = 28;

export type SwipeAxis = "horizontal" | "vertical";

/** The axis a move of (`dx`, `dy`) from the press locks, or null while it is still inside the slop. */
export function swipeAxisOf(dx: number, dy: number): SwipeAxis | null {
  if (Math.hypot(dx, dy) <= SWIPE_AXIS_SLOP_PX) return null;
  return Math.abs(dx) >= Math.abs(dy) * SWIPE_AXIS_RATIO ? "horizontal" : "vertical";
}

/**
 * The step a sideways swipe lifted after `dx` px in `ms` makes: 1 (the next item: the finger went left, pulling the next
 * one in from the right), -1 (the previous one) or 0 (too short and too slow: it springs back).
 */
export function swipeStepOf(dx: number, ms: number): -1 | 0 | 1 {
  const distance = Math.abs(dx);
  const speed = ms > 0 ? distance / ms : 0;
  const far = distance >= SWIPE_STEP_MIN_PX;
  const flick = distance >= SWIPE_FLICK_MIN_PX && speed >= SWIPE_FLICK_SPEED;
  if (!far && !flick) return 0;
  return dx < 0 ? 1 : -1;
}
