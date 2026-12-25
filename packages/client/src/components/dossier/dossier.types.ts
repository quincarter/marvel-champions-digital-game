import type { HintGlyph, PictureSource } from "@mc/ui";
import type { CampaignMarkModel } from "../campaign/mc-campaign-mark/mc-campaign-mark.types.js";

/**
 * What every Dossier element says to the scene: one `mc-dossier` event whose `detail` is a `DossierEvent`. A feature's own
 * events share one name (`packages/ui/ARCHITECTURE.md`), and that name is in `GUARDED_EVENTS` (`dom/dom-region.ts`) so the
 * region holds them back while its scene is not taking input.
 *
 * - `back`: the top bar's Back (to the Cover).
 * - `tab`: a tab of the strip (`overview`, `log`, `heroes`, `issues`).
 * - `seat`: a seat of the Heroes tab (by its number).
 * - `edit-deck`: the Heroes tab's main action, to the deck editor for the chosen seat.
 * - `switch-hero`: take a hero switch the campaign offered the chosen seat (`CampaignOp offerHeroSwitch`), to the deck builder for the new hero.
 * - `issue`: a finished issue's row, which opens that issue's page.
 * - `continue-online`: a stored online copy's one action, which opens a room from it.
 */
export const DOSSIER_EVENT = "mc-dossier";

export type DossierEvent =
  | { readonly type: "back" }
  | { readonly type: "retry" }
  | { readonly type: "tab"; readonly tab: string }
  | { readonly type: "seat"; readonly seat: number }
  | { readonly type: "edit-deck" }
  | { readonly type: "switch-hero" }
  | { readonly type: "issue"; readonly nodeId: string }
  | { readonly type: "continue-online" };

declare global {
  interface FeatureEvents {
    [DOSSIER_EVENT]: DossierEvent;
  }
}

/** The tone a state word wears: the word carries the meaning, the tone only echoes it. */
export type DossierTone = "ink" | "heal" | "red" | "cost";

/** A part of the Dossier the last won issue changed carries a mark until its tab has been seen (#1680). */
interface Marked {
  readonly mark?: CampaignMarkModel | null;
}

export interface DossierRuleModel {
  readonly heading: string;
}

/** One line of a seat card: a label over its value, dim when empty. */
export interface DossierSeatRowModel extends Marked {
  readonly label: string;
  readonly value: string;
  readonly empty: boolean;
}

/** A hero's card on the Overview (MC10): the picture over a plate, then the log's rows for that seat. */
export interface DossierSeatCardModel {
  readonly cardId: string;
  /** The identity printing the picture shows (issue #1186), for its hover. */
  readonly identityPrinting?: string;
  readonly picture: PictureSource | null;
  readonly name: string;
  /** The deck's aspect, for the plate's stripe; none without one. */
  readonly aspect?: string;
  /** "SEAT #1 · LOCKED". */
  readonly plate: string;
  readonly rows: readonly DossierSeatRowModel[];
}

export interface DossierWalletModel extends Marked {
  /** "GROOT · SEAT #1". */
  readonly title: string;
  readonly balance: string;
  readonly cards: readonly string[];
}

export interface DossierWalletsModel {
  readonly heading: string;
  readonly wallets: readonly DossierWalletModel[];
}

export interface DossierHiddenModel {
  readonly stamp: string;
  /** "SEALED · 3 CARDS" or "REVEALED". */
  readonly state: string;
  readonly caption: string;
  readonly citation: string;
}

export interface DossierPoolRowModel extends Marked {
  readonly fieldId: string;
  readonly cardId: string;
  readonly picture: PictureSource | null;
  readonly name: string;
  readonly destination: string;
  readonly source: string;
  readonly helps: boolean;
  /** "ON YOUR SIDE" or "AGAINST YOU": a word as well as a stripe. */
  readonly badge: string;
}

export interface DossierPoolSlotModel {
  readonly name: string;
  readonly note: string;
}

export interface DossierPoolModel {
  readonly heading: string;
  readonly caption: string;
  /** The counts in the header: one badge when empty, two when not. */
  readonly counts: readonly { readonly text: string; readonly tone: DossierTone }[];
  readonly rows: readonly DossierPoolRowModel[];
  /** The dashed slots shown while the pool is empty. */
  readonly slots: readonly DossierPoolSlotModel[];
  /** The legend under the rows ("Green stripe helps you..."); empty while the pool is. */
  readonly legend: string;
}

export interface DossierStillRowModel {
  readonly name: string;
  readonly citation: string;
  readonly note: string;
}

export interface DossierStillModel {
  readonly heading: string;
  readonly rows: readonly DossierStillRowModel[];
  readonly legend: string;
}

/** One row of a ladder or a track: a number, a name and detail lines, and a badge that says its state in words. */
export interface DossierTrackRowModel {
  readonly mark: string;
  readonly name: string;
  readonly lines: readonly string[];
  readonly badge: string;
  readonly on: boolean;
}

export interface DossierTrackModel extends Marked {
  readonly heading: string;
  readonly title: string;
  readonly marks: string;
  readonly rows: readonly DossierTrackRowModel[];
  readonly caption: string;
}

export interface DossierTableRowModel {
  readonly name: string;
  /** "✓ EARNED": the mark and the word. */
  readonly state: string;
  readonly tone: DossierTone;
  readonly struck: boolean;
  /** A removed row: a darker ground. */
  readonly muted: boolean;
  readonly detail: string;
}

