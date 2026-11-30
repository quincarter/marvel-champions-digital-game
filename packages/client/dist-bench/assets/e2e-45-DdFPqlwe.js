import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-many-abilities-game.ts
/** Alpha Flight Station, Helicarrier, Avengers Mansion, Vision: each carries an Action the player can use. */
var WANTED = /* @__PURE__ */ new Set([
	"01015",
	"01092",
	"01091",
	"01068"
]);
/** Usable abilities needed before the game stops (the RT layer shows four a page). */
var MANY_ABILITIES = 5;
var MANY_ABILITIES_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "core-captain-marvel-leadership" }],
	seed: 7,
	stack: {
		players: { 0: ids("01015", "01092", "01012", "01012", "01012", "01013", "01091", "01018", "01013", "01013", "01014", "01014", "01068", "01017", "01017", "01083", "01084", "01085") },
		encounter: ids("01104", "01105", "01104", "01105")
	}
};
/** How many usable abilities the engine lists for the active player right now. */
var usableAbilityCount = (store) => {
	const actions = store.state.legal?.actions;
	return actions?.kind === "turn" ? actions.legal.filter((entry) => entry.action.kind === "useAbility").length : 0;
};
/** The wanted cards in play (the stop condition and the test read the same thing). */
var wantedInPlay = (game) => game.players[0].playArea.filter((id) => WANTED.has(codeOf(game, id))).length;
/** Starts the game and plays it forward to Captain Marvel's turn with at least `MANY_ABILITIES` abilities usable. */
async function startManyAbilitiesGame(store) {
	await store.start(MANY_ABILITIES_CONFIG);
	for (let step = 0; step < 60; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		if (usableAbilityCount(store) >= 5) return;
		const me = game.players[0];
		let played = false;
		for (const entry of turn.legal) {
			const action = entry.action;
			if (action.kind !== "playCard" || entry.example.type !== "playCard") continue;
			if (!WANTED.has(codeOf(game, action.instanceId))) continue;
			const others = me.hand.filter((id) => id !== action.instanceId).sort((a, b) => Number(WANTED.has(codeOf(game, a))) - Number(WANTED.has(codeOf(game, b))));
			for (let count = 0; count <= others.length && !played; count++) {
				await store.dispatch({
					...entry.example,
					payment: others.slice(0, count).map((id) => ({ fromHand: id }))
				});
				if (!store.state.error) played = true;
			}
			if (played) break;
		}
		if (played) continue;
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { MANY_ABILITIES, MANY_ABILITIES_CONFIG, startManyAbilitiesGame, usableAbilityCount, wantedInPlay };
