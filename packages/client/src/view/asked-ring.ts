/**
 * What the decision scene remembers of its ring, as `question-ring.ts` does for the table's own questions: whether the
 * question placed it or the player did, where the player had it when the question stepped aside for a look at the table,
 * and which press came too soon to be meant for what the ring is on now.
 */

import type { ChoiceFocusTarget } from "./choice-focus.js";
import { INLINE_ARM_MS } from "./villain-walkthrough.js";

/** What a press of A or Enter is for: the ring's stop, nothing at all, or what it means with no stop in focus. */
export type AskedPress = "stop" | "none" | "unfocused";

export class AskedRing {
  /** When the question itself put the ring where it is; null once the player has moved it or pressed. */
  #placedAt: number | null = null;
  /** That ring came with the press that picked the controller up, which may be still to be read. */
  #pickedUp = false;
  #peeking = false;
  #before: ChoiceFocusTarget | null = null;
  /** When a press that could answer the question, doubled, was made to end the look. */
  #pressedBackAt = -Infinity;
  /** When that press brought the question back: doubled, it is not for it. */
  #backAt = -Infinity;
  /** When a press of A closed what was over the question: a second A is not for it, where B is free. */
  #uncoveredAt = -Infinity;

  /** A new question. */
  reset(): void {
    this.stepped();
    this.#peeking = false;
    this.#pressedBackAt = -Infinity;
    this.#before = null;
  }

  /** True while the ring is where the question put it: nothing for B to let go of. */
  get placed(): boolean {
    return this.#placedAt !== null;
  }

  /** The question puts the ring on a stop, or takes it away with `null`. */
  place(now: number | null): void {
    this.#placedAt = now;
    this.#pickedUp = false;
  }

  /** The ring just placed is there because a controller was picked up. */
  pickedUp(): void {
    this.#pickedUp = this.placed;
  }

  /** What covered the question went. `activatedAt`: the last press of A there, or anywhere. */
  uncovered(activatedAt: number, now: number): void {
    if (now - activatedAt >= INLINE_ARM_MS) return;
    if (this.placed) this.place(now);
    else this.#uncoveredAt = now;
  }

  /** The question stepped aside to its banner, with the ring on `focus`, one of its own stops or nothing. */
  peeked(focus: ChoiceFocusTarget | null): void {
    this.#peeking = true;
    if (focus) this.#before = this.placed ? null : focus;
  }

  /** The player went back with A, B, Enter or Escape: View and a click are never doubled into an answer. */
  pressedBack(now: number): void {
    this.#pressedBackAt = now;
  }

  /** The question is drawn again: the stop the player had been on. */
  back(now: number): ChoiceFocusTarget | null {
    const before = this.#before;
    // The banner may be drawn again in between, as the log beside it shuts.
    if (this.#peeking && now - this.#pressedBackAt < INLINE_ARM_MS) this.#backAt = now;
    this.#peeking = false;
    this.#pressedBackAt = -Infinity;
    this.#before = null;
    return before;
  }

  /** The player moved the ring. */
  stepped(): void {
    this.place(null);
    this.#backAt = -Infinity;
    this.#uncoveredAt = -Infinity;
  }

  /** True just after a press brought the question back: a doubled B on the banner is not for the question either. */
  justBack(now: number): boolean {
    return now - this.#backAt < INLINE_ARM_MS;
  }

  /** A press of A or Enter at `now`. */
  press(now: number): AskedPress {
    const soon = now - (this.#placedAt ?? Math.max(this.#backAt, this.#uncoveredAt)) < INLINE_ARM_MS;
    if (soon && !this.#pickedUp) return "none";
    this.stepped();
    return soon ? "unfocused" : "stop";
  }
}
