import { i as nextTurn, n as copies, r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-uncanny-game.ts
var UNCANNY_CARD = "36018";
var UNCANNY_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "storm-leadership" }, { starterDeckId: "wolverine-aggression" }],
	seed: 1,
	stack: { players: { 0: ids(UNCANNY_CARD, ...copies("36020", 3), ...copies("36019", 2)) } }
};
async function startUncannyDevGame(store) {
	await store.start(UNCANNY_DEV_CONFIG);
	await nextTurn(store);
}
/** The same hand with Storm alone at the table: one seat to play under, so nothing to ask. */
async function startUncannySoloDevGame(store) {
	await store.start({
		...UNCANNY_DEV_CONFIG,
		players: [UNCANNY_DEV_CONFIG.players[0]]
	});
	await nextTurn(store);
}
export { UNCANNY_CARD, UNCANNY_DEV_CONFIG, startUncannyDevGame, startUncannySoloDevGame };
