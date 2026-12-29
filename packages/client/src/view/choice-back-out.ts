/**
 * The way back out of a decision, as every sheet that puts one offers it: "Back out" of the play or ability that
 * asked (`view/back-out.ts`), or "Nevermind" on the end-of-turn discard (`view/end-turn-takeback.ts`).
 */
import type { PendingChoice, PlayerId } from "@mc/engine";
import { backOutTargetOf, type BackOutTrailEntry } from "./back-out.js";
import { choiceTakebackOf } from "./end-turn-takeback.js";

/** The target for the Board's own question: it is cancelled, with no command to rewind. */
export const LOCAL_BACK_OUT = -1;

export interface ChoiceBackOut {
  /** The command count to rewind to, or `LOCAL_BACK_OUT`. */
  readonly target: number;
  /** It takes back the end of the turn, and reads "Nevermind". */
  readonly nevermind: boolean;
}

export function choiceBackOutOf(input: {
  /** The Board's own question (`view/local-choice.ts`): a room's Undo setting does not apply to it. */
  readonly local: boolean;
  readonly trail: readonly BackOutTrailEntry[];
  readonly choice: PendingChoice;
  readonly perspectiveId: PlayerId | null;
  /** The room has Undo off, or the seat cannot rewind. */
  readonly noRewind: boolean;
}): ChoiceBackOut | null {
  const { local, trail, choice, perspectiveId, noRewind } = input;
  if (local) return { target: LOCAL_BACK_OUT, nevermind: false };
  if (!perspectiveId || noRewind) return null;
  const takeback = choice.playerId === perspectiveId ? choiceTakebackOf(trail, choice, perspectiveId) : null;
  if (takeback !== null) return { target: takeback, nevermind: true };
  const target = backOutTargetOf(trail, choice, perspectiveId);
  return target === null ? null : { target, nevermind: false };
}
