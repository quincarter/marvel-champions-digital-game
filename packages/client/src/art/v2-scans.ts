/**
 * The V2-style scans (issue #1539), made by bluefireF5ran: the Core Set and every set of waves 1 to 5, the same cards
 * redrawn in the frame of the new Core Set (version 2). `Settings.coreArt` picks them or the official scans, which are
 * the default; a card of any other set always draws its official scan. Plain data, no imports: `art-source.ts` swaps a
 * scan for its V2 one, and `vite-card-art.ts` (through `allArtFor` and `normalScansFor`) carries them in the web build.
 *
 * They are filed in a folder of their own beside the official scans, in English and Spanish alike
 * (`assets/card-art/bundles/cards-v2/01001a.png`, `assets/card-art-locales/es/bundles/cards-v2/01001a.png`), so they
 * are bundles of their own (`card-art-v2`, `card-art-es-v2`): the installed app downloads them only for a player who
 * wants them, and a change to them never has anyone download the official cards again.
 */

export type CardArtStyle = "original" | "v2";
export const CARD_ART_STYLES: readonly CardArtStyle[] = ["original", "v2"];

/** The folder of the V2 scans, under `assets/card-art/` or a language's own folder. */
export const V2_SCAN_DIR = "bundles/cards-v2";

/**
 * A scan's path in a pack with V2 scans: the Core Set (01), waves 1 to 5 (02 Green Goblin to 31 SP//dr) and the Kree
 * Fanatic (90). A card another pack reprints names the first printing's own scan, so the reprint shows the same style.
 */
const V2_SET_SCAN = /^\/?bundles\/cards\/((?:0[1-9]|[12]\d|3[01]|90)\d{3}[a-z]?)\.(png|webp|jpg|jpeg|avif)$/;

/**
 * Three Kang stages name their two sides by one stem and two file types: `11007a.jpg` is stage 1B and `11007a.png` is
 * 1A. The V2 scan of the B side is filed as `11007.png`, the A side's as `11007a.png`.
 */
const SIDE_BY_FILE_TYPE = /^1100[789]a$/;

/** The V2 scan that stands in for this scan (`bundles/cards-v2/01001a.png`), or null where there is none. */
export function v2PathOf(refPath: string): string | null {
  const match = V2_SET_SCAN.exec(refPath);
  if (!match) return null;
  const [, stem, type] = match as unknown as [string, string, string];
  return `${V2_SCAN_DIR}/${type === "jpg" && SIDE_BY_FILE_TYPE.test(stem) ? stem.slice(0, -1) : stem}.png`;
}
