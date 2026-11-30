import { Ks as CORE_STARTER_DECKS } from "./src-CjKF1qqL.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-assault-game.ts
/**
* A real game stopped on the board with an assault scheme and the main scheme both there to thwart, for
* `e2e/assault-thwart-preview.spec.ts` and the screenshots: She-Hulk (ATK and THW differ) with Keep Them Busy (43018,
* Assault) in hand on his own turn in hero form, the main scheme already holding threat. Played forward through the
* store with the engine's own example commands, never a state edit, so it replays like any saved game.
*/
var SHE_HULK_DECK = CORE_STARTER_DECKS.find((deck) => deck.id === "core-she-hulk-aggression");
var KEEP_THEM_BUSY = "43018";
var FILLER = "01054";
function assaultSchemeConfig() {
	const deck = SHE_HULK_DECK.cards.flatMap((entry) => Array(entry.quantity).fill(entry.cardId));
	deck[deck.indexOf(FILLER)] = KEEP_THEM_BUSY;
	return {
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{
			identityCardId: SHE_HULK_DECK.identityCardId,
			deck,
			aspects: ["aggression"]
		}],
		seed: 3,
		stack: { players: { 0: ids(FILLER, "01022", "01022", "01023", "01023", KEEP_THEM_BUSY) } }
	};
}
/** Plays forward to She-Hulk's turn in hero form holding Keep Them Busy with threat on the main scheme. */
async function startAssaultSchemeGame(store) {
	await store.start(assaultSchemeConfig());
	for (let step = 0; step < 30; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		const held = me.hand.some((id) => codeOf(game, id) === KEEP_THEM_BUSY);
		const mainThreat = game.instances[game.mainScheme.instanceId]?.threat ?? 0;
		if (me.identity.form !== "alterEgo" && held && mainThreat > 0) return;
		const next = (me.identity.form === "alterEgo" && held ? turn.legal.find((e) => e.action.kind === "changeForm") : null) ?? turn.legal.find((e) => e.action.kind === "endTurn");
		if (!next) return;
		await store.dispatch(next.example);
	}
}
export { assaultSchemeConfig, startAssaultSchemeGame };
