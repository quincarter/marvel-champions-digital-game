import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as DevStateHost } from "./dev-state-host-BuV302vG.js";
import { s as useDevHost, t as appSession } from "./session-DZB5jeGQ.js";
import { i as nextTurn, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-heart-panther-game.ts
var HEART_OF_THE_PANTHER = "51025";
var TCHALLA_ALLY = "51002";
var HEART_PANTHER_CONFIG = {
	scenarioId: "rhino",
	difficulty: "standard",
	players: [{ starterDeckId: "bp-justice" }],
	seed: 3
};
/** The seat's T'Challa ally in its play area and Heart of the Panther in its hand, its identity in hero form. */
function stageHeartOfThePanther(state) {
	const [seat, ...rest] = state.players;
	if (!seat) return state;
	const owned = [
		...seat.deck,
		...seat.discard,
		...seat.hand,
		...seat.playArea
	];
	const find = (code) => owned.find((id) => codeOf(state, id) === code);
	const ally = find(TCHALLA_ALLY);
	const heart = find(HEART_OF_THE_PANTHER);
	if (!ally || !heart) return state;
	const out = (ids) => ids.filter((id) => id !== ally && id !== heart);
	const moved = {
		...seat,
		identity: {
			...seat.identity,
			form: "hero"
		},
		deck: out(seat.deck),
		discard: out(seat.discard),
		hand: [...out(seat.hand), heart],
		playArea: seat.playArea.includes(ally) ? seat.playArea : [...seat.playArea, ally]
	};
	const instances = {
		...state.instances,
		[ally]: {
			...state.instances[ally],
			faceup: true,
			controllerId: seat.playerId
		},
		[heart]: {
			...state.instances[heart],
			faceup: true
		}
	};
	return {
		...state,
		instances,
		players: [moved, ...rest]
	};
}
async function startDevHeartPantherGame() {
	const store = appSession().store;
	await store.start(HEART_PANTHER_CONFIG);
	await nextTurn(store);
	useDevHost(new DevStateHost(stageHeartOfThePanther(store.state.game), POOL_DEPS));
	await appSession().store.start(HEART_PANTHER_CONFIG);
	await nextTurn(appSession().store);
}
export { HEART_OF_THE_PANTHER, HEART_PANTHER_CONFIG, TCHALLA_ALLY, stageHeartOfThePanther, startDevHeartPantherGame };
