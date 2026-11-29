import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What every Aftermath element says to the scene: one `mc-aftermath` event whose `detail` is an `AftermathEvent`. A feature's own
 * events share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`).
 *
 * - `pick` / `decline`: a hero takes one card of its column (by seat and card), or keeps none. Local until the commit.
 * - `commit`: the bar's one button while a question is open ("Each hero takes one", "Confirm picks" or "Confirm"): the scene knows
 *   which of the batch commit and the one-seat-at-a-time confirm it is.
 * - `next`: the bar's forward button on the summary ("On to issue #3", "To the finale"), and the comic's last step.
 * - `comic`: the comic summary's Next and Back steps.
 * - `aspect` / `search`: the collection picker's aspect chip and its field's text (after its typing pause).
 * - `inspect`: a hold on a card (or the route's Inspect). `retry`: after a failed fold. `back`: out of a failed fold.
 */
export const AFTERMATH_EVENT = "mc-aftermath";

export type AftermathEvent =
  | { readonly type: "pick"; readonly seat: number; readonly cardId: string }
  | { readonly type: "decline"; readonly seat: number }
  | { readonly type: "commit" }
  | { readonly type: "next" }
  | { readonly type: "comic"; readonly step: string }
  | { readonly type: "aspect"; readonly aspect: string }
  | { readonly type: "search"; readonly value: string }
  | { readonly type: "inspect"; readonly cardId: string }
  | { readonly type: "retry" }
  | { readonly type: "back" };

declare global {
  interface FeatureEvents {
    [AFTERMATH_EVENT]: AftermathEvent;
  }
}

/** One option row of a hero's column. */
export interface AftermathOptionModel {
  readonly seat: number;
  readonly cardId: string;
  readonly stop: string;
  readonly picture: PictureSource | null;
  readonly name: string;
  /** The effect line, with "Cost 2 ·" before it where the choice has a price. */
  readonly effect: string;
  /** "Yours" on the card this hero picked; null otherwise. */
  readonly yours: string | null;
  /** "With Groot" on a card another hero took; null otherwise. */
  readonly taken: string | null;
  /** The column is still open and the card is free. */
  readonly pickable: boolean;
}

export interface AftermathColumnModel {
  readonly seat: number;
  readonly name: string;
  /** "Choosing now", "Confirmed", "Waiting"... */
  readonly heading: string;
  /** What a dealt-per-seat column says until the engine reaches its turn; null otherwise. */
  readonly waiting: string | null;
  readonly options: readonly AftermathOptionModel[];
  /** The dashed "Keep none" row; null when the choice is not optional or the column is confirmed. */
  readonly decline: {
    readonly stop: string;
    readonly label: string;
    readonly chosen: boolean;
    /** A confirmed column still shows its choice, but cannot change it. */
    readonly pressable: boolean;
  } | null;
}

export interface AftermathSeatStatusModel {
  readonly seat: number;
  readonly text: string;
  readonly tone: "current" | "confirmed" | "waiting";
}

export interface AftermathPickerCellModel {
  readonly cardId: string;
  readonly stop: string;
  readonly picture: PictureSource | null;
  readonly name: string;
  readonly selected: boolean;
}

export interface AftermathPickerChipModel {
  readonly aspect: string;
  readonly label: string;
  readonly stop: string;
  readonly selected: boolean;
}

/** MC27 p. 22's node 9: a search and aspect chips over a grid of cards from the whole collection. */
export interface AftermathPickerModel {
  readonly seats: readonly AftermathSeatStatusModel[];
  /** Null once the current seat is confirmed (there is nothing left to search for). */
  readonly search: { readonly value: string; readonly placeholder: string; readonly clearLabel: string } | null;
  readonly chips: readonly AftermathPickerChipModel[];
  readonly cells: readonly AftermathPickerCellModel[];
  /** "No cards match this search."; null with cells. */
  readonly none: string | null;
  readonly label: string;
}

export interface AftermathBubbleModel {
  readonly speaker: string | null;
  readonly text: string;
}

export interface AftermathStoryModel {
  readonly picture: PictureSource | null;
  /** The art's note while there is no picture ("Panel art: ..."). */
  readonly note: string;
  readonly bubble: AftermathBubbleModel | null;
}

export interface AftermathBarModel {
  /** The line at the bar's left (wide only); null for none. */
  readonly note: string | null;
  readonly label: string;
  readonly stop: string;
  readonly enabled: boolean;
  readonly reason: string | null;
  readonly glyph: HintGlyph | null;
  /** The press says `commit` for a question and `next` for the summary. */
  readonly action: "commit" | "next";
}

export interface AftermathStampModel {
  /** "Issue #2 · Won". */
  readonly won: string;
  /** "LOGGED · 3 DELAY COUNTERS" on the summary; null otherwise. */
  readonly logged: string | null;
}

export interface AftermathComicLineModel {
  readonly speaker: string | null;
  readonly text: string;
}

/** The comic summary of a page-based box: the page's panel, its words, the fold's own log tags and the step controls. */
export interface AftermathComicModel {
  readonly kicker: string;
  readonly title: string;
  readonly counter: string;
  readonly credit: string | null;
  readonly page: {
    readonly picture: PictureSource | null;
    readonly width: number;
    readonly height: number;
    /** The region of the page this beat shows, in page pixels. */
    readonly region: { readonly x: number; readonly y: number; readonly w: number; readonly h: number };
  };
  readonly caption: string | null;
  readonly lines: readonly AftermathComicLineModel[];
  readonly tags: readonly { readonly text: string; readonly each: boolean }[];
  readonly won: string;
  readonly dots: { readonly total: number; readonly current: number };
  readonly back: { readonly label: string } | null;
  readonly next: { readonly label: string; readonly glyph: HintGlyph | null };
}
