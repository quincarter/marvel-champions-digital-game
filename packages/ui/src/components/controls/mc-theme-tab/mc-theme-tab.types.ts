import type { ControlGlyph } from "../../../shared/popup.types.js";
import type { ChromeBox } from "../../mc-chrome-layer/mc-chrome-layer.types.js";

/** The properties of `mc-theme-tab`, besides the press ones (`data-stop`, `action`) every pressable control takes. */
export interface McThemeTabProps {
  /** The drawn tab, in the layer's px. */
  readonly tab: ChromeBox;
  /** The press area, in the same px: at least a touch target, even where the tab is drawn short. */
  readonly area: ChromeBox;
  readonly icon: "moon" | "sun";
  /** Assistive text and the mouse tooltip. */
  readonly name: string;
  /** The key or pad glyph hung under it while it has focus. */
  readonly glyph: ControlGlyph | null;
}
