import type { ControlGlyphs, PopupButton } from "../../shared/popup.types.js";

/** What the confirm prompt is given. */
export interface McConfirmPromptProps {
  /** The title, already translated. */
  readonly heading: string;
  /** The sentence under it; a blank line in it is a paragraph break. */
  readonly body: string;
  /** The buttons, left to right; each is a focus stop by its `key`. */
  readonly buttons: readonly PopupButton[];
  /** The key or pad glyph hung on a button, by its `key`. */
  readonly glyphs: ControlGlyphs;
  /** The box's widest, px. */
  readonly width: number;
}
