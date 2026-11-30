import { st as parsePoolQuery } from "./session-DZB5jeGQ.js";
import { t as DeckSearchClient } from "./deck-search-client-CaGQXRr_.js";
import { n as loadCardNames, r as localizedNameOf, t as cardNamesReady } from "./card-names-BMYNKMU4.js";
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
var createPoolDocumentCache = () => /* @__PURE__ */ new WeakMap();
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
// src/view/card-pool-search.ts
/** `filter` plus the search's `field:value` terms as clauses the pool applies; the worker answers the free words. */
function withSearchClauses(filter, search) {
	const clauses = parsePoolQuery(search).clauses;
	return clauses.length > 0 ? {
		...filter,
		clauses
	} : filter;
}
/** The free words of a search, for the search worker; its `field:value` terms filter without it. */
var freeTextOf = (text) => parsePoolQuery(text).text.trim();
var CardPoolSearch = class {
	#host;
	#client;
	#ranking = null;
	#text = "";
	#version = null;
	#destroyed = false;
	/** Bumped by every request: an answer or a name load that finishes for an older one is dropped. */
	#generation = 0;
	/** The generation whose answer has landed: the free words are pending until it is the current one. */
	#answered = -1;
	/** Languages whose names did not load: the search runs without them (English only) rather than asking forever. */
	#namesGaveUp = /* @__PURE__ */ new Set();
	/** The name load in flight, shared by every request made while it runs. */
	#loading = null;
	constructor(host, client = new DeckSearchClient()) {
		this.#host = host;
		this.#client = client;
	}
	/** The text last asked for, `field:value` terms and all. */
	get text() {
		return this.#text;
	}
	/** Card id to score for the free words, or null while there are none (then every card the clauses leave is shown) or while they are pending. */
	get ranking() {
		return this.pending ? null : freeTextOf(this.#text) === "" ? null : this.#ranking;
	}
	/**
	* The text has free words whose answer has not come yet (the names are loading or the worker is ranking): there is no
	* ranking to show for them, and an older text's ranking is never offered in its place. A screen shows no matches (and
	* not "no cards match") until it ends.
	*/
	get pending() {
		return freeTextOf(this.#text) !== "" && this.#answered !== this.#generation;
	}
	/** The pool filter with the text's `field:value` terms as clauses. */
	filterFor(filter) {
		return withSearchClauses(filter, this.#text);
	}
	/**
	* Asks for the text. Its terms apply at once (the pool redraws now); its free words are ranked by the worker, once the
	* card language's names are in. The previous request is dropped first, so an older answer never lands on newer text.
	*/
	request(text) {
		this.#text = text;
		const generation = ++this.#generation;
		this.#client.cancel();
		const free = freeTextOf(text);
		if (free === "") {
			this.#ranking = null;
			this.#host.onChange();
			return;
		}
		this.#ranking = null;
		const lang = this.#host.language();
		const spec = this.#client.buildsDocuments?.() ? this.#host.documentSpec?.() : void 0;
		if (spec) this.#sendSpec(spec);
		else if (!cardNamesReady(lang) && !this.#namesGaveUp.has(lang)) {
			this.#host.onChange();
			this.#awaitNames(lang);
			return;
		}
		if (!spec) this.#sendDocuments();
		this.#client.search(free, (ranked) => {
			if (this.#destroyed || !this.#host.alive() || generation !== this.#generation || lang !== this.#host.language()) return;
			this.#ranking = new Map(ranked.map((r) => [r.id, r.score]));
			this.#answered = generation;
			this.#host.onChange();
		});
		this.#host.onChange();
	}
	/** One load of `lang`'s names for every request made meanwhile; the newest text is searched when it settles. */
	#awaitNames(lang) {
		if (this.#loading) return;
		this.#loading = loadCardNames(lang).then((loaded) => {
			this.#loading = null;
			if (!loaded) this.#namesGaveUp.add(lang);
			if (!this.#destroyed && this.#host.alive()) this.request(this.#text);
		});
	}
	/** The pool the documents come from changed (a deck's aspects, a pack loaded): the open text is ranked again. */
	refresh() {
		this.#namesGaveUp.clear();
		if (this.#text.trim() !== "") queueMicrotask(() => !this.#destroyed && this.#host.alive() && this.request(this.#text));
	}
	#sendSpec(spec) {
		if (spec.version === this.#version) return;
		this.#version = spec.version;
		this.#client.setDocumentSpec?.(spec);
	}
	#sendDocuments() {
		const { docs, version } = this.#host.documents();
		const full = `${version}:${cardNamesReady(this.#host.language()) ? "names" : "bare"}`;
		if (full === this.#version) return;
		this.#version = full;
		this.#client.setDocuments(docs, full);
	}
	/** Forgets the text and the ranking without telling the screen (it is starting over). */
	reset() {
		this.#client.cancel();
		this.#generation++;
		this.#answered = -1;
		this.#ranking = null;
		this.#text = "";
		this.#version = null;
		this.#loading = null;
		this.#destroyed = false;
	}
	/** Ends the worker and forgets the ranking (the screen closed). */
	destroy() {
		this.#destroyed = true;
		this.#generation++;
		this.#client.destroy();
		this.#ranking = null;
	}
};
export { createPoolDocumentCache as n, poolSearchDocuments as r, CardPoolSearch as t };
