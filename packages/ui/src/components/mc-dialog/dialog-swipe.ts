/**
 * The numbers behind the dialog's grab handle (the old pop-up sheet's, kept): what a downward drag of the handle means
 * when the finger lifts.
 */

/** A drag that has not moved this far (px) is a tap on the handle, not a drag. */
export const SWIPE_SLOP = 8;
/** The share of the box's height a drag must pass to dismiss it. */
export const DISMISS_SHARE = 0.25;
/** A flick at least this fast (px per ms), past `FLICK_MIN_DISTANCE`, dismisses at any distance. */
export const FLICK_SPEED = 0.6;
export const FLICK_MIN_DISTANCE = 24;

export type SwipeOutcome = "dismiss" | "snap";

/** What a downward drag of `dy` px that lifted at `velocity` (px per ms, downward positive) does to a box `boxHeight` tall. */
export function swipeOutcome(options: {
  readonly dy: number;
  readonly boxHeight: number;
  readonly velocity: number;
}): SwipeOutcome {
  const { dy, boxHeight, velocity } = options;
  if (dy <= 0) return "snap";
  if (dy >= boxHeight * DISMISS_SHARE) return "dismiss";
  if (velocity >= FLICK_SPEED && dy >= FLICK_MIN_DISTANCE) return "dismiss";
  return "snap";
}
