import type { PictureSource } from "@mc/ui";
import type { FaceRef } from "../../../view/civil-war-builder-art.js";

/** A set's picture: its most recognizable card's scan, and which card it is (for the hover popover and Inspect). */
export interface SetPicture {
  readonly source: PictureSource;
  readonly cardId: string;
  readonly face?: FaceRef["face"];
  /** A landscape card (a main scheme): its picture is wider than tall. */
  readonly landscape?: boolean;
}

/** What one modular set tile shows. */
export interface SetTileInput {
  readonly id: string;
  readonly name: string;
  /** The count line ("CHOSEN · 6 CARDS"), already translated; a barred set's reason stands in for the count. */
  readonly label: string;
  readonly selected: boolean;
  /** The scenario may not use it: faded, and a tap does nothing. */
  readonly barred: boolean;
  readonly dim: boolean;
  /** An extra set (Longshot, or one added past the scenario's count): drawn in the caution hue with an EXTRA tag, so it is never read as one of the scenario's modular sets. */
  readonly extra?: boolean;
  readonly picture: SetPicture | null;
  /** The set's cards as a small overlapped fan (the Civil War builder's tile shows up to three), first in front; `picture` is its first. */
  readonly fan?: readonly SetPicture[];
}

/** How the tile lays itself out: the page sets it from the screen width. */
export type SetTileMode = "wide" | "phone";

/**
 * What a set tile says: one `mc-set-tile` event (bubbling, composed). The tile knows nothing of the screen that holds it
 * (Set up the table, the Civil War builder): that screen's section listens and maps `toggle` and `cards` to its own event.
 */
export const SET_TILE_EVENT = "mc-set-tile";

export type SetTileEventDetail =
  /** A tap on the tile (never raised by a barred set). */
  | { readonly type: "toggle"; readonly id: string }
  /** The picture, the Cards tab or a hold: open the set's cards. */
  | { readonly type: "cards"; readonly id: string };

declare global {
  interface FeatureEvents {
    [SET_TILE_EVENT]: SetTileEventDetail;
  }
}
