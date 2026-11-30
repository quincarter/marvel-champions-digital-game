import { Fa as identityCardTitledAs } from "./setup-DwgtlrGq.js";
import { i as localHeroName } from "./deck-names-D_XtwO2N.js";
import "./src-Bd5ah3Vu.js";
import { h as teamUpPairsOf } from "./team-up-model-BZr7LaEb.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as t, n as listAnd } from "./translate-7QrPtBxA.js";
// src/view/seat-recommendations.ts
/**
* Seat recommendations, shared by both seat screens (one-off Take your seats and the campaign's Sign the roster).
*
* Given who is already seated and the decks that could take the next seat, this says which candidates are worth a
* look and why: a **Team-Up** partner of a seated hero comes first (a pair is what `teamUp` keywords name; see
* `view/team-up-model.ts`), then **aspect coverage** (a deck bringing an aspect no seated deck has). A deck that
* brings neither is not recommended, and nothing is recommended before someone is seated.
*
* A pair is recognized from the *identities*, by any of an identity's titles (the engine's own name match,
* `identityCardTitledAs`), so it shows at seat time, when every hero is still in alter-ego form and the in-play
* check (`activeTeamUps`) would say no. Plain data in, plain data out; the screens only draw it.
*/
var aspectWord = (aspect) => aspectName(aspect, artLanguageNow());
/** "Team-Up: Groot and Rocket Raccoon" in the chosen language ("Equipo: Groot y Rocket Raccoon"): the names joined by the language's own "and". */
var teamUpLabelOf = (pair) => t("seats.rec.teamUpLabel", { label: listAnd(pair.names) });
var listOf = (words) => listAnd(words);
function identityOf(deck, pool) {
	const card = pool.get(deck.identityCardId);
	return card?.type === "hero_identity" ? card : null;
}
/** The hero name a deck's identity answers to: its card name, used for "in Gambit's deck". */
function heroNameOf(deck, pool) {
	const identity = identityOf(deck, pool);
	return identity ? localHeroName(identity.id, identity.name) : deck.name;
}
/** Which of a pair's two titles this deck's identity answers to, or null. */
function sideOf(deck, pair, pool) {
	const identity = identityOf(deck, pool);
	if (!identity) return null;
	if (identityCardTitledAs(identity, pair.names[0])) return 0;
	if (identityCardTitledAs(identity, pair.names[1])) return 1;
	return null;
}
function pairCatalogOf(pool) {
	const cards = [...pool.values()];
	const pairs = teamUpPairsOf(cards);
	const cardsByPair = /* @__PURE__ */ new Map();
	for (const pair of pairs) cardsByPair.set(pair.key, /* @__PURE__ */ new Set());
	for (const card of cards) {
		if (!("keywords" in card)) continue;
		for (const pair of teamUpPairsOf([card])) cardsByPair.get(pair.key)?.add(card.id);
	}
	return {
		pairs,
		cardsByPair
	};
}
/** Copies of the pair's Team-Up cards in `deck`, by card id (a card id here, not a name: two printings count). */
function copiesIn(deck, ids) {
	return deck.cards.reduce((sum, entry) => sum + (ids.has(entry.cardId) ? entry.quantity : 0), 0);
}
function cardNamesOf(ids, pool) {
	return [...new Set([...ids].map((id) => pool.get(id)?.name).filter((n) => Boolean(n)))];
}
function copiesFor(deck, seat, ids, pool) {
	const copies = copiesIn(deck, ids);
	return copies > 0 ? {
		seat,
		heroName: heroNameOf(deck, pool),
		copies
	} : null;
}
/** Every pair two seated heroes form, one entry each, in seat order. */
function seatedTeamUps(seats, pool, catalog) {
	const result = [];
	for (const pair of catalog.pairs) {
		const ids = catalog.cardsByPair.get(pair.key) ?? /* @__PURE__ */ new Set();
		const first = /* @__PURE__ */ new Map();
		seats.forEach((deck, index) => {
			if (!deck) return;
			const side = sideOf(deck, pair, pool);
			if (side !== null && !first.has(side)) first.set(side, index);
		});
		const a = first.get(0);
		const b = first.get(1);
		if (a === void 0 || b === void 0 || a === b) continue;
		const [lo, hi] = a < b ? [a, b] : [b, a];
		const inDecks = [lo, hi].flatMap((i) => {
			const copies = copiesFor(seats[i], i + 1, ids, pool);
			return copies ? [copies] : [];
		});
		result.push({
			pair,
			seats: [lo + 1, hi + 1],
			heroNames: [pair.names[a < b ? 0 : 1], pair.names[a < b ? 1 : 0]],
			cardNames: cardNamesOf(ids, pool),
			inDecks,
			label: teamUpLabelOf(pair)
		});
	}
	return result;
}
function teamUpPhrase(link) {
	const cards = listOf(link.cardNames);
	const holders = new Set(link.inDecks.map((c) => c.seat));
	if (link.inDecks.length >= 2) return t("seats.rec.inBoth", { cards });
	if (holders.size === 0) return t("seats.rec.inNeither");
	const only = link.inDecks[0];
	return t("seats.rec.onlyIn", {
		cards,
		hero: only.heroName
	});
}
/**
* Analyzes every candidate against the seated decks. `seats` is the table the candidate would join: pass it without
* the seat being replaced. A candidate whose identity is already seated is left out entirely.
*/
function analyzeSeatCandidates(seats, candidates, pool, catalog) {
	const seated = seats.map((deck, index) => ({
		deck,
		seat: index + 1
	})).filter((s) => s.deck !== null);
	const result = /* @__PURE__ */ new Map();
	if (seated.length === 0) return result;
	const seatedIdentities = new Set(seated.map((s) => s.deck.identityCardId));
	const tableAspects = [...new Set(seated.flatMap((s) => s.deck.aspects))];
	for (const candidate of candidates) {
		if (seatedIdentities.has(candidate.identityCardId)) continue;
		const teamUps = [];
		for (const pair of catalog.pairs) {
			const ownSide = sideOf(candidate, pair, pool);
			if (ownSide === null) continue;
			const partnerIndex = 1 - ownSide;
			const ids = catalog.cardsByPair.get(pair.key) ?? /* @__PURE__ */ new Set();
			for (const partner of seated) {
				if (sideOf(partner.deck, pair, pool) !== partnerIndex) continue;
				const inDecks = [copiesFor(partner.deck, partner.seat, ids, pool), copiesFor(candidate, null, ids, pool)].filter((c) => c !== null);
				teamUps.push({
					pair,
					partner: pair.names[partnerIndex],
					partnerSeat: partner.seat,
					own: pair.names[ownSide],
					cardNames: cardNamesOf(ids, pool),
					inDecks
				});
				break;
			}
		}
		const addsAspects = candidate.aspects.filter((aspect) => !tableAspects.includes(aspect));
		const bothDecks = teamUps.filter((link) => link.inDecks.length >= 2).length;
		const oneDeck = teamUps.filter((link) => link.inDecks.length === 1).length;
		const score = teamUps.length === 0 && addsAspects.length === 0 ? 0 : (teamUps.length > 0 ? 100 + teamUps.length * 10 + bothDecks * 5 + oneDeck * 2 : 0) + addsAspects.length * 10;
		const lines = [...teamUps.map((link) => t("seats.rec.lineTeamUp", {
			partner: link.partner,
			seat: link.partnerSeat,
			phrase: teamUpPhrase(link)
		})), ...addsAspects.length > 0 ? [t("seats.rec.lineAdds", {
			adds: listOf(addsAspects.map(aspectWord)),
			table: listOf(tableAspects.map(aspectWord))
		})] : []];
		let reason = "";
		if (teamUps.length > 0) {
			const names = listOf(teamUps.map((link) => link.partner));
			reason = addsAspects.length > 0 ? t("seats.rec.reasonTeamUpAdds", {
				names,
				adds: listOf(addsAspects.map(aspectWord))
			}) : teamUps.length === 1 ? t("seats.rec.reasonTeamUpPhrase", {
				names,
				phrase: teamUpPhrase(teamUps[0])
			}) : t("seats.rec.reasonTeamUpCount", {
				names,
				count: bothDecks,
				total: teamUps.length
			});
		} else if (addsAspects.length > 0) reason = t("seats.rec.reasonAdds", {
			adds: listOf(addsAspects.map(aspectWord)),
			table: listOf(tableAspects.map(aspectWord))
		});
		const cardsNote = bothDecks === teamUps.length ? t("seats.rec.cardBoth") : bothDecks + oneDeck === 0 ? t("seats.rec.cardNeither") : t("seats.rec.cardOne");
		const fewAdds = addsAspects.length <= 2;
		const addsWords = addsAspects.map(aspectWord).join(" + ");
		const addsNote = fewAdds ? t("seats.rec.adds", { adds: addsWords }) : t("seats.rec.addsCount", { count: addsAspects.length });
		const caption = teamUps.length > 0 && addsAspects.length > 0 ? fewAdds ? t("seats.rec.teamUpAdds", { adds: artLanguageNow() === "en" ? addsWords.toLowerCase() : addsWords }) : t("seats.rec.teamUpAddsCount", { count: addsAspects.length }) : teamUps.length > 0 ? cardsNote : addsNote;
		result.set(candidate.id, {
			deckId: candidate.id,
			teamUps,
			addsAspects,
			tableAspects,
			score,
			reason,
			caption,
			lines
		});
	}
	return result;
}
/** The best `limit` candidates with a positive score, Team-Up partners first, ties in the order candidates came. */
function topRecommendations(analysis, order, limit) {
	return order.map((id, index) => ({
		rec: analysis.get(id),
		index
	})).filter((entry) => entry.rec !== void 0 && entry.rec.score > 0).sort((a, b) => b.rec.score - a.rec.score || a.index - b.index).slice(0, limit).map((entry) => entry.rec);
}
/**
* Everything a seat screen needs in one call. `seated` is the table in seat order and `activeSeatIndex` the seat being
* picked: a candidate is analyzed against the table *without* that seat, so replacing a seated hero is judged against
* the others, and an empty next seat against everyone.
*/
function seatInsightsOf(input) {
	const { seated, activeSeatIndex, candidates, pool, catalog, limit } = input;
	const pairs = seatedTeamUps(seated, pool, catalog);
	const analysis = analyzeSeatCandidates(seated.filter((_, index) => index !== activeSeatIndex), candidates.map((c) => c.deck), pool, catalog);
	return {
		pairs,
		analysis,
		recommended: topRecommendations(analysis, candidates.filter((c) => c.shown).map((c) => c.deck.id), limit)
	};
}
export { seatInsightsOf as n, seatedTeamUps as r, pairCatalogOf as t };
