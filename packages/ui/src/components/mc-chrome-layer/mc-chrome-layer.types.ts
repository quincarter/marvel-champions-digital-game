import type { ControlGlyph } from "../../shared/popup.types.js";
import type { ChromeToast } from "../mc-toast/mc-toast.types.js";

/** A box in the panel layer's px, from its top-left corner (the same px as the game's coordinates). */
export interface ChromeBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The four shared chrome buttons; a press raises `mc-pressed` with the button's key as its action. */
export type ChromeKey = "theme" | "language" | "music" | "report";

/** The dark mode tab: its drawn box, its (larger) press area, and the picture it shows. */
export interface ChromeThemeInput {
  readonly slot: ChromeBox;
  readonly press: ChromeBox;
  /** Where a tap goes: a moon while the screens are light, a sun while they are dark. */
  readonly icon: "moon" | "sun";
  readonly name: string;
  readonly glyph?: ControlGlyph | null;
}

/** The music, language and report buttons. */
export interface ChromeButtonInput {
  readonly slot: ChromeBox;
  readonly name: string;
  /** Drawn as hovered while its pop-up is open. */
  readonly lit: boolean;
  /** Short words beside the picture (the language code). */
  readonly label?: string;
  readonly glyph?: ControlGlyph | null;
}

/** What the chrome layer draws: a button is null while it is hidden on the screen that is up. */
export interface McChromeLayerInput {
  readonly theme: ChromeThemeInput | null;
  readonly language: ChromeButtonInput | null;
  readonly music: ChromeButtonInput | null;
  readonly report: ChromeButtonInput | null;
  /** The toasts up, bottom first: each is placed and slid by its own model. */
  readonly toasts: readonly ChromeToast[];
  /** The buttons stand in a quiet top bar: rounded, with no rim. */
  readonly quiet?: boolean;
}
