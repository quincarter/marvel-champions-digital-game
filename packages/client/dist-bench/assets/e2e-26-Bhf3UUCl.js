import { z as WAVE7_STARTER_DECKS } from "./src-CjKF1qqL.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-break-time-game.ts
/**
* A real one-seat game stopped on the board with Deadpool in alter-ego form on his own turn and Break Time (44046,
* "report the minutes you were away") in hand: playing it asks the player a whole-number `reportFact` question
* (docs/phase7-wave7.md §3.83). Played forward through the store with `SessionConfig.stack` (the opening hand), never a
* state edit, so it replays byte for byte like any saved game. `dev-break-time-game.test.ts` proves it reaches the state.
*/
var BREAK_TIME_CARD = "44046";
var DEADPOOL_DECK = WAVE7_STARTER_DECKS.find((deck) => deck.id === "deadpool-pool");
var PRECON_CODES = DEADPOOL_DECK.cards.flatMap((entry) => Array(entry.quantity).fill(entry.cardId));
var BREAK_TIME_DECK = [
	...PRECON_CODES.slice(0, PRECON_CODES.indexOf("44017")),
	BREAK_TIME_CARD,
	...PRECON_CODES.slice(PRECON_CODES.indexOf("44017") + 1)
];
/** Deadpool's 'Pool precon with one copy of a 44017 swapped for Break Time, which keeps the deck the same size. */
var BREAK_TIME_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{
		identityCardId: DEADPOOL_DECK.identityCardId,
		deck: BREAK_TIME_DECK,
		aspects: ["pool"]
	}],
	seed: 3,
	stack: { players: { 0: ids(BREAK_TIME_CARD) } }
};
/** The same game with a second hero beside Deadpool, so Break Time's 3 per player costs 3 × 2 = 6. */
var BREAK_TIME_TWO_PLAYER_DEV_CONFIG = {
	...BREAK_TIME_DEV_CONFIG,
	players: [...BREAK_TIME_DEV_CONFIG.players, { starterDeckId: "core-spider-man-justice" }]
};
async function startBreakTimeDevGame(store, players = 1) {
	await store.start(players === 2 ? BREAK_TIME_TWO_PLAYER_DEV_CONFIG : BREAK_TIME_DEV_CONFIG);
	for (let step = 0; step < 20; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		const held = me.hand.some((id) => codeOf(game, id) === BREAK_TIME_CARD);
		if (me.identity.form === "alterEgo" && held) return;
		const end = turn.legal.find((e) => e.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { BREAK_TIME_CARD, BREAK_TIME_DEV_CONFIG, BREAK_TIME_TWO_PLAYER_DEV_CONFIG, startBreakTimeDevGame };
