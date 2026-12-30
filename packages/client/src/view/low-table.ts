/**
 * What a low, wide table does with the room it has, for any layout that lays its cards as picture tiles: couch mode at
 * its largest on a TV, or a low window (`BoardLayout.lowTable`). Pure.
 */

import { CARD_ASPECT, type BoardLayout, type Rect } from "./layout.js";
import type { TagRoom } from "./picture-tile.js";

/** The heights a row of cards is tall in: lower and a tile's numbers cover it, higher and whole cards read well. */
const TALL_ROW = { from: 90, to: 200, width: 240, shape: 1.4 } as const;

/** Whether `rect` of a low table holds its cards as one row of tall tiles, not as low ones in two. */
export const isTallRow = ({ width, height }: Pick<Rect, "width" | "height">): boolean =>
  height >= TALL_ROW.from && height <= TALL_ROW.to && width >= Math.max(TALL_ROW.width, height * TALL_ROW.shape);

/** The narrowest a hero or villain is a whole card at: on a smaller one a bonus covers the printed number it is for. */
export const FACE_LEAST = 100;

/** The hero's or villain's whole card in their place on a low table; null where a tile reads better. */
export function faceCardIn({ lowTable }: Pick<BoardLayout, "lowTable">, place: Rect): Rect | null {
  if (!lowTable) return null;
  const width = Math.floor(Math.min(place.width, place.height * CARD_ASPECT));
  return width < FACE_LEAST ? null : { ...place, width, height: Math.floor(width / CARD_ASPECT) };
}

/** What three allies want beside the hero, each as wide as a tile is read at, with the gap before them. */
const ALLIES_WANT = 168;

/**
 * How wide the hero's place is in the `width` it shares with the allies: a whole card's in a row `height` high, less
 * where the allies would not be read, and `usual`, a tile's, where that is no width for a card.
 */
export function heroPlaceWidth(width: number, height: number, usual: number): number {
  const card = Math.max(84, Math.round(height * CARD_ASPECT));
  const most = Math.min(card, width - ALLIES_WANT);
  return most >= Math.min(card, FACE_LEAST) ? most : Math.min(card, usual);
}

/** The printed numbers down the left of a whole card, and where its text lies, as shares of it. */
const PRINTED = { stats: { width: 0.24, y: 0.14, height: 0.4 }, top: 0.55, foot: 0.82 } as const;

/**
 * Where a note lies on a whole hero or villain card: over its text, off its hit points and, where it can, off its
 * printed numbers and the `labels` drawn on it.
 */
export function faceTagRoom({ width, height }: Pick<Rect, "width" | "height">, labels: readonly Rect[] = []): TagRoom {
  const { stats, top, foot } = PRINTED;
  return {
    area: { x: 2, y: height * top, width: width - 4, height: height * (foot - top) },
    avoid: [],
    stats: [{ x: 0, y: height * stats.y, width: width * stats.width, height: height * stats.height }, ...labels],
    saysAll: true,
  };
}

/** Two piles side by side, each about as large as a card beside them: their share of a mat, and what its cards keep. */
const PILES = { share: 0.32, most: 150, cards: 230 } as const;

/** The width of a deck and its discard side by side in a mat `width` wide; null where the cards need that room. */
export function pilesAbreast(width: number): number | null {
  const piles = Math.min(PILES.most, Math.round(width * PILES.share));
  return width - piles < PILES.cards ? null : piles;
}
