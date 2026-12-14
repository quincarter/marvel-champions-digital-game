/**
 * The pure rules behind a sideways swipe that steps to the next or previous item (#1498: the card view steps through the
 * hand it was opened from). A swipe is decided in two parts: the axis, once, the first time the finger has moved past
 * the slop (a vertical drag scrolls the text and never steps, however far it drifts sideways later), then, at the lift,
 * whether the sideways travel was far or fast enough to count.
 */
import { dragAxisOf, type DragAxis } from "./drag-axis.js";
import { TAP_SLOP_PX } from "./press-arm.js";

/** A sideways swipe this long (px) steps at any speed. */
export const SWIPE_STEP_MIN_PX = 56;
/** A flick at least this fast (px per ms) and `SWIPE_FLICK_MIN_PX` long steps too. */
export const SWIPE_FLICK_SPEED = 0.45;
export const SWIPE_FLICK_MIN_PX = 28;

/**
 * The axis a move of (`dx`, `dy`) from the press locks, or null while it is still a press: the app's one axis rule
 * (`view/drag-axis.ts`), from the moment the finger leaves the tap slop, past which no press can fire anyway.
 */
export function swipeAxisOf(dx: number, dy: number): DragAxis | null {
  return dragAxisOf(dx, dy, TAP_SLOP_PX);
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
