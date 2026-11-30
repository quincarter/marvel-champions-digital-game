import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { i as nextTurn, r as ids } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-which-ability-game.ts
var PLUMAGE_CARD = "42003";
var PLUMAGE_THWART = "42003.adaptive-plumage-action";
var PLUMAGE_ATTACK = "42003.adaptive-plumage-hero-action";
var WHICH_ABILITY_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "angel-protection" }],
	seed: 3,
	stack: { players: { 0: ids(PLUMAGE_CARD) } }
};
/** Drops the "If you are Angel / Archangel" face conditions from both of Plumage's Actions; returns the undo. */
function unscopeAdaptivePlumage() {
	const saved = [PLUMAGE_THWART, PLUMAGE_ATTACK].map((id) => {
		const definition = POOL_DEPS.abilities[id];
		const original = definition.trigger;
		const { while: _faceCondition, ...rest } = original;
		definition.trigger = rest;
		return () => {
			definition.trigger = original;
		};
	});
	return () => saved.forEach((undo) => undo());
}
/** Plays out Angel's turn start, then flips Warren to the Angel face (the first hero face) so Plumage is playable. */
async function startWhichAbilityDevGame(store) {
	await store.start(WHICH_ABILITY_DEV_CONFIG);
	const flip = (await nextTurn(store))?.legal.find((entry) => {
		const { action } = entry;
		return action.kind === "changeForm" && typeof action.to === "object" && action.to.heroForm === 0;
	});
	if (flip) await store.dispatch(flip.example);
	await nextTurn(store);
}
export { PLUMAGE_ATTACK, PLUMAGE_CARD, PLUMAGE_THWART, WHICH_ABILITY_DEV_CONFIG, startWhichAbilityDevGame, unscopeAdaptivePlumage };
