import type { CardRef } from "../../shared/card-events.js";
import type { PictureSource } from "../../shared/picture.types.js";
import type { GameLogCard, GameLogTag, GameLogVoice } from "../mc-game-log/mc-game-log.types.js";

/** What a filter keeps: every row, or the rows about damage, threat or cards. */
export type TableLogFilter = "all" | "damage" | "threat" | "cards";

export type TableLogAmountKind = "damage" | "heal" | "threatUp" | "threatDown";

/** The slanted colored number at the end of a row. */
export interface TableLogAmount {
  readonly kind: TableLogAmountKind;
  /** What it prints: "-4", "+1". */
  readonly text: string;
  /** What a screen reader says for it, already translated: "4 damage". */
  readonly label: string;
}

/** One line of an attack or scheme added up: "Charge", "+3". */
export interface TableLogSumRow {
  readonly label: string;
  readonly value: string;
  /** The card behind this line (Charge, the boost card), shown on hover or a press of the label; absent for none. */
  readonly card?: CardRef;
}

/** An attack or scheme added up under its row; `total` is the ruled-off last line. */
export interface TableLogSum {
  readonly rows: readonly TableLogSumRow[];
  readonly total: TableLogSumRow;
}

export interface TableLogPicture {
  /** The card a hover or a press on the picture shows; null for a picture that is no card's. */
  readonly card: CardRef | null;
  readonly source: PictureSource;
}

/** One thing that happened. */
export interface TableLogRow {
  readonly id: string;
  readonly text: string;
  /** How many characters of `text`, from its start, are the bold lead ("Rhino hit you."); 0 for none. */
  readonly lead: number;
  /** The card names `text` prints, in order and not overlapping. */
  readonly cards?: readonly GameLogCard[];
  readonly tags: readonly GameLogTag[];
  readonly voice: GameLogVoice;
  readonly picture: TableLogPicture | null;
  readonly amount: TableLogAmount | null;
  readonly sum: TableLogSum | null;
  /** Which filters keep the row, besides "all". */
  readonly kinds: readonly Exclude<TableLogFilter, "all">[];
  /** The key `mc-table-log` sends when the row's "Go back to here" button is pressed; null for a row without one. */
  readonly undo: string | null;
}

/** The rows under one heading: "Round 3: villain phase". */
export interface TableLogGroup {
  readonly id: string;
  readonly heading: string;
  readonly rows: readonly TableLogRow[];
}

/** The panel's own words, already translated. */
export interface TableLogWords {
  readonly heading: string;
  readonly close: string;
  readonly empty: string;
  /** Shown when a filter keeps nothing. */
  readonly emptyFilter: string;
  /** The chip while reading back: "▲ {count} newer · latest". */
  readonly newer: string;
  /** The chip when nothing is above the view: "▲ latest". */
  readonly latest: string;
  readonly undo: string;
  readonly filters: Readonly<Record<TableLogFilter, string>>;
  /** What a screen reader calls the row of filters. */
  readonly filtersLabel: string;
  readonly statusNames: Readonly<Record<string, string>>;
}

export type TableLogAct =
  | { readonly type: "close" }
  | { readonly type: "action" }
  | { readonly type: "undo"; readonly key: string };

declare global {
  interface HTMLElementEventMap {
    "mc-table-log": CustomEvent<TableLogAct>;
  }
}
