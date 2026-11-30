import { c as POOL_STARTER_DECKS, i as POOL_ENCOUNTER_SETS, s as POOL_SCENARIOS, t as CARDS_BY_ID } from "./pool-H7vPnMc2.js";
import { t as cardDisplayName } from "./hero-names-Ca-JpI-O.js";
import { o as modularCandidatesFor } from "./modular-candidates-DWf_q8w5.js";
// src/view/player-stats-names.ts
/**
* The pool's names for the Stats screen (`player-stats-model.ts`) and the deck-building insights (`deck-insights.ts`):
* read in the stats worker for the folds, and on the main thread by the deck builder and the Decks screen, which have
* the pool loaded already.
*/
var villains;
/** Villain card names (what a summary's `villains` holds), plus scenario names, which stand in on an older save. */
function villainNames() {
	villains ??= /* @__PURE__ */ new Set([...[...CARDS_BY_ID.values()].filter((card) => card.type === "villain").map((card) => card.name), ...POOL_SCENARIOS.map((scenario) => scenario.name)]);
	return villains;
}
var axes;
/** Everything the Matchups grids can show, in release order: the scenarios, one column per hero, every modular set. */
function matchupAxes() {
	if (axes) return axes;
	const modulars = new Set(POOL_SCENARIOS.flatMap((scenario) => modularCandidatesFor(scenario).map((set) => set.id)));
	axes = {
		scenarios: POOL_SCENARIOS.map((scenario) => ({
			id: scenario.id,
			name: scenario.name
		})),
		heroes: [...new Set(POOL_STARTER_DECKS.map((deck) => deck.identityCardId))].map((id) => {
			const card = CARDS_BY_ID.get(id);
			return {
				id,
				name: card ? cardDisplayName(card) : id
			};
		}),
		modulars: POOL_ENCOUNTER_SETS.filter((set) => modulars.has(set.id)).map((set) => ({
			id: set.id,
			name: set.name
		}))
	};
	return axes;
}
var POOL_STATS_NAMES = {
	cardName: (id) => {
		const card = CARDS_BY_ID.get(id);
		return card ? cardDisplayName(card) : void 0;
	},
	cardType: (id) => CARDS_BY_ID.get(id)?.type,
	cardAspect: (id) => {
		const card = CARDS_BY_ID.get(id);
		return card && "aspect" in card ? card.aspect : void 0;
	},
	scenarioName: (id) => POOL_SCENARIOS.find((scenario) => scenario.id === id)?.name,
	starterDeck: (id) => {
		const deck = POOL_STARTER_DECKS.find((candidate) => candidate.id === id);
		return deck ? {
			identityCardId: deck.identityCardId,
			aspects: deck.aspects
		} : void 0;
	},
	starterDeckName: (id) => POOL_STARTER_DECKS.find((deck) => deck.id === id)?.name,
	scenarioModulars: (id) => POOL_SCENARIOS.find((scenario) => scenario.id === id)?.recommendedModularSetIds.map((set) => set) ?? [],
	isVillain: (name) => villainNames().has(name),
	matchupAxes,
	setName: (id) => POOL_ENCOUNTER_SETS.find((set) => set.id === id)?.name
};
function recordsOf(saves, known = {}) {
	const cards = /* @__PURE__ */ new Map();
	const decks = /* @__PURE__ */ new Map();
	const scenarios = /* @__PURE__ */ new Map();
	const sets = /* @__PURE__ */ new Map();
	const designers = /* @__PURE__ */ new Map();
	for (const save of saves) for (const pack of save.config?.packs ?? []) {
		const authors = (pack.authors?.length ?? 0) > 0 ? pack.authors : known[pack.id] ?? [];
		const designer = authors.length > 0 ? authors.join(" & ") : void 0;
		const mark = (id) => {
			if (designer) designers.set(id, designer);
		};
		for (const card of pack.cards) {
			cards.set(card.id, card);
			mark(card.id);
		}
		for (const deck of pack.decks) decks.set(deck.id, deck);
		for (const scenario of pack.scenarios ?? []) {
			scenarios.set(scenario.id, scenario);
			mark(scenario.id);
		}
		for (const set of pack.encounterSets ?? []) {
			sets.set(set.id, set);
			mark(set.id);
		}
	}
	return {
		cards,
		decks,
		scenarios,
		sets,
		designers
	};
}
function layered(base, { cards, decks, scenarios, sets, designers }) {
	if (cards.size === 0 && decks.size === 0 && scenarios.size === 0 && sets.size === 0) return base;
	return {
		...base,
		scenarioName: (id) => scenarios.get(id)?.name ?? base.scenarioName(id),
		scenarioModulars: (id) => {
			const scenario = scenarios.get(id);
			return scenario ? scenario.recommendedModularSetIds.map((set) => set) : base.scenarioModulars?.(id) ?? [];
		},
		setName: (id) => sets.get(id)?.name ?? base.setName?.(id),
		designerOf: (id) => designers.get(id) ?? base.designerOf?.(id),
		cardName: (id) => {
			const card = cards.get(id);
			return card ? cardDisplayName(card) : base.cardName(id);
		},
		cardType: (id) => cards.get(id)?.type ?? base.cardType(id),
		cardAspect: (id) => {
			const card = cards.get(id);
			return card ? "aspect" in card ? card.aspect : void 0 : base.cardAspect(id);
		},
		starterDeck: (id) => {
			const deck = decks.get(id);
			return deck ? {
				identityCardId: deck.identityCardId,
				aspects: deck.aspects
			} : base.starterDeck(id);
		},
		starterDeckName: (id) => decks.get(id)?.name ?? base.starterDeckName?.(id)
	};
}
/**
* The names for a set of saves: the pool's, then the cards and precons of the packs the saves were played with
* (`SaveMeta.config.packs`), so a custom hero's deck, cards and signature marks read right with the pack uninstalled.
* It reads the saved records only (no pack loading), so it runs in the stats worker.
*
* Saves may carry different versions of one pack. Per-game facts (a seat's hero and aspects from a precon id) come from
* that save's own packs through `forSave`. The names shown for an id across games (a card's or a precon's name, a
* card's type and aspect, the signature mark) follow one policy: the newest save's version wins (`updatedAt`, then
* `createdAt`, then id), so the answer never depends on the order the saves arrive in.
*
* `designers` names who made a pack saved before its authors were kept: the installed packs', read on the main thread
* in `player-stats-client.ts`.
*/
function statsNamesForSaves(saves, base = POOL_STATS_NAMES, designers = {}) {
	if (!saves.some((save) => (save.config?.packs?.length ?? 0) > 0)) return base;
	const aggregate = layered(base, recordsOf([...saves].sort((a, b) => (a.updatedAt ?? 0) - (b.updatedAt ?? 0) || (a.createdAt ?? 0) - (b.createdAt ?? 0) || String(a.id ?? "").localeCompare(String(b.id ?? ""))), designers));
	const own = /* @__PURE__ */ new WeakMap();
	return {
		...aggregate,
		forSave: (save) => {
			let names = own.get(save);
			if (!names) own.set(save, names = layered(base, recordsOf([save], designers)));
			return names;
		}
	};
}
export { statsNamesForSaves as n, POOL_STATS_NAMES as t };
