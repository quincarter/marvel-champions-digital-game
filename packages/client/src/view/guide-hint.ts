/**
 * The guide's "how to reach these buttons" line, naming the key or button for the input in use
 * (`docs/controller-support.md`, decision 5): "Press G to use these buttons." on a keyboard ("Press H" right-handed), "Press X ..." on a pad.
 * The line lives inside the guide panel's and tip toast's own text slots, so it names the key in words (the glyph's
 * own label) rather than drawing a cap there. Before any input, both are named, as the line always did.
 */

import { t } from "../i18n/translate.js";
import { glyphsForShortcut } from "./input-glyph-model.js";
import { shortcutCaps } from "./input-shortcuts.js";
import type { InputModeState } from "./input-mode.js";
import type { GlyphSettings } from "./input-glyph-model.js";

/** Before any input, both are named: the guide key of the keyboard hand in use (G left, H right) and the pad's X. */
const fallbackFor = (settings: GlyphSettings): string =>
  t("lesson.keysEither", { key: shortcutCaps("guide", settings.keyboardHand ?? "left").join(" + ") });

/** The same line for a phone's table, which names a key or button only once one is in use: null for a finger. */
export const phoneGuideHintText = (state: InputModeState, settings: GlyphSettings): string | null =>
  state.mode === "keyboard" || state.mode === "pad" ? guideHintText(state, settings) : null;

/** The key or button alone, for a place too small for the line; null until one is in use. */
export function guideKeyLabel(state: InputModeState, settings: GlyphSettings): string | null {
  if (state.mode !== "keyboard" && state.mode !== "pad") return null;
  const specs = glyphsForShortcut("guide", state, { ...settings, inputGlyphs: true });
  return specs?.map((spec) => spec.label).join(" + ") || null;
}

export function guideHintText(state: InputModeState, settings: GlyphSettings): string {
  if (state.mode !== "keyboard" && state.mode !== "pad") return fallbackFor(settings);
  // The setting only hides drawn glyphs; the sentence still has to name the key.
  const specs = glyphsForShortcut("guide", state, { ...settings, inputGlyphs: true });
  const label = specs?.map((spec) => spec.label).join(" + ");
  return label ? t("lesson.keys", { key: label }) : fallbackFor(settings);
}
