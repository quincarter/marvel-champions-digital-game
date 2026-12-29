/**
 * The written text of the V2-style scans where it differs from the official printing (issue #1539). bluefireF5ran's V2
 * scans print the new Core Set's wording (Hinder, Toughen, "find", upgrades that attach to an identity, ...), so while
 * a V2 scan is the picture on screen, Inspect shows that wording, in English and Spanish, and the official printing
 * beside it, which is the text the game plays. A face is listed when its text changed in either language, so some read
 * the same as the official printing in one of them; a face that is not listed keeps the card data's own text.
 * Icons are the data's own tokens (`view/card-text-display.ts`). Flavor and traits are left out: Inspect shows those
 * from the card's own data. The V2 frame prints an upgrade's stat bonus in a box beside the text
 * (Armored Vest's +1 DEF); those faces start with the bonus as a line of its own.
 *
 * Each language's words are a data module of their own, loaded when the V2 style is on (`session.ts`) or the card search
 * reads them (`view/search-tables.ts`), so a player on the official style does not download them to open the game.
 */
import { BASE_CARD_LANGUAGE, type CardLanguage } from "./card-language.js";
import type { ArtSource } from "./art-source.js";
import { LazyTables, type BringInOptions } from "./lazy-tables.js";
import type { CardArtStyle } from "./v2-scans.js";

type WordingTable = Readonly<Record<string, string>>;

const tables = new LazyTables<CardLanguage, WordingTable>((lang) =>
  lang === "es"
    ? import("./v2-text-es.js").then((m) => m.V2_TEXT_ES)
    : import("./v2-text-en.js").then((m) => m.V2_TEXT_EN),
);

/** Whether the V2 wording in `lang` can be read now. */
export const v2TextReady = (lang: CardLanguage): boolean => tables.ready(lang);

/** Loads the V2 wording in `lang`: true once it is in, false when the import failed (the next call tries again). */
export const loadV2Text = (lang: CardLanguage): Promise<boolean> => tables.load(lang);

/** Loads the wording Inspect shows beside the scans of `style` in `lang`, and redraws the screens once it is in. */
export function bringInV2Text(style: CardArtStyle, lang: CardLanguage, options: BringInOptions = {}): void {
  if (style === "v2") tables.bringIn(lang, options);
}

/** Test hook: forget the loaded tables. */
export const resetV2TextForTest = (): void => tables.reset();

/** The stem of the V2 scan on screen (`01097b`), or null when the picture is not a V2 one. */
export function v2ScanOf(art: ArtSource | null): string | null {
  return art ? (/\/bundles\/cards-v2\/(\d{5}[a-z]?)\.png(?:\?|$)/.exec(art.url)?.[1] ?? null) : null;
}

/**
 * The V2 wording of the picture on screen in `lang`; null for any other scan, one not listed, and before the words are in.
 */
export function v2TextOf(art: ArtSource | null, lang: CardLanguage = BASE_CARD_LANGUAGE): string | null {
  const scan = v2ScanOf(art);
  return scan === null ? null : v2WordingOfScan(scan, lang);
}

/** The V2 wording in `lang` for the scan `stem`, whatever style is on; null until `loadV2Text` has brought it in. */
export function v2WordingOfScan(stem: string, lang: CardLanguage = BASE_CARD_LANGUAGE): string | null {
  const table = tables.get(lang);
  return table && Object.hasOwn(table, stem) ? table[stem]! : null;
}
