import type { PictureSource } from "@mc/ui";

/** One ally Cameo could bring: its picture, name and hero, already translated. */
export interface CameoOptionModel {
  readonly id: string;
  readonly name: string;
  readonly hero: string;
  /** What the ally's ability looks for and the deck lacks, in a few words; null when the deck gives it all. */
  readonly need: string | null;
  readonly picture: PictureSource;
  readonly selected: boolean;
  /** Spoken for the tick on the chosen ally, so a state is never said by colour alone. */
  readonly selectedLabel: string;
}
