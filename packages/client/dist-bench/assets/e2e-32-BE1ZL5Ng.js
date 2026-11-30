import { i as nextTurn, r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-dynamic-duo-game.ts
var DYNAMIC_DUO_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "luke-cage-leadership" }],
	seed: 4,
	stack: { players: { 0: ids("62022", "62023", "62024") } }
};
async function startDynamicDuoGame(store) {
	await store.start(DYNAMIC_DUO_CONFIG);
	const turn = await nextTurn(store);
	const game = store.state.game;
	if (!turn || !game || game.players[0].identity.form !== "alterEgo") return;
	const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
	if (flip) await store.dispatch(flip.example);
}
export { DYNAMIC_DUO_CONFIG, startDynamicDuoGame };
