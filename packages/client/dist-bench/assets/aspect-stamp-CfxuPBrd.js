import { i as t } from "./translate-7QrPtBxA.js";
// src/view/aspect-stamp.ts
var BLACK = 1315085;
var WHITE = 16777215;
var FILL = {
	aggression: 12986408,
	justice: 16040461,
	protection: 3055183,
	leadership: 5223400,
	pool: 16027569,
	basic: 10130570
};
var FIXED_INK = {
	aggression: WHITE,
	justice: BLACK,
	pool: BLACK
};
var LABEL = {
	aggression: "aspect.aggression",
	justice: "aspect.justice",
	protection: "aspect.protection",
	leadership: "aspect.leadership",
	pool: "aspect.pool",
	basic: "aspect.basic"
};
/**
* An aspect's printed name, the one place display names come from: "'Pool" (leading apostrophe), never "Pool". Any
* other word (a hero set's "hero:...", an unknown aspect) is just capitalized.
*/
function aspectName(aspect, lang = "en") {
	const known = LABEL[aspect];
	return known ? t(known, void 0, lang) : aspect.length === 0 ? aspect : aspect.charAt(0).toUpperCase() + aspect.slice(1);
}
/** WCAG relative luminance of an 0xRRGGBB color. */
function luminanceOf(hex) {
	const channel = (value) => {
		const s = value / 255;
		return s <= .03928 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
	};
	return .2126 * channel(hex >> 16 & 255) + .7152 * channel(hex >> 8 & 255) + .0722 * channel(hex & 255);
}
function contrastRatio(a, b) {
	const [hi, lo] = [luminanceOf(a), luminanceOf(b)].sort((x, y) => y - x);
	return (hi + .05) / (lo + .05);
}
function aspectStampOf(aspect, lang = "en") {
	const fill = FILL[aspect];
	const ink = FIXED_INK[aspect] ?? (contrastRatio(fill, BLACK) >= contrastRatio(fill, WHITE) ? BLACK : WHITE);
	return {
		aspect,
		label: t(LABEL[aspect], void 0, lang),
		fill,
		ink
	};
}
/** One stamp per chosen aspect, in the deck's own order. A deck with none (an identity that builds without one) gets none. */
function aspectStampsOf(aspects, lang = "en") {
	return aspects.map((aspect) => aspectStampOf(aspect, lang));
}
/**
* A deck title without the aspect it already wears as a stamp: "Spider-Man (Justice)" → "Spider-Man". Only a
* trailing parenthetical that names exactly this deck's aspects is dropped — a player's own "(v2)" is theirs.
*/
function titleWithoutAspects(title, aspects) {
	const match = /^(.*\S)\s*\(([^()]*)\)\s*$/.exec(title);
	if (!match || aspects.length === 0) return title;
	const named = match[2].split(/\s*(?:\+|\/|,|&)\s*/).map((word) => word.trim().toLowerCase().replace(/^'/, "")).sort();
	const own = [...aspects].map((aspect) => aspect.toLowerCase()).sort();
	return named.length === own.length && named.every((word, index) => word === own[index]) ? match[1] : title;
}
export { titleWithoutAspects as i, aspectStampOf as n, aspectStampsOf as r, aspectName as t };
