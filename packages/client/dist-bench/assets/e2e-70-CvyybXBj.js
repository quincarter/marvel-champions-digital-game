import { Ks as CORE_STARTER_DECKS } from "./src-CjKF1qqL.js";
import { tr as cardsInPlay } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-threat-popup-game.ts
/**
* A real game stopped on Spider-Man's hero turn against Rhino with Surveillance Team in play and two side schemes
* holding different threat (Crowd Control at 1 after a thwart, Breakin' & Takin' above it), for
* `e2e/threat-popup.spec.ts` and the screenshots of the "choose a target" sheet's threat and hit point bars. Played
* forward through the store with the engine's own example commands, never a state edit.
*/
var SPIDER_MAN_DECK = CORE_STARTER_DECKS.find((deck) => deck.id === "core-spider-man-justice");
var SURVEILLANCE_TEAM = "01064";
var CROWD_CONTROL = "01108";
var BREAKIN_AND_TAKIN = "01107";
var BOOST_FILLER = "01110";
function threatPopupConfig() {
	const deck = SPIDER_MAN_DECK.cards.flatMap((entry) => Array(entry.quantity).fill(entry.cardId));
	return {
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{
			identityCardId: SPIDER_MAN_DECK.identityCardId,
			deck,
			aspects: ["justice"]
		}],
		seed: 3,
		stack: {
			players: { 0: ids("01083", "01084", "01085", "01086", "01087", SURVEILLANCE_TEAM) },
			encounter: ids(BOOST_FILLER, CROWD_CONTROL, BOOST_FILLER, BREAKIN_AND_TAKIN)
		}
	};
}
/** Plays forward to the hero turn with Surveillance Team in play and ready, both side schemes out, one thwarted. */
async function startThreatPopupGame(store) {
	await store.start(threatPopupConfig());
	for (let step = 0; step < 40; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		const inPlay = (code) => cardsInPlay(game).some((id) => codeOf(game, id) === code);
		const held = me.hand.some((id) => codeOf(game, id) === SURVEILLANCE_TEAM);
		const ready = inPlay(SURVEILLANCE_TEAM);
		const schemes = inPlay("01108") && inPlay("01107");
		if (me.identity.form === "alterEgo" && (held || ready)) {
			const flip = turn.legal.find((e) => e.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		if (me.identity.form !== "alterEgo" && held && !ready && schemes) {
			const play = turn.legal.find((e) => e.action.kind === "playCard" && codeOf(game, e.action.instanceId) === "01064");
			const filler = me.hand.filter((id) => codeOf(game, id) !== SURVEILLANCE_TEAM);
			if (play?.example.type === "playCard" && filler.length >= 2) {
				await store.dispatch({
					...play.example,
					payment: filler.slice(0, 2).map((fromHand) => ({ fromHand }))
				});
				continue;
			}
		}
		if (ready && schemes && me.identity.form !== "alterEgo") {
			const thwart = turn.legal.find((e) => e.action.kind === "basicThwart");
			const crowd = game.instances;
			const target = cardsInPlay(game).find((id) => codeOf(game, id) === CROWD_CONTROL);
			if (thwart && target && (crowd[target]?.threat ?? 0) > 1 && thwart.example.type === "basicThwart") {
				await store.dispatch({
					...thwart.example,
					schemeInstanceId: target
				});
				continue;
			}
			return;
		}
		const end = turn.legal.find((e) => e.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
var DAREDEVIL = "01058";
var HYDRA_BOMBER = "01110";
function enemyPopupConfig() {
	return {
		...threatPopupConfig(),
		stack: {
			players: { 0: ids("01083", "01084", "01085", "01086", "01087", DAREDEVIL) },
			encounter: ids(CROWD_CONTROL, HYDRA_BOMBER)
		}
	};
}
/**
* Plays forward to Spider-Man's hero turn with Daredevil in play and ready and a Hydra Bomber out beside Rhino, so a
* thwart by Daredevil ("after Daredevil thwarts, deal 1 damage to an enemy") asks which enemy.
*/
async function startEnemyPopupGame(store) {
	await store.start(enemyPopupConfig());
	for (let step = 0; step < 40; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		const inPlay = (code) => cardsInPlay(game).some((id) => codeOf(game, id) === code);
		const held = me.hand.some((id) => codeOf(game, id) === DAREDEVIL);
		if (me.identity.form === "alterEgo" && (held || inPlay("01058"))) {
			const flip = turn.legal.find((e) => e.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		if (me.identity.form !== "alterEgo" && inPlay("01110")) {
			if (inPlay("01058")) return;
			const play = turn.legal.find((e) => e.action.kind === "playCard" && codeOf(game, e.action.instanceId) === "01058");
			const filler = me.hand.filter((id) => codeOf(game, id) !== DAREDEVIL);
			if (play?.example.type === "playCard" && filler.length >= 4) {
				await store.dispatch({
					...play.example,
					payment: filler.slice(0, 4).map((fromHand) => ({ fromHand }))
				});
				continue;
			}
		}
		const end = turn.legal.find((e) => e.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
export { BREAKIN_AND_TAKIN, CROWD_CONTROL, DAREDEVIL, HYDRA_BOMBER, SURVEILLANCE_TEAM, enemyPopupConfig, startEnemyPopupGame, startThreatPopupGame, threatPopupConfig };
