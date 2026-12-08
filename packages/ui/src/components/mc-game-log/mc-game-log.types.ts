/** Whose beat a line was: the rule down its left edge. */
export type GameLogVoice = "player" | "villain" | "scenario" | "win" | "loss";

/** A status a line gave or took off, as a chip; `spent` once it has been used up (struck through and faded). */
export interface GameLogTag {
  readonly status: string;
  readonly spent: boolean;
}

/**
 * A card name inside a line: `text.slice(start, end)` names `cardId` (shown as `face` when that is not its default). The
 * log draws it as a link: the mouse over it raises the card hover events, and a tap, a click, a right-click or a hold
 * raises Inspect (`shared/card-events.ts`).
 */
export interface GameLogCard {
  readonly start: number;
  readonly end: number;
  readonly cardId: string;
  readonly face?: unknown;
}

/** One line of the log, as the client's `view/log-lines.ts` words it. */
export interface GameLogLine {
  readonly id: string;
  /** The beat reference over the line ("R3.5"). */
  readonly ref: string;
  readonly text: string;
  readonly voice: GameLogVoice;
  readonly tags: readonly GameLogTag[];
  /** The card names `text` prints, in order and not overlapping; absent for a line that names none. */
  readonly cards?: readonly GameLogCard[];
}
