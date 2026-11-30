import { r as campaignModularPickProblem } from "./src-DScCXzM6.js";
import { E as CUSTOM_SHELF_ID, a as POOL_HERO_SHELF_PACKS, m as currentEncounterSets, n as CORE_MODULAR_SET_IDS, z as packModularSetChoices } from "./pool-H7vPnMc2.js";
import { _ as modularPickProblem } from "./setup-B2CYFpGG.js";
import { t as loadedPacks } from "./pack-registry-v1TXLJl5.js";
// src/view/modular-exclusions.ts
var MODULAR_SET_EXCLUSIONS = [{
	scenarioId: "tower-defense",
	setId: "infinity_gauntlet",
	reason: "Needs one villain (MC21 p. 16)"
}, {
	scenarioId: "baron-zemo",
	setId: "s.h.i.e.l.d._executive_board",
	reason: "Already in play"
}];
/** The reason `setId` may not be used with `scenarioId`, or null when the pairing is allowed. */
function modularExclusionReason(scenarioId, setId, table = MODULAR_SET_EXCLUSIONS) {
	return table.find((e) => e.scenarioId === scenarioId && e.setId === setId)?.reason ?? null;
}
// src/view/modular-candidates.ts
/**
* Which modular encounter sets Table setup offers for a scenario (owner decision 2026-10-04). RRG 1.8 "Modular
* Encounter Set" (p. 28): modular sets "can be added to and/or removed from nearly any scenario"; the FAQ calls a set
* modular when it is neither scenario-specific nor campaign-specific. So the picker offers every modular set of every
* unlocked pack, the scenario's own recommendation first.
*
* A set is a candidate when `@mc/cards`' `isModularChoice` accepts it (not the scenario's own set or difficulty set, not
* Standard/Expert, nemesis, obligation-campaign, campaign, competitive or extra) and it is not scenario-specific:
*
* - a set a scenario names among its own `encounterSetIds` and no scenario recommends as a modular set (Rhino, Klaw,
*   Hela's own sets). Sets such as Sentinels or Brotherhood are both a scenario's own and another's modular pick, so
*   they stay modular;
* - a set holding a villain or main scheme card (the Wrecking Crew's four villain sets).
*
* Unlocking follows the app's one source (`progression/unlocks.ts`): a set is offered once the wave (`Cycle.id`) of any
* pack it shipped in is open. The scenario's own recommended sets are always offered, since the table is playing it.
*
* Scenarios that restrict the pool keep it: a restricted `modularSetPool` (Spiral, Mojo) offers only its own sets, and a
* scenario that calls for no modular sets (Breakout, The Hood) keeps the short list it always had, because there is
* nothing to add a set to.
*/
/** Every pack open: the whole pool (tests, and `?unlock=all`). */
var ALL_OPEN = {
	isCycleOpen: () => true,
	officialPrintAndPlay: true
};
var RECOMMENDED_GROUP_ID = "recommended";
var EXTRAS_GROUP_ID = "extras";
/** A restricted pool's own sets, drawn as one unlabeled group. */
var POOL_GROUP_ID = "pool";
/** The other side's sets in a Civil War scenario: listed last, disabled, folded by default (owner, question 7b = A). */
var OTHER_SIDE_GROUP_ID = "other-side";
/** The scenario's own side's sets that its leader does not recommend: "Registration sets" / "Resistance sets". */
var OWN_SIDE_GROUP_ID = "own-side";
var CYCLE_BY_PACK = (() => {
	const byCycle = /* @__PURE__ */ new Map();
	const byPack = /* @__PURE__ */ new Map();
	for (const pack of POOL_HERO_SHELF_PACKS) {
		let info = byCycle.get(pack.cycleId);
		if (!info) {
			info = {
				id: pack.cycleId,
				label: pack.cycleId === "promo" ? "Promo" : pack.cycleName,
				order: byCycle.size
			};
			byCycle.set(pack.cycleId, info);
		}
		byPack.set(pack.code, info);
	}
	return byPack;
})();
/** The cycle a set is grouped under: its first pack's. Null for a set whose pack is not in the pool. */
function cycleOfSet(set) {
	for (const code of set.packCodes) {
		const info = CYCLE_BY_PACK.get(code);
		if (info) return info;
	}
	return null;
}
/** True once any pack the set shipped in is open. A set with no known pack is never hidden. */
function setIsUnlocked(set, scope) {
	const cycles = set.packCodes.map((code) => CYCLE_BY_PACK.get(code)).filter((c) => c !== void 0);
	if (cycles.length > 0 && cycles.every((c) => c.id === "promo")) return scope.officialPrintAndPlay === true;
	return cycles.length === 0 || cycles.some((c) => scope.isCycleOpen(c.id));
}
/**
* SEAM for the cards package's refusal text. Today the client words the other side's reason from the data (`side`);
* once `modularPickProblem` refuses a set of the other side with its own message (MC56 p. 4), return that message here
* (`modularPickProblem(scenario, set.id, POOL_ENCOUNTER_SETS)`) and nowhere else.
*/
function otherSideReason(scenario, set) {
	if (set.side === void 0 || scenario.side === void 0 || set.side === scenario.side) return null;
	return `${set.name} is a ${set.side} set; this scenario is ${scenario.side} (MC56 p. 4)`;
}
/**
* True for a set the picker may list for `scenario`, before the unlock gate: exactly what the builders accept, plus the
* pairings `MODULAR_SET_EXCLUSIONS` names, which are listed disabled with their short reason (the builder refuses them).
*/
function isOfferable(set, scenario, pool) {
	const { side: _side, ...sideless } = scenario;
	return modularPickProblem(sideless, set.id, pool) === null || modularExclusionReason(scenario.id, set.id) !== null;
}
/**
* Every modular candidate for `scenario` among `encounterSets` (the app's pool by default), in draw order: the recommended sets, then the rest grouped by cycle in
* release order (the pool's own declaration order inside a cycle).
*/
function modularCandidatesFor(scenario, scope = ALL_OPEN, encounterSets = currentEncounterSets(), campaign) {
	const recommended = scenario.recommendedModularSetIds.map((id) => id);
	const isRecommended = (id) => recommended.includes(id);
	if (scenario.modularSetPool?.restricted) return scenario.modularSetPool.setIds.map((id) => ({
		id,
		recommended: isRecommended(id),
		groupId: POOL_GROUP_ID,
		groupLabel: null
	}));
	const out = recommended.map((id) => ({
		id,
		recommended: true,
		groupId: RECOMMENDED_GROUP_ID,
		groupLabel: "Recommended"
	}));
	const have = new Set(recommended);
	const setsById = new Map(encounterSets.map((set) => [set.id, set]));
	const noModulars = scenario.modularSetCount === 0 && scenario.modularSetPool === void 0;
	const packs = loadedPacks();
	const packSetIds = new Set(packs.flatMap((pack) => (pack.encounterSets ?? []).map((set) => set.id)));
	const packChoices = packSetIds.size === 0 || campaign !== void 0 || scenario.side !== void 0 || scenario.modularSetPool !== void 0 ? /* @__PURE__ */ new Set() : new Set(packModularSetChoices(scenario, packs).map((set) => set.id));
	const keyed = (noModulars ? CORE_MODULAR_SET_IDS.map((id) => setsById.get(id)).filter((s) => s !== void 0) : encounterSets.filter((set) => packSetIds.has(set.id) ? packChoices.has(set.id) : isOfferable(set, scenario, encounterSets) && setIsUnlocked(set, scope))).filter((set) => !have.has(set.id)).map((set, index) => ({
		set,
		index,
		cycle: cycleOfSet(set)
	}));
	keyed.sort((a, b) => (a.cycle?.order ?? 999) - (b.cycle?.order ?? 999) || a.index - b.index);
	const otherSide = [];
	const ownSide = [];
	const neutral = [];
	for (const { set, cycle } of keyed) {
		const reason = otherSideReason(scenario, set);
		if (reason !== null) otherSide.push({
			id: set.id,
			recommended: false,
			groupId: OTHER_SIDE_GROUP_ID,
			groupLabel: "Other side",
			disabledReason: reason
		});
		else if (set.side !== void 0 && set.side === scenario.side) ownSide.push({
			id: set.id,
			recommended: false,
			groupId: OWN_SIDE_GROUP_ID,
			groupLabel: set.side === "registration" ? "Registration sets" : "Resistance sets"
		});
		else if (packSetIds.has(set.id)) neutral.push({
			id: set.id,
			recommended: false,
			groupId: CUSTOM_SHELF_ID,
			groupLabel: "Custom packs"
		});
		else neutral.push({
			id: set.id,
			recommended: false,
			groupId: cycle?.id ?? "other",
			groupLabel: cycle?.label ?? "Other"
		});
	}
	out.push(...ownSide, ...neutral, ...otherSide);
	if (!campaign) return out;
	return out.map((candidate) => {
		const problem = campaignModularPickProblem(campaign, scenario, candidate.id, encounterSets);
		return candidate.disabledReason === void 0 && campaign.prohibited?.encounterSetIds?.some((id) => id === candidate.id) && problem ? {
			...candidate,
			disabledReason: problem.replace(candidate.id, setsById.get(candidate.id)?.name ?? candidate.id)
		} : candidate;
	});
}
/** Whether `set` (an extra, such as Longshot) is offered: its pack is open. */
function extraSetIsOffered(set, scope) {
	return setIsUnlocked(set, scope);
}
export { extraSetIsOffered as a, modularExclusionReason as c, RECOMMENDED_GROUP_ID as i, EXTRAS_GROUP_ID as n, modularCandidatesFor as o, POOL_GROUP_ID as r, MODULAR_SET_EXCLUSIONS as s, ALL_OPEN as t };
