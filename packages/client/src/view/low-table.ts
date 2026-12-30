/**
 * What a low, wide table does with the room it has, for any layout that lays its cards as picture tiles: couch mode at
 * its largest on a TV, or a low window. Each is asked of the size or shape laid out, never of a setting. Pure.
 */

import { CARD_ASPECT, isShortHeight, type Rect } from "./layout.js";
import type { TagRoom } from "./picture-tile.js";

/** The heights a row of cards is tall in: lower and a tile's numbers cover it, higher and whole cards read well. */
const TALL_ROW = { from: 90, to: 200, width: 240, shape: 1.4 } as const;

/** Whether `rect` of a low table (`isShortHeight`) holds its cards as one row of tall tiles, not as low ones in two. */
export const isTallRow = ({ width, height }: Pick<Rect, "width" | "height">): boolean =>
  height >= TALL_ROW.from && height <= TALL_ROW.to && width >= Math.max(TALL_ROW.width, height * TALL_ROW.shape);

/** The narrowest a hero or villain is a whole card at: on a smaller one a bonus covers the printed number it is for. */
const FACE_LEAST = 100;

/** The hero's or villain's whole card in their place on a table laid out at `size`; null where a tile reads better. */
export function faceCardIn(size: Pick<Rect, "width" | "height">, place: Rect): Rect | null {
  if (!isShortHeight(size)) return null;
  const width = Math.floor(Math.min(place.width, place.height * CARD_ASPECT));
  return width < FACE_LEAST ? null : { ...place, width, height: Math.floor(width / CARD_ASPECT) };
}

/** The printed numbers down the left of a whole card, and where its text lies, as shares of it. */
const PRINTED = { stats: { width: 0.24, y: 0.14, height: 0.4 }, top: 0.55, foot: 0.82 } as const;

/** Where a note lies on a whole hero or villain card: over its text, off its hit points and its printed numbers. */
export function faceTagRoom({ width, height }: Pick<Rect, "width" | "height">): TagRoom {
  const { stats, top, foot } = PRINTED;
  return {
    area: { x: 2, y: height * top, width: width - 4, height: height * (foot - top) },
    avoid: [],
    stats: [{ x: 0, y: height * stats.y, width: width * stats.width, height: height * stats.height }],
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
