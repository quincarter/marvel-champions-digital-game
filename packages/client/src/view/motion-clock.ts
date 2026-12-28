/**
 * The clock a card's motion runs on (#659): it starts at 0 on the first frame it is ticked, and no one frame moves it
 * on by more than the cap, so a long frame on a slow phone holds the motion for a moment and never skips any of it.
 * At 20 frames a second and better it reads as the wall clock does.
 */

/** The most one frame moves the clock, in ms. */
export const MOTION_STEP_CAP_MS = 50;

export class MotionClock {
  readonly #cap: number;
  #last: number | null;
  #at = 0;

  /** `from` and no cap: the wall clock, running since `from`. */
  constructor(cap: number = MOTION_STEP_CAP_MS, from: number | null = null) {
    this.#cap = cap;
    this.#last = from;
  }

  /** How far in, as of the last tick. */
  get at(): number {
    return this.#at;
  }

  /** A frame at `now` (the scene's time); where the motion is in it. */
  tick(now: number): number {
    if (this.#last !== null) this.#at += Math.max(0, Math.min(this.#cap, now - this.#last));
    this.#last = now;
    return this.#at;
  }
}
