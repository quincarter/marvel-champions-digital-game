/**
 * A table about twice as wide as it is tall, or wider: an ultrawide monitor. Its rows have width to spare, so there the
 * cards grow to the height they have before any of the width is left empty. Pure geometry.
 *
 * A phone held sideways is as wide for its height, and changes nothing by it: it draws tiles, which never ask. Nor do the
 * low tables of tiles, the Tablet density and Couch mode, whose cards keep their own sizes.
 */

const WIDE_FROM = 2;

export const isWideTable = ({ width, height }: { readonly width: number; readonly height: number }): boolean =>
  width >= height * WIDE_FROM;

/**
 * The tallest that blocks of `counts` cards can all be beside one another in `room`, no taller than `tallest`, and the
 * rows each block then has. Every column takes a `gap` after it. A height of 0 where there is no room.
 */
export function blocksOfCards(
  room: { readonly width: number; readonly height: number },
  counts: readonly number[],
  tallest: number,
  aspect: number,
  gap: number,
): { readonly height: number; readonly rows: number } {
  for (let height = Math.floor(Math.min(room.height, tallest)); height > 0; height--) {
    const rows = Math.floor((room.height + gap) / (height + gap));
    const columns = counts.reduce((sum, count) => sum + Math.ceil(count / rows), 0);
    if (columns * (Math.floor(height * aspect) + gap) <= room.width) return { height, rows };
  }
  return { height: 0, rows: 1 };
}
