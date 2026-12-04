import type { PictureSource } from "../../shared/picture.types.js";
import type { TextLine } from "../../shared/text-line.types.js";
import type { McDeckRowModel } from "../mc-deck-row/mc-deck-row.types.js";

/** One deck: a tile in the grid (`picture`, `lines`, `stripe`) or a row in the list (`row`). */
export interface DeckGridItem {
  readonly id: string;
  /** The hero identity card, which the hover popover shows from the picture. */
  readonly cardId: string;
  /** The identity printing the picture shows, when it is an alternate: the hover opens that printing. */
  readonly identityPrinting?: string | null;
  readonly picture: PictureSource;
  /** The words under a tile picture. */
  readonly lines: readonly TextLine[];
  /** The aspect colours as a stripe across a tile picture foot (CSS colours). */
  readonly stripe: readonly string[];
  /** Selected, or in the seat now: the heavier frame. */
  readonly heavy: boolean;
  /** The deck as a list row (list mode); give it `openStop: deck:<id>` and `pickStop: pick:<id>`. */
  readonly row?: McDeckRowModel;
}

export interface DeckGridModel {
  readonly mode: "grid" | "list";
  /** The narrowest a tile gets (px): the grid packs as many as fit. */
  readonly minTile: number;
  readonly items: readonly DeckGridItem[];
  /** Words in place of the decks (none match, none yet), or null. */
  readonly emptyText: string | null;
  /** The words are "loading": fainter. */
  readonly loading: boolean;
}
