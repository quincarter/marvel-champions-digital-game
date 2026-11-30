import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-crowded-game.ts
/** The permanents a seat can put on the table in alter-ego form. */
var PLAYABLE = /* @__PURE__ */ new Set([
	"ally",
	"support",
	"upgrade"
]);
var typeOf = (game, id) => game.cardPool[codeOf(game, id)]?.type ?? "";
/** Boost card, then one reveal per seat, for each of the first rounds (the stack is read in draw order). */
var CROWDED_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [
		{ starterDeckId: "drs-protection" },
		{ starterDeckId: "core-spider-man-justice" },
		{ starterDeckId: "core-captain-marvel-leadership" }
	],
	seed: 7,
	stack: {
		players: {
			0: ids("09008", "09019", "09009", "09017", "09017", "09015", "09011", "09013", "09022", "09023", "09024", "09016"),
			1: ids("01006", "01007", "01008", "01063"),
			2: ids("01015", "01018", "01018", "01073")
		},
		encounter: ids("01104", "01104", "01105", "01101", "01102", "01107", "01105", "01106", "01106", "01108")
	}
};
/** True once the table holds what the fixture promises (the test and the stop condition read the same thing). */
/** The cards a seat put in play, upgrades on its identity included: engaged minions share the zone and are not counted. */
var ownCards = (game, seat) => seat.playArea.filter((id) => PLAYABLE.has(typeOf(game, id))).length + (game.instances[seat.identity.instanceId]?.attachments.length ?? 0);
/** Minions engaged with any seat. */
var minionCount = (game) => game.players.reduce((sum, seat) => sum + seat.playArea.filter((id) => game.cardPool[codeOf(game, id)]?.type === "minion").length, 0);
/** Side schemes in play. */
var sideSchemeCount = (game) => game.villainArea.filter((id) => game.cardPool[codeOf(game, id)]?.type === "side_scheme").length;
function crowdedReached(game) {
	return game.players.length === 3 && ownCards(game, game.players[0]) >= 4 && game.players.slice(1).every((player) => ownCards(game, player) >= 2) && game.players[0].hand.length >= 6 && minionCount(game) >= 2 && sideSchemeCount(game) >= 2;
}
/** Starts the game and plays it forward to Doctor Strange's turn with the table full. */
async function startCrowdedGame(store) {
	await store.start(CROWDED_CONFIG);
	for (let step = 0; step < 120; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const active = game.players.find((player) => player.playerId === store.state.legal?.playerId);
		if (!active) return;
		if (active === game.players[0] && game.round >= 3 && crowdedReached(game)) {
			const talent = turn.legal.find((entry) => entry.action.kind === "useAbility" && /natural-talent/.test(String(entry.action.abilityId)));
			if (talent) await store.dispatch(talent.example);
			return;
		}
		let played = false;
		for (const entry of turn.legal) {
			const action = entry.action;
			if (action.kind !== "playCard" || entry.example.type !== "playCard") continue;
			if (!PLAYABLE.has(typeOf(game, action.instanceId))) continue;
			const others = active.hand.filter((id) => id !== action.instanceId).sort((a, b) => Number(PLAYABLE.has(typeOf(game, a))) - Number(PLAYABLE.has(typeOf(game, b))));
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
		if (active !== game.players[0]) {
			const flip = turn.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		const end = turn.legal.find((entry) => entry.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { sideSchemeCount as a, ownCards as i, crowdedReached as n, startCrowdedGame as o, minionCount as r, CROWDED_CONFIG as t };
