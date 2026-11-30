import { tr as cardsInPlay } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-org-support-game.ts
/**
* A real one-seat game stopped on the board where Organizational Support (50014) can pay in more than one way (issue
* #279): Maria Hill in hero form with Grant Ward and Command Team (S.H.I.E.L.D. cards, sharing a trait with her) ready
* in play, and Organizational Support and Victoria Hand (cost 3) in hand. Played forward through the store with
* `SessionConfig.stack` and the engine's own example commands, never a state edit. Kept out of `boot.ts`;
* `dev-org-support-game.test.ts` proves it reaches that state.
*/
var ORG_SUPPORT_CARD = "50014";
var VICTORIA_HAND_CARD = "50012";
var GRANT_WARD_CARD = "50022";
var COMMAND_TEAM_CARD = "50016";
var HELD = [ORG_SUPPORT_CARD, VICTORIA_HAND_CARD];
var PLAYED = [GRANT_WARD_CARD, COMMAND_TEAM_CARD];
var ORG_SUPPORT_DEV_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "maria-hill-leadership" }],
	seed: 3,
	stack: { players: { 0: ids(GRANT_WARD_CARD, COMMAND_TEAM_CARD, "50007", "50025", ORG_SUPPORT_CARD, VICTORIA_HAND_CARD) } }
};
async function startOrgSupportDevGame(store) {
	await store.start(ORG_SUPPORT_DEV_CONFIG);
	for (let step = 0; step < 20; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		const inPlay = (code) => cardsInPlay(game).some((id) => codeOf(game, id) === code);
		const held = HELD.every((code) => me.hand.some((id) => codeOf(game, id) === code));
		if (me.identity.form === "hero" && PLAYED.every(inPlay) && held) return;
		const flip = me.identity.form === "alterEgo" ? turn.legal.find((e) => e.action.kind === "changeForm") : void 0;
		if (flip) {
			await store.dispatch(flip.example);
			continue;
		}
		const next = PLAYED.find((code) => !inPlay(code));
		const play = turn.legal.find((e) => e.action.kind === "playCard" && codeOf(game, e.action.instanceId) === next);
		if (play?.example.type === "playCard") {
			const filler = me.hand.filter((id) => ![...PLAYED, ...HELD].includes(codeOf(game, id)));
			const cost = next === "50016" ? 2 : 0;
			await store.dispatch({
				...play.example,
				payment: filler.slice(0, cost).map((fromHand) => ({ fromHand }))
			});
			continue;
		}
		const end = turn.legal.find((e) => e.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { COMMAND_TEAM_CARD, GRANT_WARD_CARD, ORG_SUPPORT_CARD, ORG_SUPPORT_DEV_CONFIG, VICTORIA_HAND_CARD, startOrgSupportDevGame };
