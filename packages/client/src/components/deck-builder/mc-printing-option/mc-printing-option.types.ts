import type { PictureSource } from "@mc/ui";

/** One printing of the deck's identity: its hero face's picture, name, key stats and traits, already translated. */
export interface PrintingOptionModel {
  /** The printing's code (`Deck.identityPrinting`); null for the main printing. */
  readonly id: string | null;
  readonly name: string;
  /** "THW 2 · ATK 2 · DEF 1 · HP 10 · hand size 5". */
  readonly stats: string;
  /** "Avenger, Soldier"; empty when the face prints none. */
  readonly traits: string;
  /** The identity card the picture's hover popover and Inspect show. */
  readonly cardId: string;
  readonly picture: PictureSource;
  readonly selected: boolean;
  /** Spoken for the tick on the chosen option, so a state is never said by colour alone. */
  readonly selectedLabel: string;
}
