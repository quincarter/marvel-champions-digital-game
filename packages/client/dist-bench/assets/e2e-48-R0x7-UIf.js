import { z as WAVE7_STARTER_DECKS } from "./src-CjKF1qqL.js";
import { i as nextTurn, r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-off-turn-game.ts
/**
* A real two-seat game stopped on the board at the start of round 2, on Spider-Man's turn, with Deadpool (hero form)
* holding Mulligan (44048, "Action: discard your hand, then draw up to your hand size"): an Action event the
* waiting seat may play during another player's turn (RRG 1.8 "Player Turn", pp. 34-35; docs/phase7-wave7.md §4.1).
* Played forward through the store with `SessionConfig.stack`, never a state edit, so it replays byte for byte like
* any saved game. `dev-off-turn-game.test.ts` proves it reaches the state.
*/
var MULLIGAN_CARD = "44048";
var DEADPOOL_DECK = WAVE7_STARTER_DECKS.find((deck) => deck.id === "deadpool-pool");
var PRECON_CODES = DEADPOOL_DECK.cards.flatMap((entry) => Array(entry.quantity).fill(entry.cardId));
var MULLIGAN_DECK = (() => {
	const deck = [...PRECON_CODES];
	for (let swapped = 0; swapped < 2; swapped++) deck[deck.indexOf("44017")] = MULLIGAN_CARD;
	return deck;
})();
var OFF_TURN_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "core-spider-man-justice" }, {
		identityCardId: DEADPOOL_DECK.identityCardId,
		deck: MULLIGAN_DECK,
		aspects: ["pool"]
	}],
	seed: 3,
	stack: { players: { 1: ids(MULLIGAN_CARD, MULLIGAN_CARD) } }
};
/** Round 1 is played out (Deadpool flips to hero form on his own turn), so round 2 opens on Spider-Man's turn. */
async function startOffTurnDevGame(store) {
	await store.start(OFF_TURN_DEV_CONFIG);
	for (let step = 0; step < 30; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const active = game.players.find((player) => player.playerId === store.state.legal?.playerId);
		if (game.round >= 2 && active === game.players[0]) return;
		const flip = active?.identity.form === "alterEgo" ? turn.legal.find((e) => e.action.kind === "changeForm") : null;
		if (flip && active === game.players[1]) {
			await store.dispatch(flip.example);
			continue;
		}
		const end = turn.legal.find((e) => e.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { MULLIGAN_CARD, OFF_TURN_DEV_CONFIG, startOffTurnDevGame };
