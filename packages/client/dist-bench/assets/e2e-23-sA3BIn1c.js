import { i as nextTurn } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-angel-game.ts
var ANGEL_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "angel-protection" }],
	seed: 3
};
async function startAngelDevGame(store) {
	await store.start(ANGEL_DEV_CONFIG);
	await nextTurn(store);
}
export { ANGEL_DEV_CONFIG, startAngelDevGame };
