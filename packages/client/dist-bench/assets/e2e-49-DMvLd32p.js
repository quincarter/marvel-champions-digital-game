import { t as appSession } from "./session-DZB5jeGQ.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-option-reasons-game.ts
/**
* The `?screen=board&fixture=option-reasons` dev jump (#412): a real Spider-Man game against Rhino that plays Nick Fury
* on the first turn, before any threat is on a scheme, so his "choose one" lists "Remove 2 threat from a scheme"
* disabled with why beside the two options offered. Played forward on the engine's own commands from a stacked setup.
*/
/** Plays the game up to Nick Fury's choice. Shared with the test that reads the choice. */
async function playToNickFuryChoice(store) {
	await store.start({
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{ starterDeckId: "core-spider-man-justice" }],
		seed: 1,
		stack: { players: { 0: ids("01084") } }
	});
	const turn = await nextTurn(store);
	const game = store.state.game;
	if (game.instances[game.mainScheme.instanceId].threat > 0) return;
	const fury = turn?.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === "01084");
	if (fury) await store.dispatch(fury.example);
}
async function startDevOptionReasonsGame() {
	await playToNickFuryChoice(appSession().store);
}
export { playToNickFuryChoice, startDevOptionReasonsGame };
