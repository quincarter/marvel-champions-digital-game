import { Rc as cardId } from "./src-CjKF1qqL.js";
// src/store/dev-game-steps.ts
/**
* Playing a dev game forward on the engine's own commands (`dev-uncanny-game.ts`, `dev-in-play-cost-games.ts`): the
* shared steps. Nothing here edits a state, so every game built from them replays byte for byte like any saved game.
*/
var ids = (...codes) => codes.map((code) => cardId(code));
var copies = (code, count) => Array(count).fill(code);
var codeOf = (game, instanceId) => game.instances[instanceId]?.cardId;
/** Answers every open choice with its minimum; returns the turn's legal list, or null when the game is over. */
async function nextTurn(store) {
	for (let guard = 0; guard < 60; guard++) {
		const game = store.state.game;
		const actions = store.state.legal?.actions;
		if (!game || game.outcome || !actions) return null;
		if (actions.kind === "choice") {
			await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
			continue;
		}
		return actions.kind === "turn" ? actions : null;
	}
	return null;
}
export { nextTurn as i, copies as n, ids as r, codeOf as t };
