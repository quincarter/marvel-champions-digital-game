import { Ci as CHOOSABLE_ASPECTS } from "./setup-DwgtlrGq.js";
import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import "./src-Bd5ah3Vu.js";
// src/view/community-deck-id.ts
/**
* The id a community (tested MarvelCDB) deck carries while it is only an offer and not one of the player's saved decks:
* `community:<MarvelCDB id>`. Kept apart from `community-decks-model.ts` (which imports the roster filter) so the filter
* can ask "is this a tested deck?" without an import cycle.
*/
var COMMUNITY_ID_PREFIX = "community:";
var communityDeckIdOf = (marvelcdbId) => `${COMMUNITY_ID_PREFIX}${marvelcdbId}`;
var isCommunityDeckId = (id) => id.startsWith(COMMUNITY_ID_PREFIX);
// src/view/roster-filter.ts
/**
* The plain-TS filter model behind every searchable, scrollable roster
* (docs/phase4-screen-gaps.md §2 "S8"): Title's scenario picker and hero
* seat picker today, the Decks screen's deck list and W9's deck list later.
*
* Matching is case- and accent-insensitive, and true on an empty query (a
* blank search field shows everything). Every filter function here takes the
* query as its last argument and a list of "haystacks" — the fields S8 lists
* per roster kind — so a caller only has to say *what* a row's searchable
* text is; this module is the one place that decides *how* two strings match.
*
* **Quick filters** (S8): `RosterFilter` carries one optional field per chip,
* each `&&`ed onto the text match rather than replacing it — a chip narrows
* what the search already found, it doesn't compete with it.
* - **Heroes:** `aspect` (the deck's own chosen aspect(s), `Deck.aspects` —
*   not a per-card aspect), `source` (`Deck.source.kind`), and `playableOnly`
*   ("playable now": hide a seat the engine currently blocks). `playableOnly`
*   needs to know *why* a deck is blocked, which isn't a fact about the deck
*   itself — `view/seats.ts` already computes it per seating — so
*   `heroRosterMatches` takes it as a separate `blockedBy` argument rather
*   than reading it off `Deck`. This is a *display* filter: a row hidden by
*   `playableOnly` is still exactly as blocked or seatable as it was: nothing
*   here changes `DeckOption`/`SeatOption`, it only decides what's drawn.
* - **Scenarios:** `product` (`Scenario.packCode`). `@mc/content` has no
*   `Cycle`/`Pack` data wired into the app pool yet (`pool.ts`), so "or
*   cycle" isn't buildable today; `scenarioProductsOf` derives the chip list
*   from whatever pack codes are actually present, which grows on its own as
*   packs are added.
*/
/** Strips accents and case, so "café" matches "cafe" and "ENERGY" matches "energy". */
function normalizeSearch(text) {
	return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}
/**
* True when `query` is empty, or every word of it matches one of `haystacks` the shared fuzzy way
* (`view/deck-search.ts`'s `queryScoreOf`): accents and case ignored, a typo or a letter or two left out forgiven.
*/
function matchesSearch(haystacks, query) {
	return queryScoreOf(query, { primary: haystacks }) !== null;
}
var EMPTY_ROSTER_FILTER = { text: "" };
/**
* Does `deck` pass the source chip? PRECON: the six-plus starter decks. IMPORTED: the player's own imports, not the
* community offers. BUILT: decks built here, plus the tested decks while `TESTED_COUNTS_AS_BUILT`. TESTED: only those.
*/
function heroSourceMatches(deck, source) {
	if (!source) return true;
	const tested = isCommunityDeckId(deck.id);
	if (source === "tested") return tested;
	if (source === "userBuilt") return deck.source.kind === "userBuilt" || tested;
	return !tested && deck.source.kind === source;
}
/**
* S8: "hero name, alter-ego name, deck name, aspect and source", narrowed by
* the aspect/source/playable-now chips. `blockedBy` is `view/seats.ts`'s own
* verdict for this deck at the current seating — null when it can be seated
* (or is already seated); only `playableOnly` reads it.
*/
function heroRosterMatches(deck, identity, filter, blockedBy = null) {
	const hero = identity?.type === "hero_identity" ? identity : void 0;
	if (!matchesSearch([
		deck.name,
		hero?.hero.faceName,
		hero?.alterEgo.faceName,
		...deck.aspects,
		deck.source.kind
	], filter.text)) return false;
	if (filter.aspect && !deck.aspects.includes(filter.aspect)) return false;
	if (!heroSourceMatches(deck, filter.source)) return false;
	if (filter.playableOnly && blockedBy !== null) return false;
	return true;
}
/**
* Pins the selected item(s) into a filtered list even when the filter itself
* would have excluded them (PLAN.md, "a Title filter can hide the selected
* scenario while it stays selected" — clearing the scenario search after
* typing something that didn't match the currently-chosen scenario left the
* roster with no visibly-selected row at all, even though a game with that
* scenario would still start). `items` is the *unfiltered* source list, so a
* pinned item keeps its natural position rather than always jumping to the
* top or bottom — "pinned" here means "exempted from the filter", not
* "reordered".
*/
function withSelectionPinned(items, matches, isSelected) {
	return items.filter((item) => matches(item) || isSelected(item));
}
/** The aspect chips a Heroes roster shows: only aspects some deck in `decks` actually uses (`CHOOSABLE_ASPECTS`' own order), so the row never offers an aspect nothing is built in. */
function heroAspectsOf(decks) {
	const present = new Set(decks.flatMap((deck) => deck.aspects));
	return CHOOSABLE_ASPECTS.filter((aspect) => present.has(aspect));
}
/** The source chips a deck list shows (W9's Decks & Collection, docs/phase4-screen-gaps.md §3): only kinds actually present, in a fixed reading order (precon first, since it's usually the largest group) rather than first-seen order. */
function deckSourcesOf(decks) {
	const ORDER = [
		"precon",
		"imported",
		"userBuilt"
	];
	const present = new Set(decks.map((deck) => deck.source.kind));
	return ORDER.filter((kind) => present.has(kind));
}
/**
* The product chips a Scenario roster shows: every distinct shelf the scenarios sit on, in first-seen (pool) order, or
* in `order` when given. `shelfOf` is the shelf a scenario's tile is drawn on (its `packCode` unless said otherwise): a
* custom pack's scenario is shelved by the player's placement, beside a wave or on the shared "Custom packs" shelf, so
* its chip is that shelf's, never one chip per pack (issue #966: Mephisto sat beside Trickster Takeover but had a chip
* of its own, and every installed pack added another).
*/
function scenarioProductsOf(scenarios, shelfOf = (scenario) => scenario.packCode, order) {
	const seen = [];
	for (const scenario of scenarios) {
		const code = shelfOf(scenario);
		if (!seen.includes(code)) seen.push(code);
	}
	if (!order) return seen;
	const at = (code) => {
		const index = order.indexOf(code);
		return index < 0 ? order.length : index;
	};
	return seen.map((code, index) => ({
		code,
		index
	})).sort((a, b) => at(a.code) - at(b.code) || a.index - b.index).map((entry) => entry.code);
}
export { heroSourceMatches as a, scenarioProductsOf as c, isCommunityDeckId as d, heroRosterMatches as i, withSelectionPinned as l, deckSourcesOf as n, matchesSearch as o, heroAspectsOf as r, normalizeSearch as s, EMPTY_ROSTER_FILTER as t, communityDeckIdOf as u };
