import "./src-CjKF1qqL.js";
import "./src-Bd5ah3Vu.js";
import { Fi as validateDeck, Pi as unscriptedCards } from "./setup-DwgtlrGq.js";
import { t as deckFromStarterDeck } from "./decks-BO4Ly5jq.js";
import { w as isNotReadyCard } from "./src-DScCXzM6.js";
import { l as POOL_VERSION, y as currentStarterDecks } from "./pool-H7vPnMc2.js";
import { i as qualifiedHeroName } from "./hero-names-Ca-JpI-O.js";
import { i as t } from "./translate-7QrPtBxA.js";
// src/view/deck-list-model.ts
/**
* The Decks screen's list: every precon plus every saved deck, each carrying
* the engine's own verdict on it. Pure and Vitest-testable; no Phaser here.
*
* "Rules stay out of the client": legality (`validateDeck`) and playability
* (`unscriptedCards`) are never recomputed here, only asked of `@mc/engine` —
* the same boundary `legalActions`/`highlights.ts` already draws for the
* Board. This module's own job is smaller than it looks: fold those two
* verdicts, plus "has the pool moved under this deck", into one status a
* screen can render without itself knowing a rule.
*/
var cardName = (pool, id) => {
	return (Array.isArray(pool) ? pool.find((c) => c.id === id) : pool[id])?.name;
};
var unscriptedMessage = (unscripted, pool) => {
	if (unscripted.length === 0) return null;
	const names = unscripted.map((id) => cardName(pool, id) ?? id).slice(0, 3);
	const suffix = unscripted.length > names.length ? `, and ${unscripted.length - names.length} more` : "";
	return `Playable, but ${names.join(", ")}${suffix} ${unscripted.length === 1 ? "does" : "do"} nothing yet.`;
};
/**
* The warning as a tile can hold it: "Partly playable" for the unscripted-cards message, whose card names run past a
* shelf tile's one line (the full sentence stays on `DeckOption.warning` for roomier surfaces). Other text passes through.
*/
function shortWarningOf(warning, lang = "en") {
	return warning !== null && warning.startsWith("Playable, but") ? t("deckStatus.partly", void 0, lang) : warning;
}
/** The same deck objects every time, so `deckOptionOf` can remember their status. */
var precons = /* @__PURE__ */ new Map();
/** Every precon deck, derived from `currentStarterDecks()` (every base precon, plus those of the loaded custom packs) — never saved, since a precon is data, not something a player edits. Built once per pool version and set of loaded packs. */
function preconDecks(poolVersion = POOL_VERSION) {
	const source = currentStarterDecks();
	let known = precons.get(poolVersion);
	if (known?.source !== source) {
		known = {
			source,
			decks: source.map((starter) => deckFromStarterDeck(starter, poolVersion))
		};
		precons.set(poolVersion, known);
	}
	return known.decks;
}
/**
* Each deck's status, kept until the deck, pool, version or registry changes. A deck is replaced, never edited, when it
* is saved, and checking every deck afresh on each redraw of Decks & Collection froze its first visit for seconds on a
* slow device (#223).
*/
var options = /* @__PURE__ */ new WeakMap();
/** One deck's full status. `pool` is a real card pool (a list or `GameState.cardPool`-shaped record); `currentPoolVersion` is today's `POOL_VERSION` (or whatever the app is running). */
function deckOptionOf(deck, pool, currentPoolVersion, deps) {
	const known = options.get(deck);
	if (known && known.pool === pool && known.version === currentPoolVersion && known.deps === deps) return known.option;
	const option = checkDeck(deck, pool, currentPoolVersion, deps);
	options.set(deck, {
		pool,
		version: currentPoolVersion,
		deps,
		option
	});
	return option;
}
/** The status already worked out for `deck` against this pool, version and registry, or null when it has not been. */
function cachedDeckOption(deck, pool, currentPoolVersion, deps) {
	const known = options.get(deck);
	return known && known.pool === pool && known.version === currentPoolVersion && known.deps === deps ? known.option : null;
}
/** Remembers a status that was worked out elsewhere (a worker's `verdictOf`) so `deckOptionOf` finds it. */
function primeDeckOption(deck, pool, currentPoolVersion, deps, verdict) {
	const option = {
		...verdict,
		deck
	};
	options.set(deck, {
		pool,
		version: currentPoolVersion,
		deps,
		option
	});
	return option;
}
var identityNameOf = (deck, pool) => {
	const identityCard = Array.isArray(pool) ? pool.find((c) => c.id === deck.identityCardId) : pool[deck.identityCardId];
	return identityCard?.type === "hero_identity" ? qualifiedHeroName(identityCard) : identityCard?.name ?? null;
};
/** The stand-in for a deck whose status is on its way: the identity's name (cheap) and nothing else known. Not remembered. */
function pendingDeckOption(deck, pool) {
	return {
		deck,
		identityName: identityNameOf(deck, pool),
		legal: false,
		problems: [],
		unscripted: [],
		poolChanged: false,
		seatable: false,
		blockedReason: CHECKING_REASON,
		warning: null,
		checking: true
	};
}
function checkDeck(deck, pool, currentPoolVersion, deps) {
	return {
		...verdictOf(deck, pool, currentPoolVersion, deps),
		deck
	};
}
/** The short verdict for a deck whose hero's pack is not finished. */
var NOT_READY_REASON = "Not ready yet";
/** The blocked reason while a deck is still being checked. */
var CHECKING_REASON = "Checking this deck…";
/** The blocked reason of an illegal deck whose check names no problem. */
var NOT_LEGAL_REASON = "This deck is not legal.";
function leadsNotReadyHero(deck, pool) {
	const identityCard = Array.isArray(pool) ? pool.find((c) => c.id === deck.identityCardId) : pool[deck.identityCardId];
	return identityCard !== void 0 && isNotReadyCard(identityCard);
}
/** Everything `deckOptionOf` reports about a deck except the deck itself (which is the same object the caller already holds). */
function verdictOf(deck, pool, currentPoolVersion, deps) {
	const verdict = validateDeck(deck, pool);
	const legal = verdict.ok;
	const problems = verdict.ok ? [] : verdict.problems;
	const unscripted = legal ? unscriptedCards(deck, pool, deps) : [];
	const poolChanged = deck.poolVersion !== currentPoolVersion;
	const notReady = leadsNotReadyHero(deck, pool);
	const seatable = legal && !notReady;
	const blockedReason = notReady ? NOT_READY_REASON : legal ? null : problems[0]?.message ?? "This deck is not legal.";
	const warning = unscriptedMessage(unscripted, pool);
	return {
		identityName: identityNameOf(deck, pool),
		legal,
		problems,
		unscripted,
		poolChanged,
		seatable,
		blockedReason,
		warning
	};
}
/** Every option (precons first, in `POOL_STARTER_DECKS` order, then saved decks in the order given), each with its status. */
function deckOptionsOf(savedDecks, pool, currentPoolVersion, deps) {
	return [...preconDecks(currentPoolVersion), ...savedDecks].map((deck) => deckOptionOf(deck, pool, currentPoolVersion, deps));
}
/** The row a deck sits in, by id, among list rows that are `{ kind: "deck", option }` or something else; -1 when it is not listed (filtered out). */
function deckRowIndexOf(rows, deckId) {
	return rows.findIndex((row) => row.kind === "deck" && row.option?.deck.id === deckId);
}
export { deckOptionOf as a, leadsNotReadyHero as c, primeDeckOption as d, shortWarningOf as f, cachedDeckOption as i, pendingDeckOption as l, NOT_LEGAL_REASON as n, deckOptionsOf as o, verdictOf as p, NOT_READY_REASON as r, deckRowIndexOf as s, CHECKING_REASON as t, preconDecks as u };
