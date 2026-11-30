import { B as packScenarioRecords, c as POOL_STARTER_DECKS, i as POOL_ENCOUNTER_SETS, s as POOL_SCENARIOS, t as CARDS_BY_ID, v as currentScenarios, y as currentStarterDecks } from "./pool-H7vPnMc2.js";
import { t as CAMPAIGNS } from "./src-CjKF1qqL.js";
import { o as scenarioCardIdOf } from "./foe-words-1gIsln3S.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { R as cardCountForSet, T as setSetAsideModularSetIds, z as descriptorForSet } from "./setup-draft-DtQ6zPy2.js";
// src/view/hood-modular-sets.ts
/**
* True only for a scenario that actually has this choice (`Scenario.setAsideModularSetCount` a fixed number). A
* per-player count (Mojo, docs/phase7-wave6.md §3.63) picks from its `modularSetPool` instead and is not offered here.
*/
var hasSetAsideModularChoice = (scenario) => typeof scenario?.setAsideModularSetCount === "number";
/**
* Every candidate id, in `POOL_ENCOUNTER_SETS`' own declaration order — the scenario's own pack's modular sets,
* excluding its villain's own required set(s) and any Standard/Expert (II) classification set, since neither is a
* modular pick. Matches `@mc/cards`' own `HOOD_MODULAR_SET_IDS` filter (`wave4/setup.ts`) so the default this
* screen shows is the same one the scenario builder falls back to.
*/
function setAsideCandidateIdsFor(scenario) {
	const required = new Set(scenario.encounterSetIds);
	return POOL_ENCOUNTER_SETS.filter((set) => set.packCodes.includes(scenario.packCode) && set.classification === void 0 && !required.has(set.id)).map((set) => set.id);
}
/** How many of the candidates stay in the game — the complement of `Scenario.setAsideModularSetCount`. */
function includedCountFor(scenario, candidateCount) {
	const setAside = scenario.setAsideModularSetCount;
	return Math.max(0, candidateCount - (typeof setAside === "number" ? setAside : 0));
}
/**
* The draft's own choice, restated as "which sets are in", or the scenario builder's own default — the *last*
* `includedCount` candidates in declaration order, since `HOOD_MODULAR_SET_IDS.slice(0, setAsideModularSetCount)`
* sets aside the *first* `setAsideModularSetCount` of them (`wave4/setup.ts`'s own default).
*/
function effectiveIncludedSetIds(draft, scenario) {
	const candidates = setAsideCandidateIdsFor(scenario);
	if (draft.setAsideModularSetIds === null) {
		const included = includedCountFor(scenario, candidates.length);
		return candidates.slice(candidates.length - included);
	}
	const setAside = new Set(draft.setAsideModularSetIds);
	return candidates.filter((id) => !setAside.has(id));
}
/** Every candidate, with its real card count/descriptor and whether it's currently in the game. */
function hoodModularSetOptionsFor(draft, scenario, cardsById) {
	const included = new Set(effectiveIncludedSetIds(draft, scenario));
	const setsById = new Map(POOL_ENCOUNTER_SETS.map((set) => [set.id, set.name]));
	return setAsideCandidateIdsFor(scenario).map((id) => ({
		id,
		name: setsById.get(id) ?? id,
		included: included.has(id),
		cardCount: cardCountForSet(id, cardsById),
		descriptor: descriptorForSet(id, cardsById)
	}));
}
/**
* Toggles one set in or out of the "included" pick, capped at `includedCountFor` — the same rolling-window shape
* `toggleModularSet` uses for an ordinary scenario's own cap. Writes the *complement* to
* `SetupDraft.setAsideModularSetIds`, since that field (and `Wave4ScenarioOptions.setAsideModularSetIds`) names
* what's set aside, not what's included.
*/
function toggleHoodIncludedSet(draft, scenario, setId) {
	const candidates = setAsideCandidateIdsFor(scenario);
	const cap = includedCountFor(scenario, candidates.length);
	const current = [...effectiveIncludedSetIds(draft, scenario)];
	const next = current.includes(setId) ? current.filter((id) => id !== setId) : cap <= 0 ? current : current.length >= cap ? [...current.slice(current.length - cap + 1), setId] : [...current, setId];
	const setAside = candidates.filter((id) => !next.includes(id));
	return setSetAsideModularSetIds(draft, setAside);
}
// src/view/game-label-names.ts
/**
* The pool's names for a saved game's label (`continue-label.ts`), shared by the Title's Continue row and the
* in-progress games list so both say the same thing about a game.
*/
var GAME_LABEL_NAMES = {
	scenarioName: (id) => currentScenarios().find((candidate) => candidate.id === id)?.name,
	identityName: (id) => {
		const identity = CARDS_BY_ID.get(id);
		return identity ? cardDisplayName(identity) : void 0;
	},
	starterDeckName: (id) => currentStarterDecks().find((deck) => deck.id === id)?.name,
	campaignName: (id) => CAMPAIGNS.find((campaign) => campaign.id === id)?.name,
	forPacks: (packs) => pastGameNamesForPacks(packs)
};
/** The Past games catalog's names (#706): the label's, and each game's pictures. */
var PAST_GAME_NAMES = {
	...GAME_LABEL_NAMES,
	cardName: (id) => {
		const card = CARDS_BY_ID.get(id);
		return card ? cardDisplayName(card) : void 0;
	},
	starterIdentity: (id) => currentStarterDecks().find((deck) => deck.id === id)?.identityCardId,
	starterAspects: (id) => currentStarterDecks().find((deck) => deck.id === id)?.aspects,
	scenarioCardId: (id) => {
		const scenario = currentScenarios().find((candidate) => candidate.id === id);
		return scenario ? scenarioCardIdOf(scenario) : void 0;
	},
	forPacks: (packs) => pastGameNamesForPacks(packs)
};
/**
* A card by id from a game's own packs, else the base pool; never throws. It reads the packs' cards directly rather
* than merging a whole pool per save (a pack shadowing a base card would throw there, and the copy is large), #758.
*/
function cardInPacks(packs, id) {
	for (const pack of packs ?? []) {
		const card = pack.cards.find((candidate) => candidate.id === id);
		if (card) return card;
	}
	return CARDS_BY_ID.get(id);
}
var PACK_NAMES = /* @__PURE__ */ new WeakMap();
var PACK_SCENARIOS = /* @__PURE__ */ new WeakMap();
/**
* The Past games names for a game built with `packs` (its saved `SessionConfig.packs`): the base names, then the cards
* and scenarios of those packs, so a pack's hero and villain are found even when the pack is no longer installed (#758).
* Cached per packs array.
*/
function pastGameNamesForPacks(packs) {
	let names = PACK_NAMES.get(packs);
	if (names) return names;
	const scenarios = () => {
		let list = PACK_SCENARIOS.get(packs);
		if (!list) {
			list = [...POOL_SCENARIOS, ...packScenarioRecords(packs)];
			PACK_SCENARIOS.set(packs, list);
		}
		return list;
	};
	const decks = () => [...POOL_STARTER_DECKS, ...packs.flatMap((pack) => pack.decks)];
	names = {
		...PAST_GAME_NAMES,
		cardName: (id) => {
			const card = cardInPacks(packs, id);
			return card ? cardDisplayName(card) : void 0;
		},
		starterDeckName: (id) => decks().find((deck) => deck.id === id)?.name,
		starterIdentity: (id) => decks().find((deck) => deck.id === id)?.identityCardId,
		starterAspects: (id) => decks().find((deck) => deck.id === id)?.aspects,
		scenarioName: (id) => scenarios().find((candidate) => candidate.id === id)?.name ?? GAME_LABEL_NAMES.scenarioName(id),
		identityName: (id) => {
			const identity = cardInPacks(packs, id);
			return identity ? cardDisplayName(identity) : void 0;
		},
		scenarioCardId: (id) => {
			const scenario = scenarios().find((candidate) => candidate.id === id);
			return scenario ? scenarioCardIdOf(scenario) : void 0;
		}
	};
	PACK_NAMES.set(packs, names);
	return names;
}
/** The names the MC Tracker export adds to a game's (`view/tracker-export.ts`), from the game's own packs first (#757). */
var TRACKER_EXPORT_NAMES = {
	...PAST_GAME_NAMES,
	heroFace: (id, packs) => {
		const card = cardInPacks(packs, id);
		return card?.type === "hero_identity" ? {
			hero: card.hero.faceName,
			alterEgo: card.alterEgo.faceName
		} : void 0;
	},
	setName: (id, packs) => (packs?.flatMap((pack) => pack.encounterSets ?? []) ?? []).concat(POOL_ENCOUNTER_SETS).find((set) => set.id === id)?.name,
	recommendedSets: (scenarioId, packs) => {
		const own = packScenarioRecords(packs ?? []);
		return [...POOL_SCENARIOS, ...own].find((candidate) => candidate.id === scenarioId)?.recommendedModularSetIds;
	},
	defaultSetAsideSets: (scenarioId, _players, packs) => {
		const scenario = POOL_SCENARIOS.find((candidate) => candidate.id === scenarioId);
		if (scenario && hasSetAsideModularChoice(scenario)) return setAsideCandidateIdsFor(scenario).slice(0, scenario.setAsideModularSetCount);
		return packScenarioRecords(packs ?? []).find((candidate) => candidate.id === scenarioId)?.recommendedSetAsideModularSetIds;
	}
};
export { hasSetAsideModularChoice as a, cardInPacks as i, PAST_GAME_NAMES as n, hoodModularSetOptionsFor as o, TRACKER_EXPORT_NAMES as r, toggleHoodIncludedSet as s, GAME_LABEL_NAMES as t };
