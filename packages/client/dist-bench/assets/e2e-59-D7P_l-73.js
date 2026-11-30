import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-routed-game.ts
var ROUTED_DEV_CONFIG = {
	scenarioId: "morlock-siege",
	difficulty: "standard",
	modularSetIds: ["military_grade", "mutant_slayers"],
	players: [{ starterDeckId: "core-she-hulk-aggression" }],
	seed: 5,
	stack: { players: { 0: ids("01054", "01054", "01053", "01053") } }
};
var STRIKES = ["01054", "01053"];
/** Each turn: hero form, one basic attack on the active villain, end turn; stops when a card sits under an environment. */
async function startRoutedDevGame(store) {
	await store.start(ROUTED_DEV_CONFIG);
	for (let step = 0; step < 200; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		if (game.villainArea.some((id) => (game.instances[id]?.tucked.length ?? 0) > 0)) return;
		const pick = (kind) => turn.legal.find((entry) => entry.action.kind === kind);
		const flip = pick("changeForm");
		const attack = pick("basicAttack");
		const strike = turn.legal.find((entry) => entry.action.kind === "playCard" && STRIKES.includes(codeOf(game, entry.action.instanceId)));
		const villainId = game.activeVillainId;
		if (flip && game.players[0].identity.form === "alterEgo") await store.dispatch(flip.example);
		else if (strike) await store.dispatch(strike.example);
		else if (attack && attack.targets.includes(villainId)) await store.dispatch({
			...attack.example,
			targetInstanceId: villainId
		});
		else {
			const end = pick("endTurn");
			if (!end) return;
			await store.dispatch(end.example);
		}
	}
}
export { ROUTED_DEV_CONFIG, startRoutedDevGame };
