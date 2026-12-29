/**
 * What passes over the table and what stands on it, for a lasting mark looking for bare ground (#1682). Everything
 * drawn at `PASSING_DEPTH` or above is taken to be passing (a card in flight, a damage number, a band, a bubble) unless
 * it is marked `LASTING` with `setData`.
 */
export const PASSING_DEPTH = 900;
export const LASTING = "lasting";
/** Marks a picture that is the table itself (a mat's print): bare ground, whatever its size. */
export const GROUND = "ground";
