/** Crops a box's story pages share. */
import type { StoryCrop, StoryFocus } from "./types.js";

export const WHOLE: StoryCrop = { x0: 0, y0: 0, x1: 1, y1: 1 };

/** The full width between two heights. */
export const band = (y0: number, y1: number): StoryCrop => ({ x0: 0, y0, x1: 1, y1 });

/** The full height between two widths. */
export const column = (x0: number, x1: number): StoryCrop => ({ x0, y0: 0, x1, y1: 1 });

/** The same part on every screen. */
export const everywhere = (crop: StoryCrop): StoryFocus => ({ tall: crop, wide: crop });

/** A portrait picture: whole on a tall screen, the band between `y0` and `y1` on a wide one. */
export const portrait = (y0: number, y1: number): StoryFocus => ({ tall: WHOLE, wide: band(y0, y1) });
