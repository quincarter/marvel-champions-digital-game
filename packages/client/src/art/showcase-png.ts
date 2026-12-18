/**
 * The Showcase picture's clipboard PNG (#1556) kept under Discord's 10 MB upload limit: a readable deck's PNG runs 10 to
 * 16 MB at full size, so it is encoded smaller, step by step, until it fits. The saved JPEG stays full size.
 */

/** The clipboard PNG's most bytes: under Discord's 10 MB, with room to spare. */
export const CLIPBOARD_PNG_MAX_BYTES = 8_000_000;

/** The smallest share of the full size the PNG is cut to: past it the last try is handed out as it is. */
const MIN_SCALE = 0.3;
const MAX_TRIES = 5;

/**
 * The PNG from `encodeAt(scale)` (the painted picture drawn at `scale` of its size, then encoded): full size when it
 * fits under `maxBytes`, else smaller. A PNG's size goes with its area, so each step scales by the square root of how
 * far over it was, with a little margin. Gives the last one made when none fits, and null when none could be made.
 */
export async function fittedPng(
  encodeAt: (scale: number) => Promise<Blob | null>,
  maxBytes: number = CLIPBOARD_PNG_MAX_BYTES,
): Promise<Blob | null> {
  let scale = 1;
  let last: Blob | null = null;
  for (let tries = 0; tries < MAX_TRIES; tries++) {
    const blob = await encodeAt(scale).catch(() => null);
    if (!blob) return last;
    last = blob;
    if (blob.size <= maxBytes || scale <= MIN_SCALE) return blob;
    scale = Math.max(MIN_SCALE, scale * Math.sqrt(maxBytes / blob.size) * 0.95);
  }
  return last;
}
