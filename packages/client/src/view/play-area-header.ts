/**
 * The play area's header row (#1584): the "YOUR PLAY AREA" caption at its left, and at its right end the Sort button
 * with, on a row that scrolls, the "N CARDS" count left of it. Where each goes, and where the header's right-hand
 * contents start, which the pad's layer marker keeps clear of (`view/layer-marker.ts`). The scene measures the words
 * and draws (`scenes/board/zones.ts#drawPlayArea`).
 */
import type { Rect } from "./layout.js";

/** The caption's own left inset and its width (the "YOUR PLAY AREA" label at the label size). */
export const CAPTION_INSET = 8;
export const CAPTION_WIDTH = 124;
/** The widest the Sort button is drawn. */
export const SORT_CHIP_WIDTH = 140;
const SORT_CHIP_HEIGHT = 17;
const SORT_PADDING = 16;
const GAP = 8;

/** Whether the Sort button is drawn: with two cards or more, where an order can change anything. */
export const sortChipShown = (cards: number): boolean => cards >= 2;

export interface PlayAreaHeaderInput {
  /** The zone. */
  readonly rect: Rect;
  /** The card row inside it (narrower than the zone beside a side column: Doctor Strange's Invocation deck, Spectrum's forms). */
  readonly inner: Rect;
  /** The tall villain band's strip, whose caption sits beside the cards: no Sort button there. */
  readonly compact: boolean;
  readonly cards: number;
  /** The Sort button's words as measured, in pixels. */
  readonly sortWords: number;
  /** The count's words as measured, or null when the row does not scroll and no count is drawn. */
  readonly countWords: number | null;
  /** Where the wide caption ends as drawn; null in the compact strip. */
  readonly captionRight: number | null;
}

export interface PlayAreaHeader {
  /** The Sort button, or null where it is not drawn (fewer than two cards, the compact strip, no room past the caption). */
  readonly sort: Rect | null;
  /** The count's left edge, or null where it is not drawn (no scrolling, or no room beside the caption). */
  readonly countX: number | null;
  /** Where the header's right-hand contents start: the count, else the Sort button, else the card row's own edge. */
  readonly right: number;
}

export function playAreaHeaderLayout(input: PlayAreaHeaderInput): PlayAreaHeader {
  const { rect, inner } = input;
  const rowRight = inner.x + inner.width;
  let sort: Rect | null = null;
  if (!input.compact && sortChipShown(input.cards)) {
    const width = Math.min(SORT_CHIP_WIDTH, Math.ceil(input.sortWords) + SORT_PADDING);
    const chip: Rect = { x: rowRight - width, y: rect.y + 3, width, height: SORT_CHIP_HEIGHT };
    // The caption needs its room on a narrow row, at its width as drawn ("TU ZONA DE JUEGO", "THEIR PLAY AREA"); the
    // setting stays in Settings.
    if (chip.x >= (input.captionRight ?? inner.x + CAPTION_WIDTH) + GAP) sort = chip;
  }
  let countX: number | null = null;
  if (input.countWords !== null) {
    const x = (sort ? sort.x - GAP : rowRight) - input.countWords;
    // No room beside the caption (a narrow row): the scroll chevrons still say there is more.
    if (input.captionRight === null || x >= input.captionRight + GAP) countX = x;
  }
  return { sort, countX, right: countX ?? sort?.x ?? rowRight };
}