export interface DossierTableModel extends Marked {
  readonly heading: string;
  readonly rows: readonly DossierTableRowModel[];
  /** A second list under the first (the Overseers beneath the missions); null for none. */
  readonly second: { readonly heading: string; readonly rows: readonly DossierTableRowModel[] } | null;
  /** The log's other tallies, under the rows (side schemes). */
  readonly tallies: {
    readonly heading: string;
    readonly rows: readonly { readonly label: string; readonly value: string }[];
  } | null;
}

export interface DossierWorldRowModel extends Marked {
  readonly big: string;
  readonly label: string;
  readonly when: string;
}

export interface DossierWorldModel {
  readonly heading: string;
  readonly rows: readonly DossierWorldRowModel[];
  readonly note: string;
}

/** The Overview's whole body: what the left column holds (one of the three), then the world column. */
export interface DossierOverviewModel {
  readonly hidden: DossierHiddenModel | null;
  readonly seats: readonly DossierSeatCardModel[];
  readonly wallets: DossierWalletsModel | null;
  readonly pool: DossierPoolModel | null;
  readonly ladder: DossierTrackModel | null;
  readonly reputation: DossierTrackModel | null;
  readonly sideSchemes: DossierTableModel | null;
  readonly missions: DossierTableModel | null;
  readonly still: DossierStillModel | null;
  readonly world: DossierWorldModel | null;
}

export interface DossierLogEntryModel extends Marked {
  readonly key: string;
  readonly headline: string;
  readonly detail: string;
  readonly citation: string;
}

export interface DossierLogSectionModel {
  readonly nodeId: string;
  readonly headline: string;
  readonly outcome: string;
  readonly won: boolean;
  readonly entries: readonly DossierLogEntryModel[];
}

export interface DossierInForceRowModel {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}

export interface DossierLogModel {
  readonly sections: readonly DossierLogSectionModel[];
  readonly next: { readonly headline: string; readonly promise: string } | null;
  readonly inForce: {
    readonly heading: string;
    readonly rows: readonly DossierInForceRowModel[];
    readonly footer: string;
  };
}

export interface DossierSeatSwitchModel {
  readonly number: number;
  readonly stop: string;
  readonly selected: boolean;
  readonly name: string;
  /** "Seat #2". */
  readonly label: string;
  readonly cardId: string;
  /** The identity printing the picture shows (issue #1186), for its hover. */
  readonly identityPrinting?: string;
  readonly picture: PictureSource | null;
}

export interface DossierIssueBoxModel {
  /** "#2". */
  readonly number: string;
  readonly label: string;
  readonly state: "won" | "lost" | "next" | "sealed";
}

export interface DossierHeroCardModel {
  readonly typeLabel: string;
  readonly name: string;
  readonly text: string;
  readonly improves: string | null;
  /** What the last issue gave, until it has been seen. */
  readonly mark?: CampaignMarkModel | null;
}

export interface DossierHeroStatModel {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}

export interface DossierHeroModel {
  readonly cardId: string;
  /** The identity printing the picture shows (issue #1186), for its hover. */
  readonly identityPrinting?: string;
  readonly picture: PictureSource | null;
  readonly quote: string | null;
  readonly name: string;
  /** "HAWKEYE · SEAT #1 · LOCKED FOR THE CAMPAIGN". */
  readonly subtitle: string;
  readonly boxes: readonly DossierIssueBoxModel[];
  readonly cardsHeading: string;
  readonly cards: readonly DossierHeroCardModel[];
  readonly statsHeading: string;
  readonly stats: readonly DossierHeroStatModel[];
}

export interface DossierHeroesModel {
  readonly seats: readonly DossierSeatSwitchModel[];
  /** Null while the chosen seat has no hero to show. */
  readonly hero: DossierHeroModel | null;
}

export interface DossierIssueRowModel extends Marked {
  readonly nodeId: string;
  readonly stop: string;
  readonly status: "finished" | "current" | "sealed" | "open";
  /** "#1 · HAWKEYE", "#4 · SEALED" or "OPEN". */
  readonly kicker: string;
  readonly title: string;
  readonly result: string | null;
  readonly picture: PictureSource | null;
  /** A finished issue's picture is grey: it is behind you. */
  readonly grey: boolean;
}

export type DossierBodyModel =
  | { readonly tab: "overview"; readonly overview: DossierOverviewModel }
  | { readonly tab: "log"; readonly log: DossierLogModel }
  | { readonly tab: "heroes"; readonly heroes: DossierHeroesModel }
  | { readonly tab: "issues"; readonly issues: readonly DossierIssueRowModel[] };

export interface DossierTopBarModel {
  readonly backLabel: string;
  readonly backName: string;
  readonly title: string;
  readonly right: string;
  readonly backGlyph: HintGlyph | null;
}

/** What marks a stored online copy: the chip, whose table it came from and, after a refused Continue online, why. */
export interface DossierCopyModel {
  /** "Online copy". */
  readonly chip: string;
  /** "Table of Olga · Your seat: #2". */
  readonly note: string;
  /** Why Continue online did nothing (a pack it needs is not installed); null for none. */
  readonly notice: string | null;
}

export interface DossierEditBarModel {
  readonly label: string;
  readonly glyph: HintGlyph | null;
}
