import { i as nextTurn, r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-upgraded-drones-game.ts
var UPGRADED_DRONES_CONFIG = {
	scenarioId: "ultron",
	difficulty: "standard",
	players: [{ starterDeckId: "core-iron-man-aggression" }],
	seed: 6,
	stack: { players: { 0: ids("01088", "01089", "01090") } }
};
async function startUpgradedDronesGame(store) {
	await store.start(UPGRADED_DRONES_CONFIG);
	for (let round = 0; round < 4; round++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		if (Object.values(game.instances).some((card) => card.cardId === "01142" && card.attachedTo !== null)) {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) await store.dispatch(flip.example);
			return;
		}
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { UPGRADED_DRONES_CONFIG, startUpgradedDronesGame };
