/**
 * The written text of the V2-style scans where it differs from the official printing (issue #1539). bluefireF5ran's V2
 * scans print the new Core Set's wording (Hinder, Toughen, "find", upgrades that attach to an identity, ...), so while
 * a V2 scan is the picture on screen, Inspect shows that wording, in English and Spanish, and the official printing
 * beside it, which is the text the game plays. Faces whose text did not change are left out, so they keep the card
 * data's own text. Icons are the data's own tokens (`view/card-text-display.ts`). Flavor and traits are left out:
 * Inspect shows those from the card's own data. The V2 frame prints an upgrade's stat bonus in a box beside the text
 * (Armored Vest's +1 DEF); those faces start with the bonus as a line of its own.
 */
import { BASE_CARD_LANGUAGE, type CardLanguage } from "./card-language.js";
import type { ArtSource } from "./art-source.js";
import { V2_TEXT } from "./v2-text-data.js";

/** The stem of the V2 scan on screen (`01097b`), or null when the picture is not a V2 one. */
export function v2ScanOf(art: ArtSource | null): string | null {
  return art ? (/\/bundles\/cards-v2\/(\d{5}[a-z]?)\.png(?:\?|$)/.exec(art.url)?.[1] ?? null) : null;
}

/** The V2 wording of the picture on screen in `lang`, or null when it is not a V2 scan or its wording did not change. */
export function v2TextOf(art: ArtSource | null, lang: CardLanguage = BASE_CARD_LANGUAGE): string | null {
  const scan = v2ScanOf(art);
  return scan === null ? null : v2WordingOfScan(scan, lang);
}

/** The V2 wording in `lang` for the scan `stem`, whatever style is on. */
export function v2WordingOfScan(stem: string, lang: CardLanguage = BASE_CARD_LANGUAGE): string | null {
  return Object.hasOwn(V2_TEXT, stem) ? V2_TEXT[stem]![lang] : null;
}
