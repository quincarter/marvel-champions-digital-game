import type { Settings } from "../settings.js";

/** The settings baked into the board model when it is built, so a change to one must rebuild it, not just redraw it. */
type ModelSettings = Pick<Settings, "playAreaOrder" | "handOrder" | "perilHidesHands" | "cardLanguage">;

/**
 * Whether the cached board model was built under a setting the player has since changed: Play area order is baked into
 * the model's zone order (#768) and Hand order its hand's (#1584), Peril hides the other heroes' hands into its hand (#1237), and the model's own words
 * (the step label, the subtitles, the deck top's reason) are written in the game's language (#1579), so a settings
 * change to any of them must rebuild it. `drawn` is the settings object the table last drew with, null before the first
 * draw.
 */
export function modelIsStale(drawn: ModelSettings | null, now: ModelSettings): boolean {
  return (
    drawn !== null &&
    (drawn.playAreaOrder !== now.playAreaOrder ||
      drawn.handOrder !== now.handOrder ||
      drawn.perilHidesHands !== now.perilHidesHands ||
      drawn.cardLanguage !== now.cardLanguage)
  );
}
