import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
// src/view/number-format.ts
/**
* Numbers as the player's language writes them: one decimal with the language's own mark ("1.8", "1,8"), and a count
* with its grouping ("1065" in English reads "1.065" in Spanish where the language groups four digits; es does not
* group four-digit numbers, so "1065").
*/
/** `value` with exactly one decimal, in `lang`'s decimal mark. */
function oneDecimal(value, lang = artLanguageNow()) {
	return new Intl.NumberFormat(lang, {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	}).format(value);
}
var countFormats = /* @__PURE__ */ new Map();
/**
* A count in `lang`'s grouping ("1,065" in English; Spanish groups from five digits, so "1065" and "12.345"). One
* formatter per language is kept: making one costs milliseconds the first time (issue #722).
*/
function formatCount(count, lang = artLanguageNow()) {
	const locale = lang === "en" ? "en-US" : lang;
	let format = countFormats.get(locale);
	if (!format) {
		format = new Intl.NumberFormat(locale);
		countFormats.set(locale, format);
	}
	return format.format(count);
}
export { oneDecimal as n, formatCount as t };
