import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-tech-hand-game.ts
var TECH = /* @__PURE__ */ new Set([
	"01035",
	"01037",
	"01039"
]);
var TECH_HAND_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "core-iron-man-aggression" }],
	seed: 1,
	stack: { players: { 0: ids("01035", "01037", "01039", "01088", "01089", "01090", "01054", "01054") } }
};
async function startTechHandGame(store) {
	await store.start(TECH_HAND_CONFIG);
	for (let step = 0; step < 12; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		if (me.identity.form === "alterEgo") {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (!flip) return;
			await store.dispatch(flip.example);
			continue;
		}
		if ((game.instances[me.identity.instanceId]?.attachments ?? []).filter((id) => TECH.has(codeOf(game, id))).length >= 2) return;
		const tech = turn.legal.find((entry) => entry.action.kind === "playCard" && TECH.has(codeOf(game, entry.action.instanceId)));
		if (!tech) return;
		await store.dispatch(tech.example);
	}
}
export { TECH_HAND_CONFIG, startTechHandGame };
