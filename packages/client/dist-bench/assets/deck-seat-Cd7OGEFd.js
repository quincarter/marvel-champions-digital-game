import { t as applyDeckSwaps } from "./name-conflicts-B6nttorr.js";
// src/view/deck-seat.ts
function corePlayerFromDeck(deck) {
	return {
		identityCardId: deck.identityCardId,
		deck: deck.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId)),
		aspects: deck.aspects,
		deckId: deck.id,
		deckName: deck.name
	};
}
/**
* A seat option as the `CorePlayer` `buildScenario`/`coreScenario` accept: a
* precon stays `{ starterDeckId }` (the shape every existing save/test already
* uses), a saved/imported deck goes through `corePlayerFromDeck`. The one
* place W2's Seats/Table setup screens (and `scenes/title.ts` before them)
* turn "which deck is in this seat" into what setup actually needs.
*/
function corePlayerForSeat(option, swaps = []) {
	const swapped = applyDeckSwaps(option.deck, swaps);
	if (swapped !== option.deck) return corePlayerFromDeck(swapped);
	return option.deck.source.kind === "precon" ? { starterDeckId: option.deck.source.starterDeckId } : corePlayerFromDeck(option.deck);
}
export { corePlayerForSeat as t };
