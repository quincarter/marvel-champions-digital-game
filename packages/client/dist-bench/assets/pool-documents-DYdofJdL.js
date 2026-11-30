import { cardNamesReady, localizedNameOf } from "./card-names-DbznCagK.js";
// src/view/card-search-document.ts
/** A card's current rules text as plain words: "[thwart]" reads "thwart", "S.H.I.E.L.D._Agent" reads "S.H.I.E.L.D. Agent". */
function plainRulesTextOf(card) {
	if (!("text" in card) || !card.text) return "";
	const text = card.text;
	return (typeof text === "string" ? text : text.current ?? "").replace(/[[\]]/g, " ").replace(/_/g, " ").replace(/\s+/g, " ").trim();
}
/** `localName` is the card's name in the player's card language when it differs (`view/card-names.ts`): searchable as a name too. */
function cardSearchDocumentOf(card, packName, localName) {
	const subtitle = "subtitle" in card && typeof card.subtitle === "string" ? card.subtitle : null;
	const traits = "traits" in card ? card.traits : [];
	const aspect = "aspect" in card && typeof card.aspect === "string" ? card.aspect : null;
	const rules = plainRulesTextOf(card);
	return {
		id: card.id,
		primary: [
			card.name,
			...localName && localName !== card.name ? [localName] : [],
			...subtitle ? [subtitle] : []
		],
		secondary: [
			...traits,
			card.type.replace(/_/g, " "),
			...aspect ? [aspect] : [],
			...packName ? [packName] : []
		],
		notes: rules ? [rules] : []
	};
}
// src/view/pool-documents.ts
const createPoolDocumentCache = () => /* @__PURE__ */ new WeakMap();
/** The documents the worker ranks for `cards` in `lang`: each card's names, traits, type and rules text. */
function poolSearchDocuments(cards, lang, packName, cache) {
	const state = `${lang}:${cardNamesReady(lang) ? "names" : "bare"}`;
	return cards.map((card) => {
		let byState = cache?.get(card);
		const cached = byState?.get(state);
		if (cached) return cached;
		const doc = cardSearchDocumentOf(card, packName(card.setCode), localizedNameOf(card.id, lang));
		if (cache) {
			if (!byState) cache.set(card, byState = /* @__PURE__ */ new Map());
			byState.set(state, doc);
		}
		return doc;
	});
}
export { createPoolDocumentCache, poolSearchDocuments };
