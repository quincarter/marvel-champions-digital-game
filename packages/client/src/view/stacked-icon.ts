/** A mark over a button's word, as on a phone's Flip and Undo: how large it is drawn, or whether there is room at all. */

const LARGEST = 18;
/** Smaller than this an arrow is a blot, and the word stands alone. */
const SMALLEST = 11;
/** Between the mark and the word. */
export const STACKED_ICON_GAP = 2;
/** Kept clear over and under the pair. */
const AIR = 4;

export function stackedIconSize(buttonHeight: number, labelHeight: number): number | null {
  const size = Math.min(LARGEST, Math.floor(buttonHeight - labelHeight - STACKED_ICON_GAP - AIR));
  return size < SMALLEST ? null : size;
}
