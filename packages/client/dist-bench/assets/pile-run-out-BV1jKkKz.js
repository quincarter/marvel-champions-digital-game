import { $ as handSize, Hr as stepThreeDealCount, Oa as getsBoostCard, Z as getInstance, ot as isMinion, tr as cardsInPlay, z as activeEncounterDeck } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
// src/view/pile-run-out.ts
/**
* Piles the next round will empty (issue #769): the encounter deck and a player's deck, tinted light red on the table.
*
* Running out has a price (RRG 1.8 "Encounter Deck", "Player Deck"): the encounter discard is shuffled back in and an
* acceleration token goes on the main scheme; a player's deck is refilled from their discard and they are dealt an
* extra encounter card. This module only counts what the round takes; the engine stays the authority on what happens.
*
* The count is a forecast, not a rule: it does not know about card abilities that draw or deal more.
*/
var livePlayers = (state) => state.players.filter((player) => !player.eliminated);
/**
* What the next villain phase deals from the encounter deck, mirroring the engine's own steps:
* - Step 2 boost cards: only the active villain activates, once per player (RRG 1.8 "Activation", p. 6; with several
*   villains in play, MC45 "Active Villain" and MC21: only the active one activates), and each minion engaged with a
*   live player whose activation gets a boost card (`getsBoostCard`: Villainous, gained or printed, RRG 1.8
*   "Villainous", p. 47).
* - Step 3: one card per player, X more each at heroic level X (RRG 1.8 "Modes of Play", p. 28), and one more per
*   hazard icon in play in total, "not one card per player" (RRG 1.8 "Hazard Icon", p. 21) — the engine's
*   `executeDealEncounterCards` count.
* Stunned or confused activations, extra or withheld boost cards and surge are left out: an estimate, not a promise.
*/
function encounterDemandOf(state, deps) {
	const live = livePlayers(state);
	const players = live.length;
	const liveIds = new Set(live.map((player) => player.playerId));
	const boost = (state.villains.length > 0 ? players : 0) + cardsInPlay(state).filter((id) => {
		const engagedWith = getInstance(state, id)?.engagedWith ?? null;
		return isMinion(state, id) && engagedWith !== null && liveIds.has(engagedWith) && getsBoostCard(state, deps, id);
	}).length;
	const dealt = stepThreeDealCount(state, deps);
	return {
		total: boost + dealt,
		boost,
		dealt
	};
}
/** The encounter deck (and so its discard, which gets shuffled in) runs out when the round takes at least as many cards as it holds. */
function encounterRunsOut(state, deps) {
	const demand = encounterDemandOf(state, deps).total;
	return demand > 0 && demand >= activeEncounterDeck(state).deck.length;
}
/**
* A player's deck runs out when the end-of-round draw takes its last card. The draw is "until they have a number
* of cards in hand equal to their hand size" (RRG 1.8 "Player Phase", end of turn), so it is hand size less the cards
* held now: a floor, since the player may still play or discard cards this turn and draw more.
*/
function playerDeckRunsOut(state, deps, playerId) {
	const player = state.players.find((candidate) => candidate.playerId === playerId);
	if (player === void 0 || player.eliminated) return false;
	const draw = handSize(state, playerId, deps) - player.hand.length;
	return draw > 0 && draw >= player.deck.length;
}
export { playerDeckRunsOut as n, encounterRunsOut as t };
