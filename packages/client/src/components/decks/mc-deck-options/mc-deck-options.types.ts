import type { PictureSource } from "@mc/ui";

/** The one event the options sheet raises (composed, bubbling); it is in `GUARDED_EVENTS`. */
export const DECK_OPTIONS_EVENT = "mc-deck-options";

/** One button of the sheet: Play (or Add) is the red one, the rest sit in a grid. */
export interface DeckOptionButton {
  readonly id: string;
  readonly label: string;
  readonly primary: boolean;
  /** Off: dimmed, and a press says why (`reason`) instead of acting. */
  readonly enabled: boolean;
  readonly reason?: string;
  /** Delete, armed: it asks for its second press. */
  readonly selected?: boolean;
}

/** A deck's options as the sheet draws them: every word already translated, every state already decided. */
export interface DeckOptionsModel {
  readonly title: string;
  /** The deck's hero, aspects and card count, in one line. */
  readonly meta: string;
  readonly status: { readonly text: string; readonly problem: boolean };
  /** The hero's identity card, which the picture's hover popover and Inspect show. */
  readonly identityCardId: string;
  /** The identity printing the picture shows (issue #1186), for its hover. */
  readonly identityPrinting?: string;
  readonly picture: PictureSource | null;
  readonly buttons: readonly DeckOptionButton[];
  /** Delete's warning and why the last press did nothing. */
  readonly notes: readonly string[];
  readonly backLabel: string;
}

export type DeckOptionsEventDetail =
  | { readonly type: "action"; readonly id: string }
  | { readonly type: "unavailable"; readonly id: string }
  | { readonly type: "close" };

declare global {
  interface FeatureEvents {
    [DECK_OPTIONS_EVENT]: DeckOptionsEventDetail;
  }
}
