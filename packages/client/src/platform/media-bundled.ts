/**
 * Whether this build ships its card pictures and music inside the installer (`__MEDIA_BUNDLED__`, set in
 * `vite.config.ts` from the build's own `MC_CARD_ART`). When it does, the installed app has nothing to download for
 * them: the first-launch media flow and the catch-up stay off, and the language menu and Settings offer no other language to
 * download until the installers ship without their media. Under Vitest, which does not run Vite's `define`, nothing is bundled.
 */
import { bundledCardLanguages, type CardLanguage } from "../art/card-language.js";

export function mediaBundled(): boolean {
  return typeof __MEDIA_BUNDLED__ === "boolean" && __MEDIA_BUNDLED__;
}

/** True when the installer already carries this part: the music, and the cards of a language the bundle carries. */
export function partBundled(part: "cards" | "keepEnglish" | "music" | "otherCards", language: CardLanguage): boolean {
  if (!mediaBundled()) return false;
  return part === "music" || bundledCardLanguages().includes(language);
}
