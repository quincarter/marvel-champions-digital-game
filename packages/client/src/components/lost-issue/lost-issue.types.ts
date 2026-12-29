import type { ControlGlyph, PictureSource } from "@mc/ui";

/**
 * What the lost issue over the table says to its scene: `again` plays the issue once more on a new shuffle (or goes back
 * to Campaign Setup), `same-hands` on the lost game's own deal, `edit-decks`, `map` and `saga` open those screens, and
 * `result` opens Game over, with the replay and what ended it.
 */
export const LOST_ISSUE_EVENT = "mc-lost-issue";

export type LostIssueEvent = {
  readonly type: "again" | "same-hands" | "edit-decks" | "map" | "saga" | "result";
};

declare global {
  interface FeatureEvents {
    [LOST_ISSUE_EVENT]: LostIssueEvent;
  }
}

export interface LostIssueButton {
  /** What it says, and its focus stop. */
  readonly type: LostIssueEvent["type"];
  readonly label: string;
}

export interface LostIssueModel {
  /** The villain looking through the tear. */
  readonly picture: PictureSource;
  readonly speaker: string;
  /** The villain's line; empty for a box that has none. */
  readonly taunt: string;
  readonly headline: string;
  /** What the log kept. */
  readonly kept: string;
  /** What happens next; a small phone leaves it out. */
  readonly next: string;
  /** The cards this game struck from the campaign, one line each. */
  readonly gone: readonly string[];
  readonly primary: LostIssueButton;
  /** Start, on the big button, while a controller is in use. */
  readonly glyph: ControlGlyph | undefined;
  /** The two buttons under the big one. */
  readonly pair: readonly LostIssueButton[];
  /** The quiet row at the foot. */
  readonly more: readonly LostIssueButton[];
}
