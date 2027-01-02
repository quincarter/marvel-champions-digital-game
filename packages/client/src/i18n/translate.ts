/**
 * Translated app text (issue #390). `t(key)` gives a string in the language the player picked (`Settings.cardLanguage`,
 * the same setting card faces follow: `art/art-source.ts`'s `artLanguageNow`), falling back to English for any key that
 * language has no translation for yet, so a screen can be translated a piece at a time.
 *
 * English (`en.ts`) is the full catalog and the source of every key: a key it lacks doesn't compile. Other languages
 * are partial catalogs over it (`es.ts`). A `{name}` in a message is filled from `params`.
 *
 * A screen that shows translated text redraws on `language-change.ts`'s `onLanguageChange`, as card art does.
 *
 * One setting for both, deliberately for now: text follows the language card faces are drawn in, so it is clamped to
 * the languages this bundle's scans carry (all of them on the web, one in a native installer). Giving text its own,
 * unclamped source is a later choice for the owner (#390).
 */
import { artLanguageNow } from "../art/art-source.js";
import type { CardLanguage } from "../art/card-language.js";
import { en } from "./en.js";
import { es } from "./es.js";

export type Catalog = typeof en;
export type MessageKey = keyof Catalog;

export type Params = Readonly<Record<string, string | number>>;

export type PartialCatalog = Readonly<Partial<Record<MessageKey, string>>>;

export const CATALOGS: Readonly<Record<CardLanguage, PartialCatalog>> = { en, es };

/** Every language the app text has a catalog for, English first. */
export const APP_LANGUAGES = Object.keys(CATALOGS) as readonly CardLanguage[];

/** `key`'s message in `catalog`, else the English one. */
export function messageFrom(catalog: PartialCatalog, key: MessageKey): string {
  return catalog[key] ?? en[key];
}

let forcedLanguage: CardLanguage | null = null;

/** The language text is worded in: the app's, or the one `inLanguage` asks for while it runs. */
export const languageNow = (): CardLanguage => forcedLanguage ?? artLanguageNow();

/**
 * `word()` worded in `lang` rather than the app's language: for a line kept to be worded later in whichever language
 * is up then (the game log, issue #1560), which asks a helper that translates for every language it may be shown in.
 */
export function inLanguage<T>(lang: CardLanguage, word: () => T): T {
  const was = forcedLanguage;
  forcedLanguage = lang;
  try {
    return word();
  } finally {
    forcedLanguage = was;
  }
}

/** The message for `key` in `lang`, else in English. */
export function message(key: MessageKey, lang: CardLanguage = languageNow()): string {
  return messageFrom(CATALOGS[lang], key);
}

export function fill(text: string, params: Params | undefined): string {
  if (params === undefined) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : whole,
  );
}

/** `key`'s message in the current language (else English), its `{name}` placeholders filled from `params`. */
export function t(key: MessageKey, params?: Params, lang: CardLanguage = languageNow()): string {
  return fill(message(key, lang), params);
}

/** A key pair `<base>_one` / `<base>_other` in the catalog: the `<base>` a plural message is asked for by. */
export type PluralBase =
  Extract<MessageKey, `${string}_one`> extends `${infer Base}_one`
    ? Base extends string
      ? `${Base}_other` extends MessageKey
        ? Base
        : never
      : never
    : never;

/**
 * A message that depends on a count: the `<base>_one` / `<base>_other` entry the language's plural rule
 * (`Intl.PluralRules`) picks for `count`, else its `_other`, else English's. `{count}` is filled from `count`.
 * Other forms a language has (`few`, `many`) are not catalogued yet; they use `_other`.
 */
export function tPlural(base: PluralBase, count: number, params?: Params, lang: CardLanguage = languageNow()): string {
  return pluralFrom(CATALOGS[lang], lang, base, count, params);
}

// The Intl objects cost far more to make than to use, and a draw words many counts: one of each per language.
const PLURAL_RULES = new Map<string, Intl.PluralRules>();
const pluralRulesOf = (lang: string): Intl.PluralRules => {
  let rules = PLURAL_RULES.get(lang);
  if (!rules) PLURAL_RULES.set(lang, (rules = new Intl.PluralRules(lang)));
  return rules;
};
const NUMBER_FORMATS = new Map<string, Intl.NumberFormat>();
const numberFormatOf = (lang: string): Intl.NumberFormat => {
  let format = NUMBER_FORMATS.get(lang);
  if (!format) NUMBER_FORMATS.set(lang, (format = new Intl.NumberFormat(lang === "en" ? "en-US" : lang)));
  return format;
};

const LIST_FORMATS = new Map<string, Intl.ListFormat>();
const listFormatOf = (lang: string, type: "conjunction" | "disjunction"): Intl.ListFormat => {
  const key = `${lang}:${type}`;
  let format = LIST_FORMATS.get(key);
  if (!format) LIST_FORMATS.set(key, (format = new Intl.ListFormat(lang, { style: "long", type })));
  return format;
};

/** `tPlural` over one catalog: the form `lang`'s rule picks, else the catalog's `_other`, else English in English's own form. */
export function pluralFrom(
  catalog: PartialCatalog,
  lang: string,
  base: PluralBase,
  count: number,
  params?: Params,
): string {
  const form = pluralRulesOf(lang).select(count) === "one" ? "one" : "other";
  const englishForm = pluralRulesOf("en").select(count) === "one" ? "one" : "other";
  const text = catalog[`${base}_${form}`] ?? catalog[`${base}_other`] ?? en[`${base}_${englishForm}`];
  // The count in the language's own grouping ("1,065"), as `formatCount` has it.
  return fill(text, { ...params, count: numberFormatOf(lang).format(count) });
}

/** The `{name}` placeholders a message uses, sorted (the catalog test checks a translation keeps English's). */
export function placeholdersOf(text: string): string[] {
  return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort();
}

/**
 * "a, b and c" in the current language. English keeps the app's own form (no serial comma); other languages use
 * `Intl.ListFormat` (Spanish "a, b y c", with "e" before an "i" sound).
 */
export function listAnd(words: readonly string[], lang: CardLanguage = languageNow()): string {
  if (lang === "en") {
    return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  }
  return listFormatOf(lang, "conjunction").format(words);
}

/** "a, b or c" in the current language, as `listAnd` writes its own (Spanish "a, b o c", with "u" before an "o" sound). */
export function listOr(words: readonly string[], lang: CardLanguage = languageNow()): string {
  if (lang === "en") {
    return words.length <= 1 ? (words[0] ?? "") : `${words.slice(0, -1).join(", ")} or ${words[words.length - 1]}`;
  }
  return listFormatOf(lang, "disjunction").format(words);
}
