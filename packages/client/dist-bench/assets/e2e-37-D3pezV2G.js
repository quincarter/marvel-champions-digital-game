import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-giant-wasp-game.ts
var HYDRA_MERCENARY = "01101";
/** Wasp's three faces: Tiny hero (0), alter-ego, Giant hero (1). */
var GIANT_FORM = { heroForm: 1 };
var GIANT_WASP_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "wsp-aggression" }],
	seed: 3,
	stack: { encounter: ids("01104", HYDRA_MERCENARY, "01104", HYDRA_MERCENARY) }
};
/** The Hydra Mercenaries engaged with the seat. */
var mercenaries = (game) => game.players[0].playArea.filter((id) => codeOf(game, id) === HYDRA_MERCENARY);
/** True once Wasp is in Giant form on her own turn with two Mercenaries engaged (the test reads the same thing). */
function giantWaspReached(game) {
	return isGiant(game) && mercenaries(game).length >= 2;
}
var isGiant = (game) => game.players[0].identity.form === "hero" && game.players[0].identity.heroFormIndex === GIANT_FORM.heroForm;
var BREAKIN_AND_TAKIN = "01107";
/** The same game for her basic thwart: Breakin' & Takin' (01107, a side scheme) comes out beside the main scheme. */
var GIANT_WASP_THWART_DEV_CONFIG = {
	...GIANT_WASP_DEV_CONFIG,
	stack: { encounter: ids("01104", BREAKIN_AND_TAKIN) }
};
/** True once Wasp is in Giant form on her own turn with Breakin' & Takin' and the main scheme both holding threat. */
function giantWaspThwartReached(game) {
	const side = game.villainArea.find((id) => codeOf(game, id) === BREAKIN_AND_TAKIN);
	const threat = (id) => game.instances[id]?.threat ?? 0;
	return isGiant(game) && side !== void 0 && threat(side) > 0 && threat(game.mainScheme.instanceId) > 0;
}
/**
* Wasp changes to her Giant face on her first turn and then ends her turns until the table is set: two Mercenaries
* engaged, or, with the thwart config, the side scheme out.
*/
async function startGiantWaspDevGame(store, config = GIANT_WASP_DEV_CONFIG, reached = giantWaspReached) {
	await store.start(config);
	for (let step = 0; step < 20; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game || reached(game)) return;
		const giant = turn.legal.find((entry) => entry.action.kind === "changeForm" && typeof entry.action.to === "object" && entry.action.to.heroForm === GIANT_FORM.heroForm);
		if (giant && !isGiant(game)) {
			await store.dispatch(giant.example);
			continue;
		}
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { BREAKIN_AND_TAKIN, GIANT_FORM, GIANT_WASP_DEV_CONFIG, GIANT_WASP_THWART_DEV_CONFIG, HYDRA_MERCENARY, giantWaspReached, giantWaspThwartReached, mercenaries, startGiantWaspDevGame };
