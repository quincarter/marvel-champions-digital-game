/**
 * What this build ships inside the installer, per part. The cards: `__MEDIA_BUNDLED__`, set in `vite.config.ts` from the
 * build's own `MC_CARD_ART` (not `none`). The music: `__MUSIC_BUNDLED__`, set from whether the build's `music/` folder holds
 * tracks (the bundle's `import.meta.glob`). A part the build carries is never offered for download: the first-launch flow
 * and the catch-up stay off for the cards, the parts step and Settings leave out any part carried, and the language menu and
 * Settings offer no other language to download until the installers ship without their media. The full-size `art/` pictures:
 * `__ART_BUNDLED__`, on the cards' rule. Under Vitest, which does not run Vite's `define`, nothing is bundled.
 */
import { bundledCardLanguages, type CardLanguage } from "../art/card-language.js";

/** True when the build carries its card pictures (so the first-launch flow has nothing to ask for). */
export function mediaBundled(): boolean {
  return typeof __MEDIA_BUNDLED__ === "boolean" && __MEDIA_BUNDLED__;
}

/** True when the build was made without its card pictures, for the app to download; false on the dev server and in tests. */
export function cardsLeftOut(): boolean {
  return typeof __MEDIA_BUNDLED__ === "boolean" && !__MEDIA_BUNDLED__;
}

/** True when the build carries its music tracks. */
export function musicBundled(): boolean {
  return typeof __MUSIC_BUNDLED__ === "boolean" && __MUSIC_BUNDLED__;
}

/** True when the build carries the full-size hero, scenario and comic pictures. */
export function artBundled(): boolean {
  return typeof __ART_BUNDLED__ === "boolean" && __ART_BUNDLED__;
}

/** True when the installer already carries this part: its music, its art, and the cards of a language it carries (in both styles). */
export function partBundled(
  part: "cards" | "keepEnglish" | "v2Art" | "art" | "music" | "otherCards",
  language: CardLanguage,
): boolean {
  if (part === "music") return musicBundled();
  if (part === "art") return artBundled();
  if (!mediaBundled()) return false;
  return bundledCardLanguages().includes(language);
}

/** Whether the build leaves anything for the app to download: the cards, the art, or music it does not carry. */
export function anyMediaDownloadable(): boolean {
  return !mediaBundled() || !artBundled() || !musicBundled();
}
