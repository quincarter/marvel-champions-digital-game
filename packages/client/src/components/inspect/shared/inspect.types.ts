import type { ResourceIconType } from "@mc/content";
import type { ControlGlyph, PictureSource, PopupButton } from "@mc/ui";

/** Which of Inspect's two shapes the page draws: the card beside Rules & state, or the phone's bottom sheet. */
export type InspectMode = "panels" | "sheet";

/** The colour of a callout; the heading (and its star) says what it is, never the colour alone. */
export type InspectNoticeTone = "red" | "blue" | "caution" | "team" | "team-quiet" | "yes" | "plain";

export interface InspectNoticeInput {
  readonly tone: InspectNoticeTone;
  /** A heading in capitals over the words, or none. */
  readonly heading: string | null;
  readonly text: string;
  /** Bold lines under the text (the Team-Up pair's names). */
  readonly lines: readonly string[];
  /** A link under the words that opens Rules reference on `query`. */
  readonly link: { readonly label: string; readonly query: string } | null;
}

/** One chip: a keyword or trait, or a card that opens in place. */
export interface InspectChipInput {
  readonly text: string;
  /** The card's art before the words ("Cards that matter here"). */
  readonly picture?: PictureSource | null;
  /** A `card` chip (a card in play): the card its hover popover shows under a mouse. */
  readonly hover?: {
    readonly cardId: string;
    readonly face?: "flipSide";
    readonly stage?: { readonly sideIndex: number; readonly stageIndex: number };
  };
  /** What a tap raises, or null for a plain trait. */
  readonly action: {
    readonly type: "keyword" | "card" | "cardId";
    readonly id: string;
    /** A `cardId` chip that names the card's back side: the side it opens and shows on hover. */
    readonly face?: "flipSide";
    /** A `cardId` chip that names one side of a villain: its place in `sides`. */
    readonly side?: number;
    /** A villain in play: the side and stage its hover shows, the one a press opens. Not part of the press. */
    readonly shows?: { readonly sideIndex: number; readonly stageIndex: number };
  } | null;
}

export interface InspectChipRowInput {
  readonly heading: string;
  readonly chips: readonly InspectChipInput[];
}

export interface InspectHistoryInput {
  readonly heading: string;
  readonly rows: readonly { readonly tag: string; readonly text: string }[];
}

/** A labelled value ("3/5 damage", a Your play line, a note's sentence). */
export interface InspectNoteInput {
  readonly title: string;
  readonly text: string;
}

export interface InspectKeywordInput {
  readonly id: string;
  readonly term: string;
  readonly definition: string;
}

/**
 * One icon the card shows (issue #1518): its glyph, its name, its rule, and on a card in a game how it counts right now
 * or why it doesn't. A press on the name opens the glossary at `glossaryId`, as a keyword chip does.
 */
export interface InspectIconInput {
  /** The icon's letter in the Champions Icons font (`--mc-font-icons`). */
  readonly glyph: string;
  /** "Hazard icon ×2". */
  readonly label: string;
  readonly glossaryId: string;
  /** What it does and when it is used, with its source ("… (RRG 1.8 p. 21)"). */
  readonly definition: string;
  /** "Counts now: …" or "Doesn't count right now: …"; null with no game behind the card. */
  readonly note: string | null;
  /** Whether it counts right now (the note's tone): true, false, or null with no game. Never shown by colour alone. */
  readonly applies: boolean | null;
}

/** The sections both Rules & state and the sheet's body list, in the order they read. */
export interface InspectSectionsInput {
  readonly ground: "ink" | "paper";
  readonly notices: readonly InspectNoticeInput[];
  /** "Right now" (panels) or the sheet's callout: the engine's own sentence. */
  readonly rightNow: {
    readonly heading: string;
    readonly text: string;
    /** Whether it can be done: the box's colour, never the only sign (the words say it). Red when absent. */
    readonly tone?: "yes" | "no" | "plain";
  } | null;
  /** "Can hit. Hydra Mercenary, Sandman": each line under "Right now", its first words standing out. */
  readonly lines?: readonly { readonly lead: string; readonly text: string }[];
  /** "Words to know": keywords and rules words that open their rules text. */
  readonly words?: InspectChipRowInput | null;
  /** "Cards that matter here": cards in play, with their art, that open in place. */
  readonly cardsHere?: InspectChipRowInput | null;
  readonly perPlayer: {
    readonly heading: string;
    readonly badge: string;
    readonly rate: string;
    readonly count: string | null;
  } | null;
  readonly howItWorks: { readonly heading: string; readonly text: string } | null;
  readonly timing: { readonly heading: string; readonly entries: readonly InspectNoteInput[] } | null;
  readonly notes: readonly InspectNoteInput[];
  readonly chipRows: readonly InspectChipRowInput[];
  readonly keywords: { readonly heading: string; readonly entries: readonly InspectKeywordInput[] } | null;
  /** The icons the card shows, each defined; absent or null on a card with none. */
  readonly icons?: { readonly heading: string; readonly entries: readonly InspectIconInput[] } | null;
  readonly yourPlay: {
    readonly heading: string;
    readonly lines: readonly { readonly label: string; readonly value: string }[];
  } | null;
  /** What else the card is findable by and played with (`progression/card-play.ts`); absent on a page with none. */
  readonly about?: {
    readonly heading: string;
    readonly lines: readonly { readonly label: string; readonly value: string }[];
  } | null;
  readonly history: InspectHistoryInput | null;
  /** Said when there is nothing else ("No traits, keywords or rules notes on this card."). */
  readonly empty: string | null;
}

