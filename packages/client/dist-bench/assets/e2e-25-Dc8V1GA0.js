import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-attackers-game.ts
/** Maria Hill, Spider-Woman, Hawkeye, Mockingbird: the Captain Marvel starter deck's cheaper allies. */
var ALLIES = /* @__PURE__ */ new Set([
	"01067",
	"01011",
	"01066",
	"01083"
]);
/** Allies on the table before the game stops. */
var ATTACKERS = 3;
var ATTACKERS_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "core-captain-marvel-leadership" }],
	seed: 7,
	stack: {
		players: { 0: ids("01067", "01088", "01011", "01089", "01090", "01066", "01083", "01014", "01014", "01012", "01013", "01012") },
		encounter: ids("01104", "01105", "01104", "01105")
	}
};
/** The allies in play, ready or not. */
var alliesInPlay = (game) => game.players[0].playArea.filter((id) => ALLIES.has(codeOf(game, id)));
/** True on Captain Marvel's turn in hero form with every ally ready. */
function attackersReached(game) {
	const allies = alliesInPlay(game);
	return game.players[0].identity.form === "hero" && allies.length >= 3 && allies.every((id) => !game.instances[id]?.exhausted);
}
/** Starts the game and plays it forward to Captain Marvel's turn in hero form with `ATTACKERS` ready allies. */
async function startAttackersGame(store) {
	await store.start(ATTACKERS_CONFIG);
	for (let step = 0; step < 40; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		if (attackersReached(game)) return;
		const me = game.players[0];
		let played = false;
		const costOf = (id) => {
			const card = game.cardPool[codeOf(game, id)];
			return card && "cost" in card && typeof card.cost === "number" ? card.cost : 99;
		};
		const byCost = [...turn.legal].sort((a, b) => a.action.kind === "playCard" && b.action.kind === "playCard" ? costOf(a.action.instanceId) - costOf(b.action.instanceId) : 0);
		for (const entry of byCost) {
			const action = entry.action;
			if (action.kind !== "playCard" || entry.example.type !== "playCard") continue;
			if (!ALLIES.has(codeOf(game, action.instanceId))) continue;
			const others = me.hand.filter((id) => id !== action.instanceId && !ALLIES.has(codeOf(game, id)));
			for (let count = 0; count <= others.length && !played; count++) {
				await store.dispatch({
					...entry.example,
					payment: others.slice(0, count).map((id) => ({ fromHand: id }))
				});
				if (!store.state.error) played = true;
			}
			if (played) break;
		}
		if (played) continue;
		if (alliesInPlay(game).length >= 3 && me.identity.form === "alterEgo") {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		const thwart = turn.legal.find((entry) => entry.action.kind === "basicThwart" && entry.action.instanceId === me.identity.instanceId);
		if (thwart) {
			await store.dispatch(thwart.example);
			continue;
		}
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { ATTACKERS, ATTACKERS_CONFIG, alliesInPlay, attackersReached, startAttackersGame };
