import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-multi-gun-game.ts
var MULTI_GUN = "20008";
var MULTI_GUN_ACTION = "20008.multi-gun-action";
var MULTI_GUN_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "venom-justice" }, { starterDeckId: "core-spider-man-justice" }],
	seed: 7,
	stack: {
		players: { 0: ids(MULTI_GUN, "20019", "20017") },
		encounter: ids("01104", "01104", "01101", "01102", "01105", "01105", "01103", "01101")
	}
};
/** True when the open question is Multi-Gun's choose-a-player, with a minion engaged with every seat. */
function multiGunReached(game, prompt) {
	const minions = game.players.map((seat) => seat.playArea.filter((id) => game.cardPool[codeOf(game, id)]?.type === "minion"));
	return prompt === "choosePlayer" && minions.every((list) => list.length > 0);
}
/** Starts the game and plays it forward to Multi-Gun's "Choose a player" question. */
async function startMultiGunGame(store) {
	await store.start(MULTI_GUN_CONFIG);
	for (let step = 0; step < 60; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const venom = game.players[0];
		if (store.state.legal?.playerId !== venom.playerId) {
			const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
			if (!end) return;
			await store.dispatch(end.example);
			continue;
		}
		const gun = turn.legal.find((entry) => entry.action.kind === "useAbility" && String(entry.action.abilityId) === MULTI_GUN_ACTION);
		const minionsEverywhere = game.players.every((seat) => seat.playArea.filter((id) => game.cardPool[codeOf(game, id)]?.type === "minion").length >= 2);
		if (gun && minionsEverywhere) {
			await store.dispatch(gun.example);
			const option = (store.state.legal?.actions.kind === "choice" ? store.state.legal.actions.choice : null)?.options.find((o) => o.label.startsWith("Choose a player"));
			if (option) await store.resolveChoice([option.optionId]);
			return;
		}
		const play = turn.legal.find((entry) => entry.action.kind === "playCard" && entry.example.type === "playCard" && codeOf(game, entry.action.instanceId) === MULTI_GUN);
		if (play && play.action.kind === "playCard") {
			const others = venom.hand.filter((id) => id !== play.action.instanceId);
			let played = false;
			for (let count = 0; count <= others.length && !played; count++) {
				await store.dispatch({
					...play.example,
					payment: others.slice(0, count).map((id) => ({ fromHand: id }))
				});
				if (!store.state.error) played = true;
			}
			if (played) continue;
		}
		if (venom.identity.form === "alterEgo") {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { MULTI_GUN_CONFIG, multiGunReached, startMultiGunGame };
