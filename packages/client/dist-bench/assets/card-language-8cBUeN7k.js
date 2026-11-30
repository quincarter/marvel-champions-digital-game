// src/art/card-language.ts
/**
* Which language a build's card scans are printed in (issue #337).
*
* Every build has a **build language** (`MC_CARD_LANG`, default English): `assets/card-art-locales/<lang>/` is laid
* over the English scans when the build copies them (`vite-card-art.ts`), and every card the language's set lacks
* keeps its English scan, decided then and there. The app at runtime never falls back by itself.
*
* A native installer carries its build language only: the desktop shell embeds `dist/` in its executable, and two sets
* would pass GitHub's 2 GiB limit on a release asset. So each language is its own installer. The web has no such
* limit, so its build carries every language (`MC_CARD_LANGS`), each already resolved, and the player picks one at
* runtime (`Settings.cardLanguage`, `art-source.ts`'s `setArtLanguage`).
*
* Plain data with no imports, so `vite-card-art.ts` can read the list in Node too.
*/
/** The languages a build can be made in. English is the base every other language falls back to. */
const CARD_LANGUAGES = ["en", "es"];
function isCardLanguage(value) {
	return CARD_LANGUAGES.includes(value);
}
/** The language this bundle was built in. Under Vitest, which doesn't run Vite's `define`, English. */
function cardLanguage() {
	return isCardLanguage("en") ? "en" : "en";
}
export { cardLanguage as t };
