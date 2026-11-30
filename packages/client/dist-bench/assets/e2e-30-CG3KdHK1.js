import { r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-damage-interrupt-game.ts
var DAMAGE_INTERRUPT_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "core-spider-man-justice" }],
	seed: 1,
	stack: { players: { 0: ids("01003") } }
};
/** Backflip's window open on the damage from Rhino's attack. */
function damageInterruptReached(game) {
	const prompt = game.pendingChoice?.prompt;
	return prompt?.kind === "chooseTriggers" && prompt.event.kind === "dealDamage" && prompt.event.fromAttack === true;
}
/**
* Starts the game in hero form on `store`; the returned function ends the turn and answers every choice with its
* minimum (no defender, no Spider-Sense; the end-of-turn discard from the far end, keeping Backflip) until Backflip's
* window opens. The board only collects the villain phase's
* beats while it is mounted, so the dev jump calls it once the board is up.
*/
async function startDamageInterruptGame(store) {
	await store.start(DAMAGE_INTERRUPT_CONFIG);
	if (store.state.game?.pendingChoice) await store.resolveChoice([]);
	const legal = store.state.legal?.actions;
	if (legal?.kind === "turn") {
		const flip = legal.legal.find((entry) => entry.action.kind === "changeForm");
		if (flip) await store.dispatch(flip.example);
	}
	return async () => {
		const turn = store.state.legal?.actions;
		const end = turn?.kind === "turn" ? turn.legal.find((entry) => entry.action.kind === "endTurn") : void 0;
		if (end) await store.dispatch(end.example);
		for (let step = 0; step < 30; step++) {
			const game = store.state.game;
			const actions = store.state.legal?.actions;
			if (!game || game.outcome || actions?.kind !== "choice" || damageInterruptReached(game)) return;
			const { choice } = actions;
			const picks = choice.prompt.kind === "discardDownToHandSize" ? choice.options.slice(choice.options.length - choice.minSelections) : choice.options.slice(0, choice.minSelections);
			await store.resolveChoice(picks.map((o) => o.optionId));
		}
	};
}
export { DAMAGE_INTERRUPT_CONFIG, damageInterruptReached, startDamageInterruptGame };
