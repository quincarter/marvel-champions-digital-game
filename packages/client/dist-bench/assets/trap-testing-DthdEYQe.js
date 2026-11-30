import { Pc as trait, Rc as cardId, Zs as CORE_CARDS, ft as SHADOWLAND_CARDS } from "./src-CjKF1qqL.js";
import { B as activeEncounterDeckId, r as createGame } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { T as mergeRegistries, ki as traitEncounterDeck, n as coreScenario } from "./setup-B2CYFpGG.js";
import { E as stackEncounterDeck, c as endTurn, l as firstLegal, m as moveToHand, t as P1, w as settle } from "./harness-Ks1JSbhq.js";
import { n as codeOf, r as driveEventsPicking, t as SPIDER_MAN } from "./testing-CyKNTtj1.js";
import { a as WAVE10_ABILITIES, r as SHADOWLAND_SHADOW_LABYRINTH, t as SHADOWLAND_DEADLY_CONTRAPTIONS } from "./deadly-contraptions-D6uU7icy.js";
// ../cards/src/wave11/shadowland/trap-testing.ts
/**
* Test-local trap-deck scenario for the Shadow Labyrinth and Deadly Contraptions scripts (docs/phase7-shadowland.md
* section 6 M3). The pack is gated and the Shadow Labyrinth scenario record (D4) does not exist yet, so this builds
* the config it will build by hand: Core's Rhino game against Core starter decks, Shifting Corridors (or Rhino) as
* the villain, and a trap deck of exactly `trapCards` declared with `traitEncounterDeck`.
*/
var TRAP_DEPS = { abilities: mergeRegistries(WAVE10_ABILITIES, SHADOWLAND_SHADOW_LABYRINTH, SHADOWLAND_DEADLY_CONTRAPTIONS) };
var CORRIDORS = "65037";
var DEATHSTRIKE = "65041";
var DEAD_END = "65042";
var NO_TIME = "65044";
var SUDDEN_SHIFT = "65045";
var HALL = "65048";
var PATH = "65049";
var BLINDING = "65050";
var CALTROPS = "65051";
/** A Core Rhino attachment (attaches to the villain, touches no player): the filler for encounter cards that should do nothing. */
var FILLER = "01098";
function trapGame(opts = {}) {
	const seats = opts.seats ?? [SPIDER_MAN];
	const config = coreScenario("rhino", {
		players: seats,
		seed: opts.seed ?? 1,
		difficulty: "standard",
		modularSetIds: [],
		cardPool: [...CORE_CARDS, ...SHADOWLAND_CARDS]
	});
	const villain = opts.villain ?? "65037";
	const created = createGame({
		...config,
		...villain === "65037" ? {
			villainCardId: cardId(villain),
			villainStartStageIndex: 0,
			villainLastStageIndex: 0
		} : {},
		encounterDeck: [
			...opts.trapCards ?? [],
			...opts.encounter ?? [],
			...config.encounterDeck.map(String)
		].map(cardId),
		scenarioDecks: [traitEncounterDeck("trap", trait("TRAP!"))]
	}, TRAP_DEPS);
	if (!created.ok) throw new Error(created.error.message);
	let state = settle(created.state, firstLegal, (s) => s.step.phase === "player", TRAP_DEPS);
	if (opts.encounter && opts.encounter.length > 0) state = stackEncounterDeck(state, ...opts.encounter);
	if (villain === "65037") {
		const id = state.villains[0].instanceId;
		const instance = state.instances[id];
		state = {
			...state,
			instances: {
				...state.instances,
				[id]: {
					...instance,
					counters: {
						...instance.counters,
						passage: opts.passage ?? 3
					}
				}
			}
		};
	}
	return state;
}
var trapDeck = (s) => s.scenarioDecks["trap"];
var trapCodes = (s) => trapDeck(s).deck.map((id) => codeOf(s, id));
var trapDiscardCodes = (s) => trapDeck(s).discard.map((id) => codeOf(s, id));
var encounterPiles = (s) => s.encounterDecks[activeEncounterDeckId(s)];
var encounterTopCodes = (s, n) => encounterPiles(s).deck.slice(0, n).map((id) => codeOf(s, id));
var villainId = (s) => s.villains[0].instanceId;
var passageOn = (s) => s.instances[villainId(s)].counters["passage"] ?? 0;
/** The trap deck's top cards exactly `codes`, in order, taken from the trap deck or its discard pile. */
function stackTraps(state, ...codes) {
	const piles = trapDeck(state);
	const ids = [];
	for (const code of codes) {
		const id = [...piles.deck, ...piles.discard].find((i) => codeOf(state, i) === code && !ids.includes(i));
		if (!id) throw new Error(`no ${code} in the trap deck or its discard pile`);
		ids.push(id);
	}
	return {
		...state,
		scenarioDecks: {
			...state.scenarioDecks,
			trap: {
				...piles,
				deck: [...ids, ...piles.deck.filter((i) => !ids.includes(i))],
				discard: piles.discard.filter((i) => !ids.includes(i))
			}
		}
	};
}
/**
* `player`'s hand is exactly `codes` (taken from their deck or discard pile) and their deck and discard pile are
* emptied, so the end-of-turn refill adds nothing and the hand is what a trap card reads.
*/
function withHandOnly(state, player, ...codes) {
	const { state: moved, ids } = moveToHand(state, player, ...codes);
	const keep = moved.players.find((p) => p.playerId === player).hand.filter((id) => ids.includes(id));
	return {
		...moved,
		players: moved.players.map((p) => p.playerId === player ? {
			...p,
			hand: keep,
			deck: [],
			discard: []
		} : p)
	};
}
var handCodes = (s, player = P1) => s.players.find((p) => p.playerId === player).hand.map((id) => codeOf(s, id));
var discardCodes = (s, player = P1) => s.players.find((p) => p.playerId === player).discard.map((id) => codeOf(s, id));
/** Answers an option prompt with the option whose label starts with `label`; any other prompt as `firstLegal`. */
var choosingOption = (label) => (s) => {
	const choice = s.pendingChoice;
	if (choice.prompt.kind !== "chooseOption") return firstLegal(s);
	const option = choice.options.find((o) => o.label.startsWith(label));
	if (!option) throw new Error(`no option "${label}" among ${choice.options.map((o) => o.label).join(" | ")}`);
	return [option.optionId];
};
/** The labels of the option prompt the trap card offered, in the events of a run that stops at it. */
function endTurnAnswering(state, pick, ...players) {
	return driveEventsPicking(TRAP_DEPS, state, pick, ...(players.length > 0 ? players : [P1]).map((p) => endTurn(p)));
}
export { BLINDING, CALTROPS, CORRIDORS, DEAD_END, DEATHSTRIKE, FILLER, HALL, NO_TIME, PATH, SUDDEN_SHIFT, TRAP_DEPS, choosingOption, discardCodes, encounterPiles, encounterTopCodes, endTurnAnswering, handCodes, passageOn, stackTraps, trapCodes, trapDeck, trapDiscardCodes, trapGame, villainId, withHandOnly };
