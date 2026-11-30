import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-stat-stars-game.ts
/** Each ally the issue shows, with the precon that holds it. */
var STAT_STAR_ALLIES = {
	cypher: {
		code: "41013",
		starterDeckId: "psylocke-justice"
	},
	chamber: {
		code: "47011",
		starterDeckId: "jubilee-justice"
	},
	clea: {
		code: "09013",
		starterDeckId: "drs-protection"
	}
};
var isStatStarAlly = (name) => name !== null && Object.hasOwn(STAT_STAR_ALLIES, name);
function statStarsConfig(ally) {
	const { code, starterDeckId } = STAT_STAR_ALLIES[ally];
	return {
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{ starterDeckId }],
		seed: 5,
		stack: { players: { 0: ids(code) } }
	};
}
/** Starts the game and plays the ally from hand on the first turn; returns its instance id, or null if it could not. */
async function startStatStarsGame(store, ally) {
	await store.start(statStarsConfig(ally));
	const { code } = STAT_STAR_ALLIES[ally];
	const turn = await nextTurn(store);
	const game = store.state.game;
	if (!turn || !game) return null;
	const play = turn.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === code);
	if (!play || play.example.type !== "playCard" || play.action.kind !== "playCard") return null;
	const allyId = play.action.instanceId;
	const others = game.players[0].hand.filter((id) => id !== allyId);
	for (let count = 0; count <= others.length; count++) {
		await store.dispatch({
			...play.example,
			payment: others.slice(0, count).map((id) => ({ fromHand: id }))
		});
		if (!store.state.error) return allyId;
	}
	return null;
}
export { STAT_STAR_ALLIES, isStatStarAlly, startStatStarsGame, statStarsConfig };
