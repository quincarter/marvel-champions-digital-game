import { t as __vitePreload } from "./preload-helper-BhofnfyO.js";
// src/view/card-names.ts
/**
* Localized card names for the deck builder's search (issue #806): a Spanish player types "La Balsa" for The Raft. The
* names are a data module fetched on first use, only when the card language is not English, so an English session
* never pays for them. `cardSearchDocumentOf` adds the local name beside the English one, and the search worker
* (accent-insensitive, `view/deck-search.ts`) matches either.
*/
var loaded = /* @__PURE__ */ new Map();
var loading = /* @__PURE__ */ new Map();
/** Whether `localizedNameOf` can answer for `lang` now (English needs nothing). */
var cardNamesReady = (lang) => lang === "en" || loaded.has(lang);
var importNames = (lang) => lang === "es" ? __vitePreload(() => import("./card-names-es-ijsP0He_.js").then((m) => m.CARD_NAMES_ES), []) : Promise.resolve({});
/**
* Loads the language's name table. Resolves true once the table is loaded (at once for English and for a table already
* loaded) and false when the import failed: a failure is not cached, so the next call retries rather than leaving the
* search English-only for the session.
*/
function loadCardNames(lang, importer = importNames) {
	if (cardNamesReady(lang)) return Promise.resolve(true);
	let pending = loading.get(lang);
	if (!pending) {
		pending = importer(lang).then((table) => {
			loaded.set(lang, table);
			loading.delete(lang);
			return true;
		}, () => {
			loading.delete(lang);
			return false;
		});
		loading.set(lang, pending);
	}
	return pending;
}
/** The card's name in `lang` when it differs from the English one and the table is loaded, else null. */
function localizedNameOf(cardId, lang) {
	return loaded.get(lang)?.[cardId] ?? null;
}
export { loadCardNames as n, localizedNameOf as r, cardNamesReady as t };
