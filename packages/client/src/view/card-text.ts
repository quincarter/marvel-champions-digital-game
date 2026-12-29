/**
 * Localized card text for display (issue #391): the name, rules text and flavor text a Spanish player reads beside a
 * card (the Inspect sheet, the hover popover's paper stand-in, a generated face), from MarvelCDB's Spanish site. The
 * table is a data module fetched on first use, only when the card language is not English, so an English session never
 * pays for it; until it arrives, and for any face it lacks, the English card data shows, the way the card art falls
 * back. The rules engine never reads it: it is display text only.
 */
import type { AnyCard } from "@mc/content";
import { uniqueLabel } from "@mc/engine";
import { BASE_CARD_LANGUAGE, type CardLanguage } from "../art/card-language.js";
import { LazyTables, type BringInOptions } from "../art/lazy-tables.js";

/** One printed face's text in a language: `n` the name, `t` the rules text, `f` the flavor text, each when translated. */
export interface LocalizedFace {
  readonly n?: string;
  readonly t?: string;
  /** Fingerprint of the English rules text `t` translates (`textFingerprint`); `t` shows only on a face that matches. */
  readonly e?: string;
  /** For a face with no rules text: fingerprint of the English flavor `f` translates. */
  readonly g?: string;
  readonly f?: string;
}

/**
 * FNV-1a over the text's letters and digits, lowercased, in base 36: the generator's `fingerprint`
 * (`packages/content/scripts/card-text-es.ts`), which a test pins to the same value.
 */
export function textFingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (const char of text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "")) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

type TextTable = Readonly<Record<string, LocalizedFace>>;

/** Brings in a language's text table; the default is the generated data module (tests inject their own). */
type TextImporter = (lang: CardLanguage) => Promise<TextTable>;
const importText: TextImporter = (lang) =>
  lang === "es" ? import("../content/card-text-es.js").then((m) => m.CARD_TEXT_ES) : Promise.resolve({});
const tables = new LazyTables<CardLanguage, TextTable>(importText);

/** Whether `localizedFaceOf` can answer for `lang` now (English needs nothing). */
export const cardTextReady = (lang: CardLanguage): boolean => lang === BASE_CARD_LANGUAGE || tables.ready(lang);

/**
 * Loads the language's text table. Resolves true once it is loaded (at once for English and for a table already
 * loaded) and false when the import failed: a failure is not cached, so the next call retries.
 */
export function loadCardText(lang: CardLanguage, importer: TextImporter = importText): Promise<boolean> {
  return cardTextReady(lang) ? Promise.resolve(true) : tables.load(lang, importer);
}

/**
 * Loads the language's text in the background and redraws the screens built meanwhile with the English fallback once it
 * is in (`LazyTables.bringIn`). The session calls this at boot and on every change of card language.
 */
export function bringInCardText(
  lang: CardLanguage,
  opts: BringInOptions & { readonly importer?: TextImporter } = {},
): void {
  if (!cardTextReady(lang)) tables.bringIn(lang, opts, opts.importer);
}

/** The printed face's text in `lang` (by its MarvelCDB code) when the table is loaded and has it, else null. */
export function localizedFaceOf(code: string | null, lang: CardLanguage): LocalizedFace | null {
  if (code === null || lang === BASE_CARD_LANGUAGE) return null;
  return tables.get(lang)?.[code] ?? null;
}

/** Test hook: forget loaded tables. */
export function resetCardTextForTest(): void {
  tables.reset();
}

/**
 * A card's list label (`uniqueLabel`, "Black Panther (T'Challa)") with its title in `lang` where the text table has it:
 * the deck builder's and the deck list's rows, beside a Spanish scan. The qualifier stays as printed.
 */
export function localizedLabelOf(card: AnyCard, lang: CardLanguage): string {
  const label = uniqueLabel(card);
  const name = localizedFaceOf(card.id as string, lang)?.n;
  return name !== undefined && label.startsWith(card.name) ? name + label.slice(card.name.length) : label;
}
