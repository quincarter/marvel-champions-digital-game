import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { n as en, t as es } from "./es-BWBBODjg.js";
// src/i18n/translate.ts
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
var CATALOGS = {
	en,
	es
};
/** Every language the app text has a catalog for, English first. */
var APP_LANGUAGES = Object.keys(CATALOGS);
/** `key`'s message in `catalog`, else the English one. */
function messageFrom(catalog, key) {
	return catalog[key] ?? en[key];
}
/** The message for `key` in `lang`, else in English. */
function message(key, lang = artLanguageNow()) {
	return messageFrom(CATALOGS[lang], key);
}
function fill(text, params) {
	if (params === void 0) return text;
	return text.replace(/\{(\w+)\}/g, (whole, name) => Object.hasOwn(params, name) ? String(params[name]) : whole);
}
/** `key`'s message in the current language (else English), its `{name}` placeholders filled from `params`. */
function t(key, params, lang = artLanguageNow()) {
	return fill(message(key, lang), params);
}
/**
* A message that depends on a count: the `<base>_one` / `<base>_other` entry the language's plural rule
* (`Intl.PluralRules`) picks for `count`, else its `_other`, else English's. `{count}` is filled from `count`.
* Other forms a language has (`few`, `many`) are not catalogued yet; they use `_other`.
*/
function tPlural(base, count, params, lang = artLanguageNow()) {
	return pluralFrom(CATALOGS[lang], lang, base, count, params);
}
/** `tPlural` over one catalog: the form `lang`'s rule picks, else the catalog's `_other`, else English in English's own form. */
function pluralFrom(catalog, lang, base, count, params) {
	const form = new Intl.PluralRules(lang).select(count) === "one" ? "one" : "other";
	const englishForm = new Intl.PluralRules("en").select(count) === "one" ? "one" : "other";
	return fill(catalog[`${base}_${form}`] ?? catalog[`${base}_other`] ?? en[`${base}_${englishForm}`], {
		...params,
		count: new Intl.NumberFormat(lang === "en" ? "en-US" : lang).format(count)
	});
}
/**
* "a, b and c" in the current language. English keeps the app's own form (no serial comma); other languages use
* `Intl.ListFormat` (Spanish "a, b y c", with "e" before an "i" sound).
*/
function listAnd(words, lang = artLanguageNow()) {
	if (lang === "en") return words.length <= 1 ? words[0] ?? "" : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
	return new Intl.ListFormat(lang, {
		style: "long",
		type: "conjunction"
	}).format(words);
}
export { tPlural as a, t as i, listAnd as n, message as r, APP_LANGUAGES as t };
