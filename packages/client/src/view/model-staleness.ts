import type { Settings } from "../settings.js";

/** The settings baked into the board model when it is built, so a change to one must rebuild it, not just redraw it. */
type ModelSettings = Pick<Settings, "playAreaOrder" | "perilHidesHands">;

/**
 * Whether the cached board model was built under a setting the player has since changed: Play area order is baked into
 * the model's zone order (#768), and Peril hides the other heroes' hands into its hand (#1237), so a settings change to
 * either must rebuild it. `drawn` is the settings object the table last drew with, null before the first draw.
 */
export function modelIsStale(drawn: ModelSettings | null, now: ModelSettings): boolean {
  return drawn !== null && (drawn.playAreaOrder !== now.playAreaOrder || drawn.perilHidesHands !== now.perilHidesHands);
}
