/**
 * One group of cards in play folded into a tile: a small picture of every card over a foot line with the counts, as
 * pure geometry. `scenes/board/loose/group-tile.ts` draws it.
 */
import { CARD_ASPECT, type Rect } from "./layout.js";

const PAD = 4;
const GAP = 3;
const FOOT = 22;
/** A tile narrower than this says its count and its ready count on two lines. */
const NARROW = 150;
const NARROW_FOOT = 31;

export interface GroupTileLayout {
  /** One per picture, row by row. */
  readonly thumbs: readonly Rect[];
  /** The foot line: the group's name and count, and how many are ready. */
  readonly foot: Rect;
  readonly twoLines: boolean;
}

/** `count` pictures in `tile`, in the grid that draws them largest. */
export function groupTileLayout(tile: Rect, count: number): GroupTileLayout {
  const twoLines = tile.width < NARROW;
  const footHeight = twoLines ? NARROW_FOOT : FOOT;
  const foot = { x: tile.x + 6, y: tile.y + tile.height - footHeight - 1, width: tile.width - 12, height: footHeight };
  const room = { width: tile.width - PAD * 2, height: foot.y - tile.y - PAD - 2 };
  let columns = 1;
  let height = 0;
  for (let tried = 1; tried <= count; tried += 1) {
    const rows = Math.ceil(count / tried);
    const fit = Math.min(
      (room.height - (rows - 1) * GAP) / rows,
      (room.width - (tried - 1) * GAP) / tried / CARD_ASPECT,
    );
    if (fit > height) {
      height = fit;
      columns = tried;
    }
  }
  const width = height * CARD_ASPECT;
  const thumbs = Array.from({ length: count }, (_unused, index): Rect => ({
    x: tile.x + PAD + (index % columns) * (width + GAP),
    y: tile.y + PAD + Math.floor(index / columns) * (height + GAP),
    width,
    height,
  }));
  return { thumbs, foot, twoLines };
}
