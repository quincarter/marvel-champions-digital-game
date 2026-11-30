// src/scenes/campaign/roster/picker-search.ts
var PickerSearch = class {
	/** The text typed. */
	query = "";
	/** The worker's ranking of the decks for `query`; null while there is none (no query, or an answer pending). */
	ranking = null;
	#client;
	#changed;
	#documentsKey = "";
	#epoch = 0;
	#closed = false;
	/** `changed` asks the screen to draw again (an answer arrived, or the ranking was cleared). */
	constructor(client, changed) {
		this.#client = client;
		this.#changed = changed;
	}
	/** A new text. */
	setQuery(text) {
		if (text === this.query) return;
		this.query = text;
		this.ranking = null;
		this.#ask(++this.#epoch);
	}
	/** The picker closed, opened for another seat, or the visit began: nothing typed, nothing pending, and answers are taken again. */
	reset() {
		this.#closed = false;
		this.query = "";
		this.ranking = null;
		this.#documentsKey = "";
		this.#epoch++;
		this.#client.cancel();
	}
	/** The visit is over: nothing answers into the screen any more. */
	close() {
		this.#closed = true;
		this.#epoch++;
		this.#client.cancel();
	}
	/** The decks the worker ranks. Handed over again only when `key` (a hash of the words) changed. */
	documents(documents, key) {
		if (key === this.#documentsKey) return;
		this.#documentsKey = key;
		this.#client.setDocuments(documents, key);
		if (this.query.trim() === "") return;
		this.ranking = null;
		this.#client.cancel();
		const epoch = ++this.#epoch;
		queueMicrotask(() => {
			if (!this.#closed && epoch === this.#epoch) this.#ask(epoch);
		});
	}
	#ask(epoch) {
		const text = this.query;
		if (text.trim() === "") {
			this.#client.cancel();
			this.ranking = null;
			this.#changed();
			return;
		}
		this.#client.search(text, (ranked) => {
			if (this.#closed || epoch !== this.#epoch || text !== this.query) return;
			this.ranking = new Map(ranked.map((r) => [r.id, r.score]));
			this.#changed();
		});
		this.#changed();
	}
};
// src/scenes/campaign/roster/search-key.ts
/** A small, stable hash of the words (FNV-1a), so the key stays short however many decks there are. */
function hashOf(text) {
	let hash = 2166136261;
	for (let index = 0; index < text.length; index++) {
		hash ^= text.charCodeAt(index);
		hash = Math.imul(hash, 16777619) >>> 0;
	}
	return hash.toString(36);
}
function searchKeyOf(poolKey, documents) {
	const words = documents.map((doc) => `${doc.id}\u0001${doc.primary.join("")}\u0001${(doc.secondary ?? []).join("")}`);
	return `${poolKey}:${documents.length}:${hashOf(words.join(""))}`;
}
export { PickerSearch as n, searchKeyOf as t };
