/**
 * The Core Set's V2-style scans (issue #1539), made by bluefireF5ran: every Core Set face with the same art and text,
 * redrawn in the frame of the new Core Set (version 2). `Settings.coreArt` picks them or the original scans; the
 * original is the default. Plain data, no imports: `art-source.ts` swaps a Core Set scan for its V2 one, and
 * `vite-card-art.ts` (through `allArtFor` and `normalScansFor`) carries them in the build.
 *
 * Each is filed beside the scan it stands in for under a `-v2` name, in English and Spanish alike
 * (`assets/card-art/bundles/cards/01001a-v2.png`, `assets/card-art-locales/es/bundles/cards/01001a-v2.png`), so the
 * `card-art-core` and `card-art-es` bundles carry them and a language without one falls back to English, as the
 * Balanced scans do (`balanced-scans.ts`).
 */

export type CoreArtStyle = "original" | "v2";
export const CORE_ART_STYLES: readonly CoreArtStyle[] = ["original", "v2"];

/**
 * A Core Set scan's path: a card code of pack 01 (`01001a`, `01097b`) under `bundles/cards/`. Every Core Set face has a
 * V2 scan, and a card another pack reprints names the Core Set's own scan, so the reprint shows the same style.
 */
const CORE_SCAN = /^\/?bundles\/cards\/(01\d{3}[a-z]?)\.(?:png|webp|jpg|jpeg|avif)$/;

/** The V2 scan that stands in for this Core Set scan (`bundles/cards/01001a-v2.png`), or null for any other path. */
export function coreV2PathOf(refPath: string): string | null {
  const match = CORE_SCAN.exec(refPath);
  return match ? `bundles/cards/${match[1]}-v2.png` : null;
}