/** One action button, by the id the scene knows what to run for. */
export interface InspectActionInput {
  readonly id: string;
  readonly label: string;
  readonly kind: PopupButton["kind"];
  /** The cost beside Play ("Play 3"). */
  readonly value?: string;
  readonly disabled?: string;
  /** A bigger label (a lone button), as the Bangers one. */
  readonly big: boolean;
}

export interface InspectActionsInput {
  readonly buttons: readonly InspectActionInput[];
  /** One above the other (several abilities on the panel) rather than side by side. */
  readonly stack: boolean;
  /** Why the card cannot be chosen, in place of the buttons. */
  readonly note: string | null;
}

export interface InspectGlyphedLabel {
  readonly label: string;
  readonly glyph: ControlGlyph | null;
}

/** The card face: everything the content prints on it. */
export interface InspectCardInput {
  readonly name: string;
  readonly typeLine: string;
  /** A house rule's tag under the type line ("Balanced", issue #1655); absent or null on every other card. */
  readonly houseRule?: string | null;
  /** The cost badge: the number and, for a per player cost, its "2 per player" caption. */
  readonly cost: { readonly value: string; readonly caption: string | null } | null;
  readonly stats: string | null;
  readonly rulesText: string;
  readonly printed: { readonly label: string; readonly text: string } | null;
  readonly flavor: string | null;
  /**
   * The resource pips: `icons` the glyph of each, `types` its resource type in the same order (the pip takes the
   * printed color of its type, `--mc-fill-resource-<type>`; the glyph still names it). `types` may be omitted.
   */
  readonly pips: {
    readonly icons: readonly string[];
    readonly types?: readonly ResourceIconType[];
    readonly label: string;
  } | null;
  /** "Core Set, Spider-Man, #5, 3 in the set": where the card comes from. */
  readonly footer: string;
  /**
   * The scan, drawn in the picture box as an image (a leased URL, `dom/picture-leases.ts`); null when there is none to
   * show. It is in the page, not the canvas, so it shows over a routed page, whose canvas is hidden (#1148).
   */
  readonly picture: PictureSource | null;
  /** Said where the picture would be when the scene has none ("no scan", "facedown"); null while a picture shows. */
  readonly artMissing: string | null;
  /** The picture box's height over its width. */
  readonly artAspect: number;
  /** Settings' large card text. */
  readonly largeText: boolean;
}

/** The ink "Rules & state" panel. */
export interface InspectRulesInput {
  /** Only the action strip, with no heading or sections (a printed card with nothing to add beside an open choice). */
  readonly compact: boolean;
  readonly title: string;
  /** "Back to <card>", after a chip led here (#1679); it takes the title's place. Absent or null with no way back. */
  readonly back?: InspectGlyphedLabel | null;
  readonly closeLabel: string;
  readonly closeGlyph: ControlGlyph | null;
  /** A scheme's other side, an identity's other forms: never the Enter default. */
  readonly side: InspectGlyphedLabel | null;
  readonly sections: InspectSectionsInput;
  readonly actions: InspectActionsInput;
}

/**
 * Where the card stands in the list the sheet steps through (the hand it was opened from, a pile, a host's tucked cards):
 * the stepper's words, and how the card that just came in slides (#1498).
 */
export interface InspectStepperInput {
  /** "Card 2 of 5". */
  readonly position: string;
  /** "Swipe left or right for the other cards": on a touch screen, where the gesture is. */
  readonly swipeHint: string | null;
  readonly previousLabel: string;
  readonly nextLabel: string;
  /** Which way the last step went (1 next, -1 previous; 0 the card the sheet opened on) and its count, so each slides. */
  readonly entered: -1 | 0 | 1;
  readonly turn: number;
  /** Off under reduced motion: the new card just appears. */
  readonly motion: boolean;
}

/** The phone's bottom sheet. */
export interface InspectSheetInput {
  readonly card: InspectCardInput;
  /** The scan spans the sheet over the text ("Large card", or the picture pressed); else it is a small card beside it. */
  readonly stacked: boolean;
  /** The picture was pressed to show it larger. */
  readonly expanded: boolean;
  /** "Back to <card>" over the sheet, after a chip led here (#1679). Absent or null with no way back. */
  readonly back?: InspectGlyphedLabel | null;
  /** Everything after the card and its words, in one list. */
  readonly sections: InspectSectionsInput;
  readonly actions: InspectActionsInput;
  readonly side: InspectGlyphedLabel | null;
  /** What the picture's button says to a screen reader. */
  readonly expandLabel: string;
  readonly closeLabel: string;
  readonly closeGlyph: ControlGlyph | null;
  /** A facedown card has no picture to enlarge and nothing to act on. */
  readonly hidden: boolean;
  /** The previous / next stepper over the sheet, when it was opened on a list of more than one card (#1498). */
  readonly stepper: InspectStepperInput | null;
}

/** What the page draws. */
export interface InspectPageInput {
  readonly mode: InspectMode;
  readonly card: InspectCardInput;
  readonly rules: InspectRulesInput | null;
  readonly sheet: InspectSheetInput | null;
  /** Between Previous card and Next card under the panels: "Click outside the card to close", or the controller's close. */
  readonly hint: { readonly lead: string; readonly close: string; readonly glyph: ControlGlyph | null };
  /** Height reserved at the foot for the guide strip the canvas draws (0: none). */
  readonly stripHeight: number;
  /** Counts the cards shown in this sheet: when it changes, the new card is shown from its top. */
  readonly shown: number;
  /** The list the sheet steps through, when there is one: a sideways swipe on the page steps it (#1498). */
  readonly stepper: InspectStepperInput | null;
}
