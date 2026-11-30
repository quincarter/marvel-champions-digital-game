import { _a as uniqueLabel, fa as cardsMatch, pa as entersPlayWhenPlayed } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as qualifiedHeroName } from "./hero-names-Ca-JpI-O.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { t as cardTypeWordOf } from "./card-type-word-CV2cGqh9.js";
// src/view/name-conflicts.ts
var identityOf = (deck, pool) => {
	const card = pool.get(deck.identityCardId);
	return card?.type === "hero_identity" ? card : null;
};
var typeWord = (card) => cardTypeWordOf(card.type);
/** Every card in any seated deck that cannot enter play because it matches a seated hero. */
function nameConflictsOf(seats, pool, tableRules) {
	const heroes = seats.map((seat) => identityOf(seat.deck, pool));
	const found = [];
	seats.forEach((seat, index) => {
		const own = heroes[index];
		const heroName = own ? qualifiedHeroName(own) : seat.deck.name;
		const seen = /* @__PURE__ */ new Set();
		for (const entry of seat.deck.cards) {
			const id = entry.cardId;
			if (seen.has(id)) continue;
			seen.add(id);
			const card = pool.get(id);
			if (!card || !entersPlayWhenPlayed(card)) continue;
			const copies = seat.deck.cards.filter((e) => e.cardId === entry.cardId).reduce((n, e) => n + e.quantity, 0);
			for (let other = 0; other < seats.length; other++) {
				const hero = heroes[other];
				if (other === index || !hero) continue;
				if (!cardsMatch(card, hero, tableRules)) continue;
				const against = qualifiedHeroName(hero);
				found.push({
					seat: index + 1,
					deckId: seat.deck.id,
					heroName,
					cardId: id,
					cardName: uniqueLabel(card),
					copies,
					identitySpecific: "aspect" in card && String(card.aspect).startsWith("hero:"),
					againstHeroName: against,
					againstSeat: other + 1,
					byTableRule: !cardsMatch(card, hero),
					line: t("nameConflict.line", {
						hero: heroName,
						card: uniqueLabel(card),
						type: typeWord(card),
						against
					})
				});
				break;
			}
		}
	});
	return found;
}
var sameChoice = (a, conflict) => a.deckId === conflict.deckId && a.cardId === conflict.cardId;
/** The conflicts the player has not answered: not kept as a resource (a replaced card is no longer in the deck). */
function unresolvedConflicts(conflicts, kept) {
	return conflicts.filter((conflict) => !kept.some((k) => sameChoice(k, conflict)));
}
/** "2 cards can't be played with these heroes". */
function conflictNoticeOf(count) {
	return tPlural("seats.conflictNotice", count);
}
/** The deck with every swap that names it applied: all copies of `from` become the same number of `to`. */
function applyDeckSwaps(deck, swaps) {
	const mine = swaps.filter((swap) => swap.deckId === deck.id);
	if (mine.length === 0) return deck;
	let cards = deck.cards;
	for (const swap of mine) {
		const copies = cards.filter((e) => e.cardId === swap.from).reduce((n, e) => n + e.quantity, 0);
		if (copies === 0) continue;
		const rest = cards.filter((e) => e.cardId !== swap.from);
		const held = rest.find((e) => e.cardId === swap.to);
		cards = held ? rest.map((e) => e === held ? {
			...e,
			quantity: e.quantity + copies
		} : e) : [...rest, {
			cardId: swap.to,
			quantity: copies
		}];
	}
	return {
		...deck,
		cards
	};
}
/**
* The sheet's one-line instruction, matched to what its rows offer: a hero's own cards can only be kept, so the line
* never promises a Replace that no row has. `teamUp[i]` is true when row i is a hero's own card that a Team-Up card
* can replace (it then counts as a row with a Replace).
*/
function sheetSubtitle(ownCard, teamUp = []) {
	const keepOnly = ownCard.map((own, i) => own && !teamUp[i]);
	if (keepOnly.length > 0 && keepOnly.every(Boolean)) return t("nameConflict.subtitleOwnOnly");
	if (keepOnly.some(Boolean) && teamUp.some(Boolean)) return t("nameConflict.subtitleMixedTeamUp");
	if (keepOnly.some(Boolean)) return t("nameConflict.subtitleMixed");
	if (teamUp.some(Boolean)) return t("nameConflict.subtitleTeamUp");
	return t("nameConflict.subtitle");
}
/** The status line of an unanswered row: a hero's own card says what can be done with it. */
function ownCardMark(heroName, teamUpReplaceable) {
	return teamUpReplaceable ? t("nameConflict.ownTeamUp", { hero: heroName }) : t("nameConflict.ownResource", { hero: heroName });
}
export { sheetSubtitle as a, ownCardMark as i, conflictNoticeOf as n, unresolvedConflicts as o, nameConflictsOf as r, applyDeckSwaps as t };
