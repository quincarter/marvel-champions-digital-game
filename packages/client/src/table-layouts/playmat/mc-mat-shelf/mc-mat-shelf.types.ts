import type { MatCrop } from "../mat-bake.js";

/** What stands on a tile: one of the game's pictures, a plain ground in a hue, or the place for a picture of one's own. */
export type MatThumb =
  | {
      readonly kind: "art";
      readonly url: string;
      readonly focus?: { readonly x?: number; readonly y?: number } | undefined;
      /** The part of a card scan to show; left out, the whole picture covers the tile. */
      readonly crop?: MatCrop | undefined;
    }
  | { readonly kind: "swatch"; readonly hue: number | null }
  | { readonly kind: "add" };

export interface MatTileView {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly thumb: MatThumb;
  readonly selected: boolean;
  readonly locked: boolean;
  /** For a tile that opens something under its row: whether that is showing. */
  readonly open?: boolean;
}

/** What a tile's press raises (`mc-pressed`'s action). */
export interface MatPickAction {
  readonly type: "mat";
  readonly side: "hero" | "villain";
  readonly id: string;
}
