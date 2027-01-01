/**
 * The wait after a mulligan (#1827): the new hand stays until the player presses Continue. This screen's alone: the
 * engine has already moved on, and only an answer given here asks for it (a watcher, a replay or a dev fixture
 * resolves its mulligan some other way). An online room's other machines play on meanwhile, up to the first answer
 * they need from this seat, which Continue then says (`scenes/setup-deal.ts`). Pure.
 */

import type { GameEvent, InstanceId, PlayerId } from "@mc/engine";

/** The mulligan this device has just answered, as it stood when the answer left. */
export interface AnsweredMulligan {
  readonly choiceId: string;
  readonly playerId: PlayerId;
  /** The commands run before the answer. */
  readonly version: number;
}

export interface MulliganReview {
  readonly playerId: PlayerId;
  readonly drawn: readonly InstanceId[];
}

/**
 * The cards this mulligan's own draw put in hand, or null when `events` do not hold it. The draw comes before the step
 * moves off this player (`flow.ts` `afterMulliganChoice`); the same command can go on to step 16's Setup abilities,
 * whose cards (Captain America's Shield) no mulligan drew (RRG 1.8 Appendix II, p. 51).
 */
function ownDraw(playerId: PlayerId, events: readonly GameEvent[]): readonly InstanceId[] | null {
  const drawn: InstanceId[] = [];
  for (const event of events) {
    if (event.type === "cardDrawn" && event.playerId === playerId) drawn.push(event.instanceId);
    else if (
      event.type === "stepChanged" &&
      event.from.kind === "mulligan" &&
      event.from.remainingPlayerIds.includes(playerId) &&
      !(event.to.kind === "mulligan" && event.to.remainingPlayerIds.includes(playerId))
    ) {
      return drawn;
    }
  }
  return null;
}

/**
 * What there is to read once the mulligan has resolved, or null when nothing was drawn. `commands` are the events of
 * each command run from the answer on; one of them is the mulligan's.
 */
export function mulliganReviewOf(
  answered: AnsweredMulligan,
  hand: readonly InstanceId[],
  commands: readonly (readonly GameEvent[])[],
): MulliganReview | null {
  let own: readonly InstanceId[] | null = null;
  for (const events of commands) if ((own = ownDraw(answered.playerId, events))) break;
  const held = new Set(hand);
  const drawn = (own ?? []).filter((id) => held.has(id));
  return drawn.length > 0 ? { playerId: answered.playerId, drawn } : null;
}

/** How long Continue is up before a press counts: a double click on "Mulligan" must not also pass the wait. */
export const CONTINUE_ARM_MS = 350;

export const continueArmed = (shownAt: number | null, now: number): boolean =>
  shownAt !== null && now - shownAt >= CONTINUE_ARM_MS;
