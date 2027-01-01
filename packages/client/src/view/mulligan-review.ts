/**
 * The wait after a mulligan (#1827): the new hand stays until the player presses Continue. This screen's alone: the
 * engine has already moved on, so an online room's other machines are never held up, and only an answer given here
 * asks for it (a watcher, a replay or a dev fixture resolves its mulligan some other way). Pure.
 */

import type { InstanceId, PlayerId } from "@mc/engine";

/** The mulligan this device has just answered, as it stood when the answer left. */
export interface AnsweredMulligan {
  readonly choiceId: string;
  readonly playerId: PlayerId;
  readonly hand: readonly InstanceId[];
  /** The cards let go of: one drawn straight back after a reshuffle is new again. */
  readonly swapped: readonly string[];
}

export interface MulliganReview {
  readonly playerId: PlayerId;
  readonly drawn: readonly InstanceId[];
}

/** What there is to read once the mulligan has resolved, or null when nothing was drawn. */
export function mulliganReviewOf(answered: AnsweredMulligan, hand: readonly InstanceId[]): MulliganReview | null {
  const before = new Set(answered.hand);
  const swapped = new Set(answered.swapped);
  const drawn = hand.filter((id) => !before.has(id) || swapped.has(id));
  return drawn.length > 0 ? { playerId: answered.playerId, drawn } : null;
}

/** How long Continue is up before a press counts: a double click on "Mulligan" must not also pass the wait. */
export const CONTINUE_ARM_MS = 350;

export const continueArmed = (shownAt: number | null, now: number): boolean =>
  shownAt !== null && now - shownAt >= CONTINUE_ARM_MS;
