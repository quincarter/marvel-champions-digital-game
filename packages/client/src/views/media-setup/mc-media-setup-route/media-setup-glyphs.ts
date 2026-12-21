/**
 * Which glyphs the first-launch page shows. Only a controller's: on a keyboard Start reads "Esc" (the keyboard's pause key),
 * which is also Cancel (one step back), so no glyph is drawn there. A blocked Download (no room) is not pressable, so Start's
 * glyph is not drawn on it either.
 */
import type { ControlGlyph } from "@mc/ui";
import type { ControlGlyphs } from "../../../dom/control-glyphs.js";
import { padGlyphsShown } from "../../../scenes/seats/seats-paging.js";

export interface MediaSetupGlyphs {
  /** Start on a red button. */
  readonly confirm: ControlGlyph | undefined;
  /** Start on the splash's quiet Play now. */
  readonly confirmQuiet: ControlGlyph | undefined;
  /** B on the Back buttons. */
  readonly back: ControlGlyph | undefined;
}

export const NO_MEDIA_GLYPHS: MediaSetupGlyphs = { confirm: undefined, confirmQuiet: undefined, back: undefined };

/** Calls `glyphs.reset()` itself; the caller calls `settled()` after. */
export function mediaSetupGlyphsOf(glyphs: ControlGlyphs, downloadBlocked: boolean): MediaSetupGlyphs {
  glyphs.reset();
  // Ask for every glyph even off a pad: what was asked is what a device change is compared against, so a page drawn on a
  // keyboard would otherwise never redraw when a pad takes over.
  const confirm = glyphs.glyph("confirm", ["pause"], "ink", 52);
  const confirmQuiet = glyphs.glyph("confirm-quiet", ["pause"], "paper", 52);
  const back = glyphs.glyph("back", ["cancel"], "paper", 44);
  if (!padGlyphsShown(glyphs.snapshot)) return NO_MEDIA_GLYPHS;
  return { confirm: downloadBlocked ? undefined : confirm, confirmQuiet, back };
}
