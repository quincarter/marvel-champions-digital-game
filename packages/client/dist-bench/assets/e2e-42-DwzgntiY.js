import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-iron-lad-game.ts
var IRON_LAD = "56052";
var IRON_LAD_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "hulkling-protection" }],
	seed: 7,
	stack: { players: { 0: ids(IRON_LAD, "56051", "56048", "56049", "56050") } }
};
var ANEKA = "51022";
var ANEKA_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "bp-justice" }],
	seed: 7,
	stack: { players: { 0: ids(ANEKA, "51027", "51028", "51029", "51019") } }
};
/** The dev games that end on an ability not offered (#431), by the ally that attacks. */
var NOT_OFFERED_GAMES = {
	"iron-lad": {
		code: IRON_LAD,
		config: IRON_LAD_CONFIG
	},
	aneka: {
		code: ANEKA,
		config: ANEKA_CONFIG
	}
};
/**
* Starts the game, plays Iron Lad and attacks with him; returns the attack's events (its choices answered with their
* minimum), or null when the path did not get there. `answer` false leaves the attack's first choice open.
*/
var playIronLadAttack = (store, answer = true) => playAllyAttack(store, "iron-lad", answer);
/** `playIronLadAttack` for any of `NOT_OFFERED_GAMES`. */
async function playAllyAttack(store, game, answer = true) {
	const { code, config } = NOT_OFFERED_GAMES[game];
	await store.start(config);
	let turn = await nextTurn(store);
	const state = () => store.state.game;
	const play = turn?.legal.find((entry) => entry.action.kind === "playCard" && codeOf(state(), entry.action.instanceId) === code);
	if (!play || play.example.type !== "playCard") return null;
	const lad = play.example.cardInstanceId;
	await store.dispatch(play.example);
	if (!state().players[0].playArea.includes(lad)) return null;
	turn = await nextTurn(store);
	const attack = turn?.legal.find((entry) => entry.action.kind === "basicAttack" && entry.action.instanceId === lad);
	if (!attack) return null;
	await store.dispatch(attack.example);
	const events = [...store.state.lastEvents];
	for (let guard = 0; answer && guard < 10 && store.state.legal?.actions.kind === "choice"; guard++) {
		const choice = store.state.legal.actions.choice;
		await store.resolveChoice(choice.options.slice(0, Math.max(1, choice.minSelections)).map((o) => o.optionId));
		events.push(...store.state.lastEvents);
	}
	return events;
}
export { ANEKA, ANEKA_CONFIG, IRON_LAD, IRON_LAD_CONFIG, NOT_OFFERED_GAMES, playAllyAttack, playIronLadAttack };
