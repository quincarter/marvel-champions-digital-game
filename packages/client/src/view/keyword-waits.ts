/**
 * Keywords waiting for a reveal to finish, and when the log says so (issue #1827).
 *
 * A wait is mentioned only if something else happens before the keyword's turn comes: it is held back and put in front
 * of the next line. If the reveal finishes first, it is never said. One line for each keyword and card being revealed:
 * two attacks, or two characters, waiting on one card would print the same sentence twice.
 */
import type { GameEvent } from "@mc/engine";

export type KeywordWait = Omit<Extract<GameEvent, { type: "keywordWaits" }>, "type"> & {
  /** Its line has been written; kept until the reveal is over, so the same sentence is not written again. */
  readonly said?: true;
};

const sameSentence = (a: KeywordWait, b: KeywordWait): boolean =>
  a.keyword === b.keyword && a.revealInstanceId === b.revealInstanceId;

/** The waits as they stand once `event` has been read. */
export function keywordWaitsAfter(waits: readonly KeywordWait[], event: GameEvent): readonly KeywordWait[] {
  if (event.type === "keywordWaits") {
    const { type: _type, ...wait } = event;
    // Told again when a reveal inside another hands it outward: the newer card is the one it waits for.
    const others = waits.filter((w) => w.said || w.keyword !== wait.keyword || w.instanceId !== wait.instanceId);
    return others.some((w) => sameSentence(w, wait)) ? others : [...others, wait];
  }
  if (event.type === "keywordWaitsOver") {
    return waits.filter((w) => w.revealInstanceId !== event.revealInstanceId);
  }
  // No reveal outlasts a round, so a wait left behind (a game that ended mid-reveal) goes with it.
  return event.type === "roundStarted" ? [] : waits;
}

/** A line is about to be written: the waits to say in front of it, and the list with them marked as said. */
export function waitsToSay(waits: readonly KeywordWait[]): {
  readonly due: readonly KeywordWait[];
  readonly waits: readonly KeywordWait[];
} {
  const due = waits.filter((w) => !w.said);
  return due.length === 0 ? { due, waits } : { due, waits: waits.map((w) => ({ ...w, said: true as const })) };
}
