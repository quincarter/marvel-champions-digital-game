import { Rc as cardId, r as PLAYABLE_CARDS } from "./src-CjKF1qqL.js";
import { B as activeEncounterDeckId, r as createGame, z as activeEncounterDeck } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { n as coreScenario } from "./setup-B2CYFpGG.js";
import { d as inst, h as patchInstance, l as firstLegal, n as P2, t as P1, w as settle } from "./harness-Ks1JSbhq.js";
import { r as WAVE11_DEPS } from "./wave11-DRQrzolw.js";
import { t as SPIDER_MAN } from "./testing-CyKNTtj1.js";
// ../cards/src/wave11/shadowland/corruption.testing.ts
/** Scenario helpers for the Heart of Shadow, Creeping Corruption, Ninja Swarm and Dark Protege tests. */
var DEPS = WAVE11_DEPS;
var KRAHLLAK = "65057";
var CREEPING_CORRUPTION = "65072a";
var PLAYERS = [P1, P2];
/**
* Core's Rhino game (or, with `villain: KRAHLLAK`, Krahllak's A side as the villain) past setup, against Core starter
* decks, with `encounter` cards on top of the encounter deck (top first) and one Creeping Corruption (72A, Setup) in
* each seat's play area. The Shadowland sets are gated for the playable scenario list but their cards are in the pool,
* so the game is built by hand, as the other Shadowland tests do.
*/
function shadowGame(opts = {}) {
	const seats = opts.seats ?? [SPIDER_MAN];
	const config = coreScenario("rhino", {
		players: seats,
		seed: opts.seed ?? 1,
		difficulty: "standard",
		modularSetIds: [],
		cardPool: PLAYABLE_CARDS
	});
	const corruption = opts.corruption === false ? [] : seats.map(() => CREEPING_CORRUPTION);
	const created = createGame({
		...config,
		...opts.villain ? {
			villainCardId: cardId(opts.villain),
			villainSide: "A",
			villainStartStageIndex: 0,
			villainLastStageIndex: 0
		} : {},
		encounterDeck: [
			...opts.encounter ?? [],
			...config.encounterDeck.map(String),
			...corruption
		].map(cardId)
	}, DEPS);
	if (!created.ok) throw new Error(created.error.message);
	return redistribute(settle(created.state, firstLegal, (s) => s.step.phase === "player", DEPS));
}
/** Setup puts every Setup upgrade into the first seat's play area; each other seat's copy is moved to that seat. */
function redistribute(state) {
	let current = state;
	idsOf(current, CREEPING_CORRUPTION).forEach((id, index) => {
		const player = PLAYERS[index];
		if (!player || index === 0 || current.players.length <= index) return;
		current = {
			...current,
			players: current.players.map((p) => ({
				...p,
				playArea: p.playerId === player ? [...p.playArea, id] : p.playArea.filter((x) => x !== id)
			}))
		};
		current = patchInstance(current, id, {
			controllerId: player,
			ownerId: player
		});
	});
	return current;
}
var idsOf = (s, code) => Object.keys(s.instances).filter((i) => s.instances[i].cardId === code);
var codeOf = (s, id) => s.instances[id].cardId;
/** The Creeping Corruption `player` controls (either face), loose in their play area or attached to their identity. */
var ccOf = (s, player = P1) => idsOf(s, CREEPING_CORRUPTION).find((id) => inst(s, id).controllerId === player && !s.encounterSetAside.includes(id));
var corruption = (s, player = P1) => inst(s, ccOf(s, player)).counters["corruption"] ?? 0;
var withCorruption = (s, n, player = P1) => patchInstance(s, ccOf(s, player), { counters: {
	...inst(s, ccOf(s, player)).counters,
	corruption: n
} });
/** Picks the option whose label matches the first pattern that any offered option matches; otherwise `firstLegal`. */
var byLabel = (...patterns) => (s) => {
	const choice = s.pendingChoice;
	if (choice) for (const pattern of patterns) {
		const hit = choice.options.find((o) => pattern.test(o.label));
		if (hit) return [hit.optionId];
	}
	return firstLegal(s);
};
/** The labels of the options offered by the pending choice. */
var offered = (s) => s.pendingChoice?.options.map((o) => o.label) ?? [];
/** Core treachery with no boost icon and no boost ability, and Core Rhino attachments that touch no player: fillers. */
var ADVANCE = "01186";
var ASSAULT = "01187";
var FILLER_A = "01098";
var FILLER_B = "01100";
/** Picks the option whose id contains the first of these fragments that an offered option has, else `firstLegal`. */
var byId = (...fragments) => (s) => {
	const choice = s.pendingChoice;
	if (choice) for (const fragment of fragments) {
		const hit = choice.options.find((o) => o.optionId.includes(fragment));
		if (hit) return [hit.optionId];
	}
	return firstLegal(s);
};
/** `pick`, noting each prompt (its kind, player and offered option ids) before it is answered. */
function recording(pick, log) {
	return (s) => {
		const c = s.pendingChoice;
		log.push({
			kind: c.prompt.kind,
			player: c.playerId,
			ids: c.options.map((o) => o.optionId)
		});
		return pick(s);
	};
}
/** Moves the first copy of each of these encounter cards from the encounter deck to its discard pile. */
function toEncounterDiscard(state, ...codes) {
	const key = activeEncounterDeckId(state);
	const piles = state.encounterDecks[key];
	const ids = [];
	for (const code of codes) {
		const id = piles.deck.find((i) => codeOf(state, i) === code && !ids.includes(i));
		if (!id) throw new Error(`no ${code} in the encounter deck`);
		ids.push(id);
	}
	return {
		...state,
		encounterDecks: {
			...state.encounterDecks,
			[key]: {
				deck: piles.deck.filter((i) => !ids.includes(i)),
				discard: [...piles.discard, ...ids]
			}
		}
	};
}
/** The codes of the encounter deck (top first) and of its discard pile. */
var deckCodes = (s) => activeEncounterDeck(s).deck.map((i) => codeOf(s, i));
var discardCodes = (s) => activeEncounterDeck(s).discard.map((i) => codeOf(s, i));
/** An encounter card from the encounter deck (or its discard) attached to `host`, faceup: test surgery for an attachment already in play. */
function attachEncounterCard(state, code, host) {
	const key = activeEncounterDeckId(state);
	const piles = state.encounterDecks[key];
	const id = [...piles.deck, ...piles.discard].find((i) => codeOf(state, i) === code);
	if (!id) throw new Error(`no ${code} in the encounter deck`);
	const moved = {
		...state,
		encounterDecks: {
			...state.encounterDecks,
			[key]: {
				deck: piles.deck.filter((i) => i !== id),
				discard: piles.discard.filter((i) => i !== id)
			}
		}
	};
	const attached = patchInstance(moved, id, {
		attachedTo: host,
		faceup: true
	});
	return {
		id,
		state: patchInstance(attached, host, { attachments: [...inst(attached, host).attachments, id] })
	};
}
export { ADVANCE, ASSAULT, CREEPING_CORRUPTION, DEPS, FILLER_A, FILLER_B, KRAHLLAK, attachEncounterCard, byId, byLabel, ccOf, codeOf, corruption, deckCodes, discardCodes, idsOf, offered, recording, shadowGame, toEncounterDiscard, withCorruption };
