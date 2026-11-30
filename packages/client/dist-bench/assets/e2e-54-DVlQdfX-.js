import { z as WAVE7_STARTER_DECKS } from "./src-CjKF1qqL.js";
import { i as nextTurn, r as ids, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-qa-deadpool-game.ts
/**
* Real games stopped on the board with one of Deadpool's unusual wave 7 cards in hand (or, for The Merc with the Mouth,
* in play), for the board audit in `docs/phase7-wave7-qa-deadpool-board.md` and `e2e/wave7-deadpool-cards.spec.ts`.
* Played forward through the store with `SessionConfig.stack` and the engine's own example commands, never a state
* edit, so each replays byte for byte like any saved game. `dev-qa-deadpool-game.test.ts` proves each reaches its state.
*
* The card is stacked into the opening hand behind a 44017, so the hand limit's discard (the first card, answered with
* its minimum) takes the 44017. Most are unique (one copy per deck), so one 44017 is swapped for it;
* Armed to the Teeth is already in the precon and The Merc with the Mouth is an obligation setup deals itself.
*/
var DEADPOOL_QA = {
	blackout: {
		code: "44053",
		twoPlayers: false
	},
	ticTacToe: {
		code: "44057",
		twoPlayers: false
	},
	gitGud: {
		code: "44028",
		twoPlayers: false
	},
	plotConvenience: {
		code: "44050",
		twoPlayers: true
	},
	rockPaperScissors: {
		code: "44056",
		twoPlayers: false
	},
	armedToTheTeeth: {
		code: "44009",
		twoPlayers: false
	},
	merc: {
		code: "44032",
		twoPlayers: false,
		encounter: ["01099", "44032"]
	}
};
var DEADPOOL_DECK = WAVE7_STARTER_DECKS.find((deck) => deck.id === "deadpool-pool");
var PRECON_CODES = DEADPOOL_DECK.cards.flatMap((entry) => Array(entry.quantity).fill(entry.cardId));
/** 'Pool precon with one 44017 swapped for `code`, which keeps the deck the same size (unless the precon has it). */
var deckWith = (code) => {
	const deck = [...PRECON_CODES];
	if (!deck.includes(code) && code !== "44032") deck[deck.indexOf("44017")] = code;
	return deck;
};
function deadpoolQaConfig(which) {
	const setup = DEADPOOL_QA[which];
	const deadpool = {
		identityCardId: DEADPOOL_DECK.identityCardId,
		deck: deckWith(setup.code),
		aspects: ["pool"]
	};
	return {
		scenarioId: "rhino",
		difficulty: "standard",
		players: setup.twoPlayers ? [deadpool, { starterDeckId: "core-spider-man-justice" }] : [deadpool],
		seed: 3,
		stack: {
			...which === "merc" ? {} : { players: {
				0: ids("44017", setup.code),
				...which === "plotConvenience" ? { 1: ids("01058") } : {}
			} },
			...setup.encounter ? { encounter: ids(...setup.encounter) } : {}
		}
	};
}
/**
* Starts the game and plays it forward until Deadpool is on his own turn in hero form holding the card (everything but
* Break Time-style cards is a hero card or form-free); `merc` instead runs until the obligation is in his play area on
* his turn. A choice met on the way is answered with its minimum.
*/
async function startDeadpoolQaGame(store, which) {
	const setup = DEADPOOL_QA[which];
	await store.start(deadpoolQaConfig(which));
	for (let step = 0; step < 30; step++) {
		const turn = await nextTurn(store);
		const game = store.state.game;
		if (!turn || !game) return;
		const me = game.players[0];
		if (game.players.find((player) => player.playerId === store.state.legal?.playerId) !== me) {
			const end = turn.legal.find((e) => e.action.kind === "endTurn");
			if (!end) return;
			await store.dispatch(end.example);
			continue;
		}
		const held = me.hand.some((id) => codeOf(game, id) === setup.code);
		if (which === "merc") {
			if (me.playArea.some((id) => codeOf(game, id) === setup.code)) return;
		} else if (me.identity.form !== "alterEgo" && held) {
			if ((which !== "ticTacToe" || damaged(game)) && (which !== "blackout" || threatened(game))) return;
		} else if (me.identity.form === "alterEgo" && held) {
			const flip = turn.legal.find((e) => e.action.kind === "changeForm");
			if (flip) {
				await store.dispatch(flip.example);
				continue;
			}
		}
		const end = turn.legal.find((e) => e.action.kind === "endTurn");
		if (!end) return;
		await store.dispatch(end.example);
	}
}
/** Blackout moves threat off a scheme, so a scheme must hold some (the main scheme gets 1 each villain phase). */
var threatened = (game) => Object.values(game.instances).some((instance) => (instance.threat ?? 0) > 0);
var damaged = (game) => game.players.some((player) => (game.instances[player.identity.instanceId]?.damage ?? 0) > 0);
export { DEADPOOL_QA, deadpoolQaConfig, startDeadpoolQaGame };
