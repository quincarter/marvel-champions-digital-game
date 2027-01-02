/**
 * What the Board remembers of its focus ring around the questions the table itself asks (a payment, who attacks, an
 * enemy): where the ring was before one, for its end to give back, and when the ring last moved with no press, so the
 * second of two quick presses is not for the stop it has moved to. Where the ring goes instead is `questionStartFocus`.
 */

import type { InstanceId } from "@mc/engine";
import { sameTarget, type FocusTarget } from "./focus.js";
import { INLINE_ARM_MS } from "./villain-walkthrough.js";

/** The ring's stop, and the hand card it was put on that lies in the fan until the player moves (`#handResting`). */
export interface RingPlace {
  readonly focus: FocusTarget | null;
  readonly resting: InstanceId | null;
}

export class QuestionRing {
  /** Where the ring was as the question came up; undefined while nothing is asked. */
  #before: RingPlace | undefined = undefined;
  #otherwise: FocusTarget | null = null;
  #moved: { readonly target: FocusTarget; readonly at: number; readonly back?: boolean } | null = null;
  #returned = false;
  #backingOut = false;

  /** A new board or a new turn: nothing is owed a ring. */
  reset(): void {
    this.#before = undefined;
    this.#otherwise = null;
    this.#moved = null;
    this.#returned = false;
    this.#backingOut = false;
  }

  /** Before each draw, with the ring where it is. The place to give it back to once nothing is asked, else null. */
  follow(asking: boolean, at: RingPlace, now: number): RingPlace | null {
    const before = this.#before;
    if (asking) {
      this.#before ??= at;
      this.#otherwise = null;
      this.#backingOut = false;
      return null;
    }
    this.#before = undefined;
    const backedOut = this.#backingOut;
    this.#backingOut = false;
    if (!before?.focus) return null;
    if (!sameTarget(before.focus, at.focus)) {
      this.#moved = backedOut ? null : { target: before.focus, at: now, back: true };
      this.#otherwise = at.focus;
      this.#returned = true;
    }
    return before;
  }

  /**
   * Where the ring stays when the stop it was given back to goes: on the enemy, once Attack is used. Kept over draws,
   * since the table is drawn once more before the attack is answered, until the ring moves again.
   */
  get otherwise(): FocusTarget | null {
    return this.#otherwise;
  }

  /** Whether this draw gave the ring back to another stop, which may be scrolled out of view. Read once. */
  takeReturned(): boolean {
    const returned = this.#returned;
    this.#returned = false;
    return returned;
  }

  /** The ring went to `target` with no press. */
  moved(target: FocusTarget, now: number): void {
    this.#moved = { target, at: now };
    this.#otherwise = null;
  }

  /** B or Escape is taking the question back: an A or Enter after it is a press of its own, not that one doubled. */
  backingOut(): void {
    this.#backingOut = true;
  }

  /** What was asked over the table is answered: the wait for the stop the ring went to meanwhile starts now. */
  uncovered(now: number): void {
    if (this.#moved) this.#moved = { ...this.#moved, at: now };
  }

  /** The player moved it. */
  stepped(): void {
    this.#moved = null;
    this.#otherwise = null;
  }

  /**
   * True for a press too soon after the ring moved to `focus` by itself: it was meant for what was there before. A turn
   * played by keys runs faster than that, so a key is held off only from the stop a question gave the ring back to.
   */
  swallows(focus: FocusTarget, now: number, byKey = false): boolean {
    const moved = this.#moved;
    if (byKey && !moved?.back) return false;
    return moved !== null && sameTarget(focus, moved.target) && now - moved.at < INLINE_ARM_MS;
  }
}
