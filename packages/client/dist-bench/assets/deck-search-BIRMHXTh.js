// src/view/deck-search.ts
var SECONDARY_SCALE = .6;
var NOTES_SCALE = .2;
function normalizeText(text) {
	return text.replace(/\.|\/\//g, "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
var wordsOf = (text) => text.split(/[^a-z0-9]+/).filter((w) => w !== "");
function prepareField(text) {
	if (text == null) return null;
	const normalized = normalizeText(text).trim();
	return normalized === "" ? null : {
		text: normalized,
		words: wordsOf(normalized)
	};
}
var prepareFields = (texts) => (texts ?? []).flatMap((t) => {
	const field = prepareField(t);
	return field ? [field] : [];
});
function prepareDocuments(documents) {
	return documents.map((doc) => ({
		id: doc.id,
		primary: prepareFields(doc.primary),
		secondary: prepareFields(doc.secondary),
		notes: prepareFields(doc.notes)
	}));
}
/** Edit distance (insert, delete, substitute, swap of neighbours), giving up above `limit`. */
function editDistance(a, b, limit) {
	if (Math.abs(a.length - b.length) > limit) return limit + 1;
	let twoBack = [];
	let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
	for (let i = 1; i <= a.length; i++) {
		const row = [i];
		let rowMin = i;
		for (let j = 1; j <= b.length; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			let value = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
			if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, twoBack[j - 2] + 1);
			row.push(value);
			rowMin = Math.min(rowMin, value);
		}
		if (rowMin > limit) return limit + 1;
		twoBack = prev;
		prev = row;
	}
	return prev[b.length];
}
function isSubsequence(needle, haystack) {
	let at = 0;
	for (const ch of haystack) if (ch === needle[at] && ++at === needle.length) return true;
	return needle.length === 0;
}
/** How many typos a query word may carry. Short words take none ("capt" one letter from "cast" matched Black Panther). */
var typoLimitOf = (token) => token.length >= 8 ? 2 : token.length >= 5 ? 1 : 0;
/** The most letters a word may be typed without and still match (`droppedLettersOf`). */
var DROPPED_LETTERS = 2;
/** True when `token` is `word` with one or two letters left out, the first kept: "crd" in card, "sttngs" in settings. */
function droppedLettersOf(token, word) {
	return token.length >= 3 && word.length > token.length && word.length - token.length <= DROPPED_LETTERS && word[0] === token[0] && isSubsequence(token, word);
}
/** How well one query word matches one field, 0 for no match. `fuzzy` is off for notes. */
function wordScore(token, field, fuzzy, loose = false) {
	if (field.text === token) return 100;
	if (field.text.startsWith(token)) return 90;
	let best = 0;
	for (const word of field.words) {
		if (word === token) return 80;
		if (word.startsWith(token)) best = Math.max(best, 75);
	}
	if (best > 0) return best;
	if (field.text.includes(token)) return 65;
	if (!fuzzy || token.length < 3) return 0;
	const limit = typoLimitOf(token);
	for (const word of field.words) if (limit > 0 && word[0] === token[0]) {
		if (editDistance(token, word, limit) <= limit) return 45;
		if (word.length > token.length && editDistance(token, word.slice(0, token.length), limit) <= limit) return 45;
	}
	for (const word of field.words) if (droppedLettersOf(token, word)) return 40;
	if (loose && token.length >= 5 && field.text[0] === token[0] && isSubsequence(token, field.text)) best = Math.max(best, 30);
	return best;
}
/** The query's score against `doc`, or null when some word of it matches nothing. `tokens` are normalized query words. */
function scoreDocument(doc, tokens, phrase) {
	if (tokens.length === 0) return 0;
	let total = 0;
	for (const token of tokens) {
		let best = 0;
		for (const field of doc.primary) best = Math.max(best, wordScore(token, field, true, true));
		for (const field of doc.secondary) best = Math.max(best, wordScore(token, field, true) * SECONDARY_SCALE);
		for (const field of doc.notes) best = Math.max(best, wordScore(token, field, false) * NOTES_SCALE);
		if (best === 0) return null;
		total += best;
	}
	let score = total / tokens.length;
	if (tokens.length > 1) {
		for (const field of doc.primary) if (field.text === phrase) score = Math.max(score, 100);
		else if (field.text.startsWith(phrase)) score = Math.max(score, 92);
		else if (field.text.includes(phrase)) score = Math.max(score, 70);
	}
	return score;
}
/**
* How well `query` matches one item, by the same tiers as `rankDocuments`: accents and case ignored, a typo or a letter
* or two left out forgiven, every word of the query matched somewhere. Null when some word matches nothing; 0 for an
* empty query. For a short list filtered where it is drawn (the roster, the glossary, the rulebook); a long one goes
* through a search worker instead.
*/
function queryScoreOf(query, fields) {
	const phrase = normalizeText(query).trim().replace(/\s+/g, " ");
	const tokens = wordsOf(phrase);
	if (tokens.length === 0) return 0;
	return scoreDocument({
		id: "",
		primary: prepareFields(fields.primary),
		secondary: prepareFields(fields.secondary),
		notes: prepareFields(fields.notes)
	}, tokens, phrase);
}
/** Every document the query matches, best first; an empty query matches everything in the order given. */
function rankDocuments(documents, query) {
	const phrase = normalizeText(query).trim().replace(/\s+/g, " ");
	const tokens = wordsOf(phrase);
	const out = [];
	documents.forEach((doc, index) => {
		const score = scoreDocument(doc, tokens, phrase);
		if (score !== null) out.push({
			id: doc.id,
			score,
			index
		});
	});
	out.sort((a, b) => b.score - a.score || a.index - b.index);
	return out.map(({ id, score }) => ({
		id,
		score
	}));
}
/** The stateful half the worker and the synchronous fallback share: documents prepared once, then queries. */
var DeckSearchHost = class {
	#docs = [];
	setDocuments(documents) {
		this.#docs = prepareDocuments(documents);
	}
	search(query) {
		return rankDocuments(this.#docs, query);
	}
};
var isPoolResponse = (response) => "pool" in response;
/** `shelves` with each shelf's items best match first, and the shelves ordered by their best item (ties keep the order given). */
function rankShelvesByScore(shelves, scoreOf) {
	const ranked = shelves.map((shelf, index) => {
		const items = shelf.items.map((item, at) => ({
			item,
			at,
			score: scoreOf(item)
		})).sort((a, b) => b.score - a.score || a.at - b.at);
		return {
			shelf: {
				...shelf,
				items: items.map((i) => i.item)
			},
			best: items[0]?.score ?? 0,
			index
		};
	});
	ranked.sort((a, b) => b.best - a.best || a.index - b.index);
	return ranked.map((r) => r.shelf);
}
export { isSubsequence as a, queryScoreOf as c, typoLimitOf as d, isPoolResponse as i, rankDocuments as l, droppedLettersOf as n, normalizeText as o, editDistance as r, prepareDocuments as s, DeckSearchHost as t, rankShelvesByScore as u };
