import { D as CARD_LANGUAGE_NAMES, E as CARD_LANGUAGES } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { t as GAME_URL } from "./site-urls-DNRKsixW.js";
// src/view/language-button.ts
/**
* The card language button (#337, `scenes/language-button.ts`) and what it opens (`scenes/language-popup.ts`): the
* pure parts. The button is a globe and the language's code ("EN", "ES"), never a national flag: a flag names a
* country, not a language. It sits in the top bar just left of the music button, on every screen that leaves the music
* button a slot.
*
* On the web, where the bundle carries every language, a tap opens a list to pick from. In a native installer, which
* carries one language, a tap opens "Other languages" instead: why each language is its own download, and where to get
* the others.
*/
/** The downloads page, whose files carry the language in their names (`MarvelChampions-1.2.3-ES-Android.apk`). */
var DOWNLOADS_URL = "https://github.com/quincarter/marvel-champions-digital-game/releases/latest";
/** The production web version, which carries every language. */
var WEB_VERSION_URL = GAME_URL;
/** "EN", "ES": what the button says beside its globe. */
function languageCodeOf(language) {
	return language.toUpperCase();
}
/** The button's width: a globe and two letters, a little narrower on a phone's crowded bar. */
function languageButtonWidth(musicSlot) {
	return musicSlot.width >= 44 ? 58 : 52;
}
/** The language button's slot: the music button's height, just left of it. */
function languageSlotBeside(music, gap = 8) {
	const width = languageButtonWidth(music);
	return {
		x: music.x - gap - width,
		y: music.y,
		width,
		height: music.height
	};
}
/**
* What a tap on the button opens: the list when this bundle carries more than one language on the web, else the
* "Other languages" note. `forceInfo` is the dev-only `?nativelang` link, to look at the native note in a browser.
*/
function languagePopupMode(carried, native, forceInfo = false) {
	return !forceInfo && !native && carried > 1 ? "menu" : "info";
}
/**
* The dropdown: under the button, its right edge on the button's, kept on screen, wide enough for its widest name
* (`labelWidth`) and the button itself.
*/
function languageMenuLayout(button, count, screen, rowHeight, labelWidth) {
	const width = Math.min(screen.width - 16, Math.max(button.width + 40, labelWidth + 56));
	const height = count * rowHeight + (count + 1) * 6;
	const x = Math.max(8, Math.min(button.x + button.width - width, screen.width - 8 - width));
	const y = Math.min(button.y + button.height + 4, Math.max(8, screen.height - 8 - height));
	const rows = [];
	for (let i = 0; i < count; i += 1) rows.push({
		x: x + 6,
		y: y + 6 + i * (rowHeight + 6),
		width: width - 12,
		height: rowHeight
	});
	return {
		box: {
			x,
			y,
			width,
			height
		},
		rows
	};
}
/** A row of the list: the language's own name, with the current one marked in words and shape, not colour. */
function languageRowLabel(language, current) {
	return language === current ? `✓ ${CARD_LANGUAGE_NAMES[language]}` : CARD_LANGUAGE_NAMES[language];
}
/** "English and Español" / "A, B and C"; `and` is the language's own word, with its spaces. */
function joinNames(names, and = " and ") {
	if (names.length <= 1) return names[0] ?? "";
	return `${names.slice(0, -1).join(", ")}${and}${names.at(-1)}`;
}
/** The "Other languages" note's paragraphs, for the language this install carries, in the app's language. */
function otherLanguagesParagraphs(current) {
	const all = joinNames(CARD_LANGUAGES.map((language) => CARD_LANGUAGE_NAMES[language]), t("language.info.and"));
	const tags = joinNames(CARD_LANGUAGES.map((language) => `-${language.toUpperCase()}-`), t("language.info.or"));
	return [
		t("language.info.p1", {
			all,
			current: CARD_LANGUAGE_NAMES[current]
		}),
		t("language.info.p2", { all }),
		t("language.info.p3"),
		t("language.info.p4", { tags })
	];
}
export { languagePopupMode as a, otherLanguagesParagraphs as c, languageMenuLayout as i, WEB_VERSION_URL as n, languageRowLabel as o, languageCodeOf as r, languageSlotBeside as s, DOWNLOADS_URL as t };
