import type { PictureSource } from "@mc/ui";

/** The ally the deck plans to bring with Cameo, already translated. */
export interface PlannedAllyModel {
  readonly cardId: string;
  readonly name: string;
  /** The hero whose set the ally belongs to; empty when unknown. */
  readonly hero: string;
  readonly picture: PictureSource;
  /** What the ally's ability looks for and the deck lacks, in a few words; null when the deck gives it all. */
  readonly need: string | null;
}

export interface CameoSectionModel {
  readonly label: string;
  /** Null: none chosen yet (`noneText` is shown). */
  readonly ally: PlannedAllyModel | null;
  readonly noneText: string;
  readonly chooseLabel: string;
  readonly clearLabel: string;
  /** Says it is only a plan: in the game the collection is still searched. */
  readonly note: string;
}
