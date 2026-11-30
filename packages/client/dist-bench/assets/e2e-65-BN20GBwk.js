import { i as nextTurn, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-stolen-memories-game.ts
var STOLEN_MEMORIES = "11019";
var STOLEN_MEMORIES_DEV_CONFIG = {
	scenarioId: "kang",
	difficulty: "standard",
	players: [{ starterDeckId: "core-black-panther-protection" }],
	seed: 26
};
var KEEP = /* @__PURE__ */ new Set([
	"01091",
	"01078",
	"01043d"
]);
/**
* Ends the first turn in alter-ego form, so the villain phase deals Stolen Memories, and stops on the next turn. The
* end-of-turn discard down to hand size keeps the three cards the picker is about; an encounter card's "discard 1 random
* card or place threat" places threat, so the hand stays as dealt.
*/
async function startStolenMemoriesDevGame(store) {
	await store.start(STOLEN_MEMORIES_DEV_CONFIG);
	const end = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "endTurn");
	if (end) await store.dispatch(end.example);
	for (let guard = 0; guard < 60; guard++) {
		const game = store.state.game;
		const actions = store.state.legal?.actions;
		if (!game || game.outcome || actions?.kind !== "choice") return;
		const { choice } = actions;
		const keep = (optionId) => {
			const ref = choice.options.find((each) => each.optionId === optionId)?.ref;
			return ref?.kind === "card" && KEEP.has(codeOf(game, ref.instanceId));
		};
		const preferred = choice.options.filter((option) => !keep(option.optionId) && !/random/i.test(option.label));
		const pool = preferred.length >= choice.minSelections ? preferred : choice.options;
		await store.resolveChoice(pool.slice(0, choice.minSelections).map((option) => option.optionId));
	}
}
export { STOLEN_MEMORIES, STOLEN_MEMORIES_DEV_CONFIG, startStolenMemoriesDevGame };
