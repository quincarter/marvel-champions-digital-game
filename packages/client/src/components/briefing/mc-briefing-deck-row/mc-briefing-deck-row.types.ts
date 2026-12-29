import type { PictureSource } from "@mc/ui";

/** One seat deck on the Decks panel. */
export interface DeckRowModel {
  readonly seat: number;
  /** The hero's name. */
  readonly name: string;
  /** "Justice, 40 cards" (or "Justice, 40 + 3 pinned"). */
  readonly detail: string;
  /** The hero's face; null for none. */
  readonly picture: PictureSource | null;
  /** The word that says the row opens the deck. */
  readonly edit: string;
  /** Why the deck would be refused, in the player language; null when it is fine. */
  readonly problem: string | null;
}
