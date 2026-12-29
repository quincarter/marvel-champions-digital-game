/**
 * What the chrome layer (`dom/chrome-layer.ts`) draws now: the four shared buttons, from what the chrome scenes
 * published (`ui/chrome-state.ts`), named in the current language. Pure of Phaser, so a test can read it.
 */
import type { ChromeButtonInput, McChromeLayerInput } from "@mc/ui";
import { artLanguageNow } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { chromeButton, chromeQuiet, type ChromeButtonKey } from "../ui/chrome-state.js";
import { allToasts } from "../ui/toast-state.js";
import { colorScheme } from "./color-scheme.js";
import { languageCodeOf } from "./language-button.js";
import { themeHitRect, themeIconOf } from "./theme-button.js";

export function chromeLayerInput(): McChromeLayerInput {
  const button = (
    key: ChromeButtonKey,
    name: string,
    extra: Partial<ChromeButtonInput> = {},
  ): ChromeButtonInput | null => {
    const state = chromeButton(key);
    return state.rect ? { slot: state.rect, name, lit: state.lit, ...extra } : null;
  };
  const themeRect = chromeButton("theme").rect;
  return {
    theme: themeRect
      ? {
          slot: themeRect,
          press: themeHitRect(themeRect),
          icon: themeIconOf(colorScheme()),
          name: t("title.icon.theme"),
        }
      : null,
    language: button("language", t("title.icon.language"), { label: languageCodeOf(artLanguageNow()) }),
    music: button("music", t("title.icon.music")),
    report: button("report", t("title.icon.report")),
    toasts: allToasts(),
    quiet: chromeQuiet(),
  };
}
