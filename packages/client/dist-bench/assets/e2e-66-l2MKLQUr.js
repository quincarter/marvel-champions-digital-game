import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-sync-ratio-game.ts
/** Speed-Metal Alloy, the cheapest Interface. */
var INTERFACE = "31012";
var SYNC_RATIO_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "spdr-protection" }],
	seed: 1,
	stack: { players: { 0: ids(INTERFACE) } }
};
async function startSyncRatioGame(store) {
	await store.start(SYNC_RATIO_CONFIG);
	let played = false;
	for (let step = 0; step < 12; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		if (game.players[0].identity.form === "alterEgo") {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (!flip) return;
			await store.dispatch(flip.example);
			continue;
		}
		if (played) {
			const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
			if (end && game.round === 1) await store.dispatch(end.example);
			else return;
			continue;
		}
		const interfaceCard = turn.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === INTERFACE);
		if (!interfaceCard) return;
		await store.dispatch(interfaceCard.example);
		played = true;
	}
}
export { SYNC_RATIO_CONFIG, startSyncRatioGame };
