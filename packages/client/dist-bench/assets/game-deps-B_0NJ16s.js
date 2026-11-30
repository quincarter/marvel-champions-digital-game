import { B as packScenarioRecords, C as poolViewOfPacks, R as packEncounterSetRecords, i as POOL_ENCOUNTER_SETS, s as POOL_SCENARIOS } from "./pool-H7vPnMc2.js";
// src/content/game-deps.ts
var packs;
/** Records which packs the game on the table was built with (`undefined` for none or no game). */
function setGamePacks(next) {
	if (packs && next && packs.length === next.length && packs.every((pack, i) => pack.id === next[i].id && pack.version === next[i].version)) return;
	packs = next;
}
/** The engine deps the game on the table runs with. */
function gameDeps() {
	return poolViewOfPacks(packs).deps;
}
/** Every card of the game on the table, by id. */
function gameCardsById() {
	return poolViewOfPacks(packs).cardsById;
}
var SET_NAMES = /* @__PURE__ */ new WeakMap();
/** An encounter set's name in the game on the table, by a map cached per set list; undefined for an unknown id. */
function gameEncounterSetName(id) {
	const sets = gameEncounterSets();
	let names = SET_NAMES.get(sets);
	if (!names) {
		names = new Map(sets.map((set) => [set.id, set.name]));
		SET_NAMES.set(sets, names);
	}
	return names.get(id);
}
var GAME_SCENARIOS = /* @__PURE__ */ new WeakMap();
var GAME_SETS = /* @__PURE__ */ new WeakMap();
/** Every scenario of the game on the table: the base pool's plus its own packs' (not what is installed now). */
function gameScenarios() {
	if (!packs || packs.length === 0) return POOL_SCENARIOS;
	let list = GAME_SCENARIOS.get(packs);
	if (!list) {
		list = [...POOL_SCENARIOS, ...packScenarioRecords(packs)];
		GAME_SCENARIOS.set(packs, list);
	}
	return list;
}
/** Every encounter set of the game on the table: the base pool's plus its own packs'. */
function gameEncounterSets() {
	if (!packs || packs.length === 0) return POOL_ENCOUNTER_SETS;
	let list = GAME_SETS.get(packs);
	if (!list) {
		list = [...POOL_ENCOUNTER_SETS, ...packEncounterSetRecords(packs)];
		GAME_SETS.set(packs, list);
	}
	return list;
}
export { gameScenarios as a, gameEncounterSets as i, gameDeps as n, setGamePacks as o, gameEncounterSetName as r, gameCardsById as t };
