import type { HintGlyph, PictureSource } from "@mc/ui";
import type { CampaignMarkModel } from "../campaign/mc-campaign-mark/mc-campaign-mark.types.js";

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
 * - `room-answer`: the host of an online campaign presses "Answer for <hero>" on a seat whose player is away (a second press stops).
 *   `room-hand`: "Hand to…" on such a seat opens or closes its list of players; `room-give`: the host picks one from it.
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
  | { readonly type: "back" }
  | { readonly type: "room-answer"; readonly seat: number }
  | { readonly type: "room-hand"; readonly seat: number }
  | { readonly type: "room-give"; readonly seat: number; readonly participant: string };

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
  /** The deck's aspect, for the stripe over the name; none without one. */
  readonly aspect?: string;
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

/** One thing the issue logged. */
export interface AftermathRecapRowModel {
  readonly key: string;
  /** The whole line ("+3 units → Groot"). */
  readonly text: string;
  /** The number it opens with, drawn counting up before `rest`; null to draw `text`. */
  readonly count: { readonly sign: string; readonly value: number; readonly rest: string } | null;
  readonly mark: CampaignMarkModel;
  /** What it changes later; null when the rules say nothing more of it, or the next row says the same. */
  readonly next: string | null;
}

/** Everything one rulebook instruction logged, with the instruction as the reason. */
export interface AftermathRecapGroupModel {
  readonly key: string;
  readonly rows: readonly AftermathRecapRowModel[];
  readonly why: string;
  /** "MC16 p. 8". */
  readonly citation: string;
}

/** "What went in the log" (#1681). */
export interface AftermathRecapModel {
  readonly heading: string;
  /** The words before each reason and each consequence. */
  readonly why: string;
  readonly next: string;
  readonly groups: readonly AftermathRecapGroupModel[];
}

export interface AftermathStampModel {
  /** "Issue #2 · Won". */
  readonly won: string;
  /** "LOGGED · 3 DELAY COUNTERS" on the summary; null otherwise. */
  readonly logged: string | null;
}

/**
 * The comic summary of a page-based box: the page itself is drawn by the Phaser reader behind the host (its cinematic camera, its
 * lettering; `ui/comic-reader.ts`) into the transparent stage this model leaves, and the DOM draws what is not the page: the
 * header, the fold's own log tags over the art, a dot per beat and the bar with Back and Next.
 */
export interface AftermathComicModel {
  readonly kicker: string;
  readonly title: string;
  readonly counter: string;
  readonly credit: string | null;
  /** The beat has a caption box in the art's top left corner: the tags start under it. */
  readonly hasCaption: boolean;
  /** What the stage says to assistive technology: the beat's caption, else the issue's title. */
  readonly stageLabel: string;
  readonly tags: readonly { readonly text: string; readonly each: boolean }[];
  readonly won: string;
  readonly dots: { readonly total: number; readonly current: number };
  readonly back: { readonly label: string } | null;
  readonly next: { readonly label: string; readonly glyph: HintGlyph | null };
}

// ---- The online host's seat strip (docs/online-campaigns.md section 5.4) ---------------------------------------------------

export interface AftermathRoomButtonModel {
  readonly stop: string;
  readonly label: string;
  /** The button is on (it toggles "answering for" or the hand-over list). */
  readonly active: boolean;
}

/** One hero's row of the host's strip: who holds it, where its answer stands, and the host's two ways to move it on. */
export interface AftermathRoomSeatModel {
  readonly seat: number;
  readonly hero: string;
  /** "yours": the host's own hero; "waiting": a guest has not answered; "away": the holder is gone or nobody holds it; "done". */
  readonly tone: "yours" | "waiting" | "away" | "done";
  /** "Waiting for Ana", "Ana is away", "Answered". */
  readonly line: string;
  /** "Answer for Groot", only on an away hero with a question open. */
  readonly answer: AftermathRoomButtonModel | null;
  /** "Hand to…" with its list of connected players, on an away hero. */
  readonly hand: {
    readonly button: AftermathRoomButtonModel;
    readonly open: boolean;
    readonly candidates: readonly { readonly stop: string; readonly label: string; readonly participant: string }[];
    readonly nobody: string;
  } | null;
}

/** A group question: the host's proposal, each hero's advisory mark, and the Lock note (the bar's button locks it). */
export interface AftermathRoomProposalModel {
  readonly key: string;
  readonly text: string;
  /** "Proposed: Shield Gear", or what to do to propose one. */
  readonly proposed: string;
  readonly marks: readonly { readonly seat: number; readonly text: string; readonly tone: "fine" | "wait" | "none" }[];
  readonly advice: string;
  /** "Locked" once locked; null before. */
  readonly locked: string | null;
}

export interface AftermathRoomModel {
  readonly heading: string;
  readonly seats: readonly AftermathRoomSeatModel[];
  readonly proposals: readonly AftermathRoomProposalModel[];
  /** "Pick Groot's answer below." while the host answers for an away hero; "That answer was not accepted: ..." after a refusal. */
  readonly note: string | null;
}
