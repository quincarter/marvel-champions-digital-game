/** The app's own switches, which Pause, a replay's menu and the title bar's buttons all carry. */
import { availableCardLanguages } from "../art/card-language.js";
import { inputDevice } from "../platform/input-device.js";
import { overlays } from "../services/overlays.js";
import { appSession } from "../session.js";
import { languagePopupMode } from "../view/language-button.js";
import type { Rect } from "../view/layout.js";

/** Settings' "Dark mode", the other way: every screen recolors in place. */
export function flipDarkMode(): void {
  const session = appSession();
  session.settings = { ...session.settings, darkMode: !session.settings.darkMode };
}

/** Opens the language list at the control that asked for it, or closes it. It opens focused unless a mouse asked. */
export function toggleLanguageList(
  anchor: Rect,
  options: { readonly focused?: boolean; readonly forceInfo?: boolean } = {},
): void {
  overlays.toggleLanguage({
    mode: languagePopupMode(availableCardLanguages().length, options.forceInfo),
    anchor,
    focused: options.focused ?? !inputDevice().mouseMoving,
  });
}
