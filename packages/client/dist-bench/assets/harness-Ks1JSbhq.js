import { Rc as cardId } from "./src-CjKF1qqL.js";
import { B as activeEncounterDeckId, Q as getPlayer, Z as getInstance, cc as playerId, r as createGame, si as applyCommand, z as activeEncounterDeck } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as CORE_DEPS } from "./core-z89V8WXK.js";
// ../cards/src/testing/harness.ts
/**
* Test helpers for real-Core-content games, built only on `@mc/engine`'s
* public API. State surgery here is test-only (stacking a deck, putting a
* card in hand) so a ruling test doesn't depend on the shuffle.
*/
var P1 = playerId("p1");
var P2 = playerId("p2");
var P3 = playerId("p3");
var P4 = playerId("p4");
/** Declines every optional thing: no defender, no optional triggers, the fewest selections allowed. */
var firstLegal = (state) => {
	const choice = state.pendingChoice;
	if (!choice) return [];
	if (choice.prompt.kind === "declareDefender") return ["decline"];
	return choice.options.slice(0, choice.minSelections).map((o) => o.optionId);
};
function applyOk(state, command, deps = CORE_DEPS) {
	const result = applyCommand(state, command, deps);
	if (!result.ok) throw new Error(`${command.type} rejected: ${result.error.code}: ${result.error.message}`);
	return {
		state: result.state,
		events: result.events
	};
}
var run = (state, ...commands) => runWith(CORE_DEPS, state, ...commands);
/**
* `run`, with an explicit `deps` — for wave 1 (or any non-Core) content, whose ability ids aren't in `CORE_DEPS`.
* `packages/cards/src/wave1/testing.ts` wraps this with `WAVE1_DEPS` so a pack's tests read exactly like Core's.
*/
var runWith = (deps, state, ...commands) => commands.reduce((s, c) => applyOk(s, c, deps).state, state);
function answer(state, selected, deps = CORE_DEPS) {
	const choice = state.pendingChoice;
	if (!choice) throw new Error("no pending choice");
	return applyOk(state, {
		type: "resolveChoice",
		playerId: choice.playerId,
		choiceId: choice.choiceId,
		selectedOptionIds: selected
	}, deps).state;
}
/** Answers pending choices with `pick` until none is left, the game ends, or `stop` says so. */
function settle(state, pick = firstLegal, stop, deps = CORE_DEPS) {
	let current = state;
	for (let guard = 0; current.pendingChoice && !current.outcome && !stop?.(current); guard++) {
		if (guard > 500) throw new Error(`choices did not settle (stuck on ${current.pendingChoice.prompt.kind})`);
		current = answer(current, pick(current), deps);
	}
	return current;
}
var settleUntil = (state, kind, pick = firstLegal, deps = CORE_DEPS) => settle(state, pick, (s) => s.pendingChoice?.prompt.kind === kind, deps);
/** A Core (or, with `deps`, any) game past setup, with every opening hand kept. */
function startCoreGame(config, deps = CORE_DEPS) {
	const created = createGame(config, deps);
	if (!created.ok) throw new Error(`setup failed: ${created.error.message}`);
	return settle(created.state, firstLegal, (s) => s.step.phase === "player", deps);
}
var toHero = (player = P1) => ({
	type: "changeForm",
	playerId: player
});
var changeForm = toHero;
var endTurn = (player = P1) => ({
	type: "endTurn",
	playerId: player
});
var play = (player, id, payment = [], extra = {}) => ({
	type: "playCard",
	playerId: player,
	cardInstanceId: id,
	payment: [...extra.abilities ?? [], ...payment.map((fromHand) => ({ fromHand }))],
	attachToInstanceId: extra.attachToInstanceId ?? null,
	...extra.costChoices ? { costChoices: extra.costChoices } : {},
	...extra.costSelection ? { costSelection: extra.costSelection } : {}
});
var use = (player, id, ability, payment = [], costChoices, costSelection) => ({
	type: "useAbility",
	playerId: player,
	cardInstanceId: id,
	abilityId: ability,
	payment,
	...costChoices ? { costChoices } : {},
	...costSelection ? { costSelection } : {}
});
var resourceAbility = (id, ability) => ({ ability: {
	instanceId: id,
	abilityId: ability
} });
function inst(state, id) {
	const instance = getInstance(state, id);
	if (!instance) throw new Error(`no instance ${id}`);
	return instance;
}
function playerOf(state, player) {
	const found = getPlayer(state, player);
	if (!found) throw new Error(`no player ${player}`);
	return found;
}
var identityOf = (state, player = P1) => playerOf(state, player).identity.instanceId;
var instancesOf = (state, code) => Object.values(state.instances).filter((i) => i.cardId === cardId(code)).map((i) => i.instanceId);
var threatOn = (state, id) => inst(state, id).threat;
var mainThreat = (state) => threatOn(state, state.mainScheme.instanceId);
function patchInstance(state, id, change) {
	return {
		...state,
		instances: {
			...state.instances,
			[id]: {
				...inst(state, id),
				...change
			}
		}
	};
}
/** Moves the first copies of these cards from the player's deck (or discard) into their hand. */
function moveToHand(state, player, ...codes) {
	let current = state;
	const ids = [];
	for (const code of codes) {
		const owner = playerOf(current, player);
		const wanted = (id) => current.instances[id]?.cardId === cardId(code) && !ids.includes(id);
		const inHand = owner.hand.find(wanted);
		if (inHand) {
			ids.push(inHand);
			continue;
		}
		const id = owner.deck.find(wanted) ?? owner.discard.find(wanted);
		if (!id) throw new Error(`${player} has no ${code} in deck or discard`);
		ids.push(id);
		current = {
			...current,
			players: current.players.map((p) => p.playerId === player ? {
				...p,
				deck: p.deck.filter((i) => i !== id),
				discard: p.discard.filter((i) => i !== id),
				hand: [...p.hand, id]
			} : p)
		};
	}
	return {
		state: current,
		ids
	};
}
/** Puts copies of these cards (from the player's deck, discard or hand) on top of their deck, in order. */
function putOnTopOfDeck(state, player, ...codes) {
	const owner = playerOf(state, player);
	const ids = [];
	for (const code of codes) {
		const wanted = (id) => state.instances[id]?.cardId === cardId(code) && !ids.includes(id);
		const id = owner.deck.find(wanted) ?? owner.discard.find(wanted) ?? owner.hand.find(wanted);
		if (!id) throw new Error(`${player} has no ${code}`);
		ids.push(id);
	}
	const strip = (zone) => zone.filter((id) => !ids.includes(id));
	return {
		ids,
		state: {
			...state,
			players: state.players.map((p) => p.playerId === player ? {
				...p,
				deck: [...ids, ...strip(p.deck)],
				discard: strip(p.discard),
				hand: strip(p.hand)
			} : p)
		}
	};
}
/**
* Puts copies of these encounter cards (from the encounter deck, else its
* discard pile) on top of the encounter deck, in order. In a villain phase the
* villain's boost card is drawn first (one per activation), then each player
* is dealt their card(s).
*/
function stackEncounterDeck(state, ...codes) {
	const piles = activeEncounterDeck(state);
	const ids = [];
	for (const code of codes) {
		const wanted = (id) => state.instances[id]?.cardId === cardId(code) && !ids.includes(id);
		const id = piles.deck.find(wanted) ?? piles.discard.find(wanted);
		if (!id) throw new Error(`no ${code} in the encounter deck or discard`);
		ids.push(id);
	}
	return {
		...state,
		encounterDecks: {
			...state.encounterDecks,
			[activeEncounterDeckId(state)]: {
				deck: [...ids, ...piles.deck.filter((id) => !ids.includes(id))],
				discard: piles.discard.filter((id) => !ids.includes(id))
			}
		}
	};
}
/** The first `n` hand cards not in `exclude`, to pay with. */
function payWith(state, player, n, exclude = []) {
	const picks = playerOf(state, player).hand.filter((id) => !exclude.includes(id)).slice(0, n);
	if (picks.length < n) throw new Error(`${player} has fewer than ${n} other cards in hand`);
	return picks;
}
/** A picker that selects `optionId` when a prompt offers it and otherwise declines like `firstLegal`. */
var picking = (...wanted) => (state) => {
	const offered = state.pendingChoice?.options.map((o) => o.optionId) ?? [];
	const hits = wanted.filter((w) => offered.includes(w));
	return hits.length > 0 ? hits.slice(0, state.pendingChoice?.maxSelections ?? 1) : firstLegal(state);
};
export { use as A, runWith as C, startCoreGame as D, stackEncounterDeck as E, threatOn as O, run as S, settleUntil as T, picking as _, answer as a, putOnTopOfDeck as b, endTurn as c, inst as d, instancesOf as f, payWith as g, patchInstance as h, P4 as i, toHero as k, firstLegal as l, moveToHand as m, P2 as n, applyOk as o, mainThreat as p, P3 as r, changeForm as s, P1 as t, identityOf as u, play as v, settle as w, resourceAbility as x, playerOf as y };
