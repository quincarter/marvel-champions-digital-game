import { i as nextTurn, r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-slingshot-game.ts
var SLINGSHOT_CARD = "50013";
var SLINGSHOT_ACTION = "50013.slingshot-action";
var ENERGY_CARD = "50025";
var SLINGSHOT_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "maria-hill-leadership" }],
	seed: 3,
	stack: { players: { 0: ids(SLINGSHOT_CARD, ENERGY_CARD) } }
};
async function startSlingshotDevGame(store) {
	await store.start(SLINGSHOT_DEV_CONFIG);
	await nextTurn(store);
}
export { ENERGY_CARD, SLINGSHOT_ACTION, SLINGSHOT_CARD, SLINGSHOT_DEV_CONFIG, startSlingshotDevGame };
