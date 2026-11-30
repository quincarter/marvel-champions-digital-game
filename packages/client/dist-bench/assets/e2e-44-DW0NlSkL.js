import { T as POOL_CARDS, r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { t as DevStateHost } from "./dev-state-host-BuV302vG.js";
import { s as useDevHost, t as appSession } from "./session-DZB5jeGQ.js";
import { i as nextTurn, t as codeOf } from "./dev-game-steps-nteB0R_Y.js";
// src/store/dev-make-the-call-game.ts
var MAKE_THE_CALL = "01071";
/** Plays the game to the state above; returns Make the Call's instance id, or null when the path did not get there. */
async function playToMakeTheCall(store, seed = 5) {
	await store.start({
		scenarioId: "rhino",
		difficulty: "standard",
		players: [{ starterDeckId: "core-captain-marvel-leadership" }],
		seed
	});
	for (let round = 0; round < 12; round++) {
		const turn = await nextTurn(store);
		if (!turn) return null;
		const game = () => store.state.game;
		const me = () => game().players[0];
		const isAlly = (id) => game().cardPool[codeOf(game(), id)]?.type === "ally";
		const call = turn.legal.find((entry) => entry.action.kind === "playCard" && codeOf(game(), entry.action.instanceId) === "01071" && entry.targets.length > 0);
		if (call?.action.kind === "playCard") return call.action.instanceId;
		const ally = me().hand.find(isAlly);
		const play = ally ? turn.legal.find((entry) => entry.action.kind === "playCard" && entry.needsPayment && entry.action.instanceId !== ally && codeOf(game(), entry.action.instanceId) !== "01071") : void 0;
		if (ally && play?.action.kind === "playCard" && play.example.type === "playCard") {
			const playing = play.action.instanceId;
			const others = me().hand.filter((id) => id !== playing && id !== ally && codeOf(game(), id) !== "01071");
			for (let count = 0; count <= others.length; count++) {
				const payment = [ally, ...others.slice(0, count)].map((id) => ({ fromHand: id }));
				if (await store.dispatch({
					...play.example,
					payment
				})) break;
			}
			await nextTurn(store);
		}
		let next = await nextTurn(store);
		if (me().identity.form === "alterEgo") {
			const flip = next?.legal.find((entry) => entry.action.kind === "changeForm");
			if (flip) await store.dispatch(flip.example);
			next = await nextTurn(store);
		}
		const thwart = next?.legal.find((entry) => entry.action.kind === "basicThwart");
		if (thwart) {
			await store.dispatch(thwart.example);
			await nextTurn(store);
		}
		await store.dispatch({
			type: "endTurn",
			playerId: me().playerId
		});
	}
	return null;
}
/** How many core-set aspect allies `many` adds to the discard pile, past the deck's own. */
var EXTRA_ALLIES = 8;
var ASPECTS = [
	"aggression",
	"justice",
	"leadership",
	"protection",
	"basic"
];
/**
* Every ally left in the seat's deck moved to its discard pile, plus a few more core-set aspect allies (state surgery:
* no card effect does this), so Make the Call lists more allies than a phone's sheet holds and the list pages (#420).
*/
function alliesToDiscard(state) {
	const [seat, ...rest] = state.players;
	if (!seat) return state;
	const isAlly = (id) => state.cardPool[codeOf(state, id)]?.type === "ally";
	const allies = seat.deck.filter(isAlly);
	const template = allies[0] ?? seat.discard.find(isAlly);
	if (!template) return state;
	const used = new Set(Object.values(state.instances).map((instance) => instance.cardId));
	const extra = POOL_CARDS.filter((card) => card.type === "ally" && card.setCode === "core" && ASPECTS.includes(card.aspect ?? "")).filter((card) => !used.has(card.id)).slice(0, EXTRA_ALLIES);
	const added = extra.map((card, index) => ({
		...state.instances[template],
		instanceId: `make-the-call-extra-${index}`,
		cardId: card.id,
		faceup: true
	}));
	const instances = Object.fromEntries([...Object.entries(state.instances).map(([id, instance]) => [id, allies.includes(id) ? {
		...instance,
		faceup: true
	} : instance]), ...added.map((instance) => [instance.instanceId, instance])]);
	const cardPool = {
		...state.cardPool,
		...Object.fromEntries(extra.map((card) => [card.id, card]))
	};
	const moved = {
		...seat,
		deck: seat.deck.filter((id) => !allies.includes(id)),
		discard: [
			...added.map((instance) => instance.instanceId),
			...allies,
			...seat.discard
		]
	};
	return {
		...state,
		instances,
		cardPool,
		players: [moved, ...rest]
	};
}
/** The Rise of Red Skull campaign ally Moon Knight, cost 0 (#1050). */
var MOON_KNIGHT = "04097";
/**
* A 0-cost campaign ally put at the bottom of the seat's discard pile (state surgery, as `alliesToDiscard`), below the
* deck's own allies, so the engine's first Make the Call pick is a paid ally and the player's is a free one (#1050).
*/
function freeAllyToDiscard(state) {
	const [seat, ...rest] = state.players;
	const card = POOL_CARDS.find((entry) => entry.id === MOON_KNIGHT);
	const template = seat?.discard.find((id) => state.cardPool[codeOf(state, id)]?.type === "ally");
	if (!seat || !card || !template) return state;
	const instance = {
		...state.instances[template],
		instanceId: "make-the-call-free-ally",
		cardId: card.id,
		faceup: true
	};
	return {
		...state,
		instances: {
			...state.instances,
			[instance.instanceId]: instance
		},
		cardPool: {
			...state.cardPool,
			[card.id]: card
		},
		players: [{
			...seat,
			discard: [...seat.discard, instance.instanceId]
		}, ...rest]
	};
}
/**
* The jump's game; `tight` (`&tight=1`) then plays one more card from hand at the engine's own smallest payment, so the
* hand left over cannot pay for every ally and the list dims the ones it cannot. `many` (`&many=1`) then moves every
* ally left in the deck to the discard pile, for the paged list. `free` (`&free=1`) then puts Moon Knight (cost 0) under the
* allies already there.
*/
async function startDevMakeTheCallGame(tight = false, many = false, free = false) {
	let store = appSession().store;
	const call = await playToMakeTheCall(store);
	if (call && (many || free)) {
		let game = store.state.game;
		if (many) game = alliesToDiscard(game);
		if (free) game = freeAllyToDiscard(game);
		useDevHost(new DevStateHost(game, POOL_DEPS));
		store = appSession().store;
		await store.start({
			scenarioId: "rhino",
			difficulty: "standard",
			players: [{ starterDeckId: "core-captain-marvel-leadership" }],
			seed: 5
		});
	}
	if (!call || !tight) return call;
	const spend = (await nextTurn(store))?.legal.find((entry) => entry.action.kind === "playCard" && entry.needsPayment && entry.action.instanceId !== call);
	if (spend) await store.dispatch(spend.example);
	await nextTurn(store);
	return call;
}
export { MAKE_THE_CALL, MOON_KNIGHT, playToMakeTheCall, startDevMakeTheCallGame };
