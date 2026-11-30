import { Rc as cardId } from "./src-CjKF1qqL.js";
import "./src-Bd5ah3Vu.js";
import { z as activeEncounterDeck } from "./setup-DwgtlrGq.js";
import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as encounterRunsOut } from "./pile-run-out-BV1jKkKz.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { i as nextTurn, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-table-readability-game.ts
/**
* The `?screen=board&fixture=klaw-attachment` and `&fixture=player-side-scheme` dev jumps (`scenes/boot-dev-jump.ts`):
* real games played forward on the engine's own commands for the table readability screenshots (#763, #765 to #769).
* Nothing here edits a state, so each replays byte for byte from its seed and commands like any saved game.
*
* - klaw-attachment: four seats against Klaw (bomb_scare modular), everyone passing, until Solid-Sound Body (01119) is
*   attached to Klaw and the next villain phase would empty the encounter deck. Klaw prints an ATK star and his main
*   scheme accelerates, so the same board shows #766 and #765 as well.
* - player-side-scheme: Angel with Render Medical Aid (42017) stacked into his opening hand and played from it.
*/
var SOLID_SOUND_BODY = "01119";
var RENDER_MEDICAL_AID = "42017";
var KLAW_ATTACHMENT_CONFIG = {
	scenarioId: "klaw",
	difficulty: "standard",
	modularSetIds: ["bomb_scare"],
	players: [
		{ starterDeckId: "core-black-panther-protection" },
		{ starterDeckId: "core-she-hulk-aggression" },
		{ starterDeckId: "core-spider-man-justice" },
		{ starterDeckId: "core-captain-marvel-leadership" }
	],
	seed: 9
};
/** Plays on, every seat ending its turn, until the attachment is on Klaw with the encounter deck about to run out. */
async function playToKlawAttachment(store) {
	await store.start(KLAW_ATTACHMENT_CONFIG);
	for (let step = 0; step < 40; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return false;
		if (Object.values(game.instances).some((i) => i.cardId === "01119" && i.attachedTo !== null && i.attachedTo !== void 0) && encounterRunsOut(game, POOL_DEPS) && activeEncounterDeck(game).deck.length > 0) return true;
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return false;
		await store.dispatch(end.example);
	}
	return false;
}
var PLAYER_SIDE_SCHEME_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "angel-protection" }],
	seed: 3,
	stack: { players: { 0: [cardId(RENDER_MEDICAL_AID)] } }
};
/** Plays Render Medical Aid from the opening hand; true once it is in play. */
async function playToPlayerSideScheme(store) {
	await store.start(PLAYER_SIDE_SCHEME_CONFIG);
	const play = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "playCard" && codeOf(store.state.game, entry.action.instanceId) === "42017");
	if (!play) return false;
	await store.dispatch(play.example);
	await nextTurn(store);
	return true;
}
async function startDevKlawAttachmentGame() {
	return playToKlawAttachment(appSession().store);
}
async function startDevPlayerSideSchemeGame() {
	return playToPlayerSideScheme(appSession().store);
}
export { KLAW_ATTACHMENT_CONFIG, PLAYER_SIDE_SCHEME_CONFIG, RENDER_MEDICAL_AID, SOLID_SOUND_BODY, playToKlawAttachment, playToPlayerSideScheme, startDevKlawAttachmentGame, startDevPlayerSideSchemeGame };
