import type { ControlGlyphs, PopupButton } from "@mc/ui";

export interface ReplayMenuModel {
  readonly heading: string;
  /** The groups, top to bottom: what the replay's bar has no room for, then the app's own. An empty one draws nothing. */
  readonly groups: readonly (readonly PopupButton[])[];
  /** The button in the footer. */
  readonly close: PopupButton;
  /** The key or pad glyph of each button that has one, by its key. */
  readonly glyphs: ControlGlyphs;
}
