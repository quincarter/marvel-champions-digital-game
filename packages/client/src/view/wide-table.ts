/**
 * A table about twice as wide as it is tall, or wider: an ultrawide monitor. Its rows have width to spare, so there the
 * cards grow to the height they have before any of the width is left empty. Pure geometry.
 */

const WIDE_FROM = 2;

export const isWideTable = ({ width, height }: { readonly width: number; readonly height: number }): boolean =>
  width >= height * WIDE_FROM;

export interface RowGroup {
  readonly count: number;
  /** The tallest one of its cards gets. */
  readonly tallest: number;
}

/** The tallest that the cards of every group can be in one row of `room`, each group stopping at its own tallest. */
export function rowHeight(
  room: { readonly width: number; readonly height: number },
  groups: readonly RowGroup[],
  aspect: number,
  gap: number,
): number {
  const widthAt = (height: number): number =>
    groups.reduce((sum, { count, tallest }) => sum + count * (Math.floor(Math.min(height, tallest) * aspect) + gap), 0);
  for (let height = Math.floor(room.height); height > 0; height--)
    if (widthAt(height) - gap <= room.width) return height;
  return 0;
}
