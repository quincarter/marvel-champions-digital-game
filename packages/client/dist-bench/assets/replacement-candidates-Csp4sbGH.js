import { Fi as validateDeck, fa as cardsMatch, pa as entersPlayWhenPlayed } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { A as browsablePool } from "./session-DZB5jeGQ.js";
import { t as applyDeckSwaps } from "./name-conflicts-B6nttorr.js";
// src/view/replacement-candidates.ts
var costOf = (card) => "cost" in card && typeof card.cost === "number" ? card.cost : 0;
var hasTeamUp = (card) => "keywords" in card && card.keywords.some((k) => k.name === "teamUp");
/** A card of the hero's own identity set (its aspect is the identity's set, "hero:..."). */
var isIdentitySpecificCard = (card) => "aspect" in card && String(card.aspect).startsWith("hero:");
var aspectOf = (card) => "aspect" in card ? String(card.aspect) : "";
/** The legal replacements for one card, best first. */
function replacementCandidatesOf(input) {
	const { deck, fromCardId, seatedHeroes, identity, pool } = input;
	const from = pool.find((card) => card.id === fromCardId);
	const copies = deck.cards.filter((e) => e.cardId === fromCardId).reduce((n, e) => n + e.quantity, 0);
	if (!from || copies === 0) return [];
	const others = seatedHeroes.filter((hero) => hero.id !== identity.id);
	const otherSeatIdentityIds = others.map((hero) => hero.id);
	const ownCard = isIdentitySpecificCard(from);
	const result = [];
	for (const card of browsablePool(pool, identity, deck.aspects)) {
		if (card.name === from.name || card.id === fromCardId) continue;
		if (ownCard && !hasTeamUp(card)) continue;
		if (input.isUnlocked && !input.isUnlocked(card)) continue;
		if (input.isPlayable && !input.isPlayable(card)) continue;
		if (entersPlayWhenPlayed(card) && others.some((hero) => cardsMatch(card, hero, input.tableRules))) continue;
		const swapped = applyDeckSwaps(deck, [{
			deckId: deck.id,
			from: fromCardId,
			to: card.id
		}]);
		if (!validateDeck(swapped, pool, { otherSeatIdentityIds }).ok) continue;
		if (ownCard && validateDeck(swapped, pool).ok) continue;
		const tier = card.type === "ally" ? aspectOf(card) === aspectOf(from) ? 0 : 1 : 2;
		result.push({
			card,
			tier,
			teamUp: ownCard
		});
	}
	const target = costOf(from);
	return result.sort((a, b) => a.tier - b.tier || (a.tier === 2 ? Number(aspectOf(b.card) === aspectOf(from)) - Number(aspectOf(a.card) === aspectOf(from)) : 0) || Math.abs(costOf(a.card) - target) - Math.abs(costOf(b.card) - target) || a.card.name.localeCompare(b.card.name));
}
/** The id of the card a replacement picker preselects, or null when nothing can replace it. */
function recommendedReplacementOf(candidates) {
	return candidates[0]?.card.id ?? null;
}
export { replacementCandidatesOf as n, recommendedReplacementOf as t };
