import { r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-engaged-target-game.ts
var REPULSOR_BLAST = "01031";
var ENGAGED_TARGET_CONFIG = {
	scenarioId: "ultron",
	difficulty: "standard",
	players: [{ starterDeckId: "core-iron-man-aggression" }, { starterDeckId: "core-spider-man-justice" }],
	seed: 1,
	stack: { players: { 0: ids("01088", "01089", "01090", REPULSOR_BLAST, REPULSOR_BLAST) } }
};
/** Starts the game and plays it forward to Repulsor Blast's choose-an-enemy question. */
async function startEngagedTargetGame(store) {
	await store.start(ENGAGED_TARGET_CONFIG);
	for (let step = 0; step < 24 && store.state.legal?.actions.kind === "choice"; step++) {
		const { choice } = store.state.legal.actions;
		await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((option) => option.optionId));
	}
	const first = store.state.legal?.actions;
	const flip = first?.kind === "turn" ? first.legal.find((entry) => entry.action.kind === "changeForm") : void 0;
	if (flip) await store.dispatch(flip.example);
	const turn = store.state.legal?.actions;
	const game = store.state.game;
	if (turn?.kind !== "turn" || !game) return;
	const blast = turn.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game, entry.action.instanceId) === REPULSOR_BLAST);
	if (blast) await store.dispatch(blast.example);
}
export { ENGAGED_TARGET_CONFIG, startEngagedTargetGame };
