import { r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-gamma-blast-game.ts
var GAMMA_BLAST = "21007";
/** Spectrum's Gamma energy form upgrade. */
var GAMMA_FORM = "21002";
var GAMMA_BLAST_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "spectrum-leadership" }],
	seed: 1,
	stack: { players: { 0: ids(GAMMA_BLAST) } }
};
/** True once the response window after Gamma Blast's sentence is asking the player. */
function gammaBlastWindowReached(game) {
	return game.pendingChoice?.prompt.kind === "chooseTriggers" && game.pendingChoice.prompt.timing === "response";
}
/**
* Keeps the opening hand, changes to hero form (every choice that asks at its minimum), plays Gamma Blast on Rhino
* and stops on the first response window that asks.
*/
async function startGammaBlastDevGame(store, config = GAMMA_BLAST_DEV_CONFIG) {
	await store.start(config);
	let played = false;
	for (let step = 0; step < 80; step++) {
		const game = store.state.game;
		const actions = store.state.legal?.actions;
		if (!game || game.outcome || !actions) return false;
		if (played && gammaBlastWindowReached(game)) return true;
		if (actions.kind === "choice") {
			const { options, minSelections } = actions.choice;
			const other = options.find((o) => o.ref.kind === "card" && codeOf(game, o.ref.instanceId) !== GAMMA_FORM);
			const pick = !played && minSelections === 1 && options.some((o) => o.ref.kind === "card" && codeOf(game, o.ref.instanceId) === GAMMA_FORM) && other ? [other.optionId] : options.slice(0, minSelections).map((o) => o.optionId);
			await store.resolveChoice(pick);
			continue;
		}
		if (actions.kind !== "turn") return false;
		if (game.players[0].identity.form === "alterEgo") {
			const flip = actions.legal.find((entry) => entry.action.kind === "changeForm");
			if (!flip) return false;
			await store.dispatch(flip.example);
			continue;
		}
		const blast = actions.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === "21007");
		if (!blast || played) return false;
		played = true;
		await store.dispatch(blast.example);
	}
	return false;
}
export { GAMMA_BLAST, GAMMA_BLAST_DEV_CONFIG, gammaBlastWindowReached, startGammaBlastDevGame };
