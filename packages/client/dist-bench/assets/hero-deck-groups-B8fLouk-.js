import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
// src/view/hero-deck-groups.ts
/**
* Collapses `shelves` (one item per deck) to one tile per hero. A hero's tile sits where its first deck sat; later
* decks of the same hero on other shelves fold into it. The representative is the highest `rank` (the deck at the
* active seat, then one that can be seated, then the first found) so the tile never says "locked" or "at the table"
* while another of its decks is free to take.
*/
function groupShelvesByHero(shelves, heroKeyOf, rank = () => 0) {
	const decksByHero = /* @__PURE__ */ new Map();
	for (const shelf of shelves) for (const item of shelf.items) {
		const key = heroKeyOf(item);
		const decks = decksByHero.get(key);
		if (decks) decks.push(item);
		else decksByHero.set(key, [item]);
	}
	const groups = /* @__PURE__ */ new Map();
	for (const [heroKey, decks] of decksByHero) {
		let rep = decks[0];
		let best = rank(rep);
		for (const deck of decks.slice(1)) {
			const score = rank(deck);
			if (score > best) {
				rep = deck;
				best = score;
			}
		}
		groups.set(heroKey, {
			heroKey,
			decks,
			rep
		});
	}
	const placed = /* @__PURE__ */ new Set();
	const out = [];
	for (const shelf of shelves) {
		const items = [];
		for (const item of shelf.items) {
			const key = heroKeyOf(item);
			if (placed.has(key)) continue;
			placed.add(key);
			items.push(groups.get(key).rep);
		}
		if (items.length > 0) out.push({
			...shelf,
			items
		});
	}
	return {
		shelves: out,
		groups
	};
}
/**
* The pack each hero's tile belongs on: the pack of the hero's own precon, so a saved or community deck for Captain
* Marvel lands beside her precons rather than on a shelf of its own. A hero with no precon in the pool has no pack.
* `preconPackOf` returns a precon's pack code, or null for a deck that is not a precon.
*/
function heroPacksOf(items, heroKeyOf, preconPackOf) {
	const packs = /* @__PURE__ */ new Map();
	for (const item of items) {
		const pack = preconPackOf(item);
		const key = heroKeyOf(item);
		if (pack !== null && !packs.has(key)) packs.set(key, pack);
	}
	return packs;
}
/**
* What a deck's tile groups under. With no search text it is the hero, so each hero is one tile with a submenu. While
* the player is searching it is the deck itself, so every deck the search found gets its own card and none is hidden
* behind a submenu (the search already matches a deck's own name, saved or community).
*/
function heroGroupKeyOf(searching, heroKey, deckId) {
	return searching ? deckId : heroKey;
}
/**
* The tag a hero tile with several decks carries. Decks beyond the precons are counted on their own so the player sees
* at a glance that they have more than the box: "+2 DECKS" (saved, imported or community), else "2 DECKS" (all precons).
*/
function deckCountTagOf(count, nonPreconCount = 0) {
	if (count <= 1) return null;
	if (nonPreconCount > 0) return tPlural("seats.moreDecks", nonPreconCount);
	return t("seats.decksTag", { count });
}
var SOURCE_KEYS = {
	precon: "deckSource.precon",
	imported: "deckSource.imported",
	userBuilt: "deckSource.built"
};
/** One submenu row. The decision to seat stays with the scene's own pick code; this only words what the player sees. */
function heroDeckRowOf(facts) {
	const seatedElsewhere = facts.otherSeat !== null && !facts.activeSeat;
	const lock = seatedElsewhere ? null : facts.lock;
	const blocked = seatedElsewhere ? null : facts.blockedBy;
	const base = {
		deckId: facts.deckId,
		title: facts.name,
		source: facts.testedCredit ? t("deckSource.testedBy", { credit: facts.testedCredit }) : t(SOURCE_KEYS[facts.sourceKind]),
		cards: tPlural("deck.cards", facts.cardCount)
	};
	if (facts.activeSeat) return {
		...base,
		status: t("seats.inThisSeat"),
		statusKind: "ok",
		action: t("seats.actionSeated"),
		enabled: false
	};
	if (seatedElsewhere) return {
		...base,
		status: t("seats.inSeat", { seat: facts.otherSeat }),
		statusKind: "blocked",
		action: t("seats.actionSeat"),
		enabled: false
	};
	if (lock) return {
		...base,
		status: lock,
		statusKind: "locked",
		action: t("seats.actionUnlock"),
		enabled: true
	};
	if (blocked) return {
		...base,
		status: blocked,
		statusKind: "blocked",
		action: t("seats.actionSeat"),
		enabled: false
	};
	if (facts.warning) return {
		...base,
		status: facts.warning,
		statusKind: "warning",
		action: t("seats.actionSeat"),
		enabled: true
	};
	return {
		...base,
		status: t("deckStatus.legal"),
		statusKind: "ok",
		action: t("seats.actionSeat"),
		enabled: true
	};
}
export { heroPacksOf as a, heroGroupKeyOf as i, groupShelvesByHero as n, heroDeckRowOf as r, deckCountTagOf as t };
