import { Bc as deckId } from "./src-CjKF1qqL.js";
// ../content/src/schema/decks.ts
/** A precon is the precon case of the general deck type. The id is derived from the starter deck id, so it is stable across loads. */
function deckFromStarterDeck(starter, poolVersion) {
	return {
		id: deckId(`precon:${starter.id}`),
		name: starter.name,
		identityCardId: starter.identityCardId,
		aspects: [...starter.aspects],
		cards: starter.cards.map(({ cardId, quantity }) => ({
			cardId,
			quantity
		})),
		poolVersion,
		source: {
			kind: "precon",
			packCode: starter.packCode,
			starterDeckId: starter.id
		}
	};
}
export { deckFromStarterDeck as t };
