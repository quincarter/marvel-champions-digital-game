/**
 * Which title wallpaper Your stats shows behind its panel on a visit, and how it is washed: one picture per visit, never the
 * last visit's while there is a choice, cropped to cover the screen around a point a little above its middle, under a wash
 * of the ground from `WASH_TOP` at the top to `WASH_FOOT` at the foot. Shared by the routed page's DOM backdrop and the
 * overlay's canvas one (`player-stats-backdrop.ts`), so the two never show the same picture twice running.
 */
import { TITLE_ART, pickTitleArtFor, titleArtSizeOf, type TitleArt } from "../art/title-art.js";
import { pictureDensity } from "../platform/screen-settings.js";

/** How much of the art the wash hides at the top of the screen and at the foot. */
export const WASH_TOP = 0.76;
export const WASH_FOOT = 0.94;
/** Where the cover crop centers the art down the picture (across, it is centered). */
export const ART_FOCUS_Y = 0.3;

/** The last visit's backdrop, so the next one shows another while there is a choice. */
let lastKey: string | null = null;

/** This visit's backdrop for a screen of `size`, remembered so the next visit picks another. */
export function pickStatsArt(size: { readonly width: number; readonly height: number }): TitleArt | null {
  const art = pickTitleArtFor(TITLE_ART, titleArtSizeOf, size, pictureDensity(), lastKey);
  lastKey = art?.key ?? null;
  return art;
}
