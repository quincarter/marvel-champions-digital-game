import "./src-DScCXzM6.js";
import { d as playableScenarioOffer } from "./scenario-options-ieT5nTSj.js";
import { a as openBuilderBuildYourOwn, o as openBuilderOn } from "./civil-war-builder-model-Ba_iX_d5.js";
import { S as setScenario, b as setMainSchemeStage, h as setCivilWarBlind, x as setModularSetIds } from "./setup-draft-DtQ6zPy2.js";
// src/view/civil-war-entry.ts
/**
* How a player reaches the Civil War scenario builder, and where it leads (docs/phase7-wave10-client.md 2.1, 2.10 and
* question 23A): a "Customize" button on a ready-made Civil War scenario's detail, one "Build your own" tile at the
* head of the Civil War shelf, and the last build remembered for the session (question 26A, no named saves).
*
* Everything here is a plain decision the scene only carries out. A Civil War scenario is one whose record names a side
* *and* whose offer states its main scheme stages (`@mc/cards`); the entry points therefore appear exactly when such a
* scenario is in the pool and are inert (absent) until then.
*/
var CUSTOMIZE_LABEL = "Customize this scenario";
/** The focus/stop id suffix and the roster id of the tile (`scenario:<id>`). */
var BUILD_YOUR_OWN_TILE_ID = "civil-war-builder";
var NOT_IN_POOL_MESSAGE = "The Civil War scenarios are not in this build's scenario list yet.";
var BUILDER_TILE = {
	builderTile: true,
	id: BUILD_YOUR_OWN_TILE_ID
};
var isBuilderTile = (entry) => "builderTile" in entry;
var defaultOffer = (id) => {
	try {
		return playableScenarioOffer(id);
	} catch {
		return null;
	}
};
/** True for a Civil War leader scenario the builder can open on: a side on the record and stages on the offer. */
function isCivilWarScenario(scenario, offerFor = defaultOffer) {
	if (!scenario || scenario.side === void 0) return false;
	return Boolean(offerFor(scenario.id)?.mainSchemeStages);
}
/** The "Customize" button: present only on a ready-made Civil War scenario. */
function customizeEntryOf(scenario, offerFor = defaultOffer) {
	return scenario && isCivilWarScenario(scenario, offerFor) ? {
		scenarioId: scenario.id,
		label: CUSTOMIZE_LABEL
	} : null;
}
/** The shelf (by id, a pack code) that carries the tile: the first shelf holding a Civil War scenario; null when none does. */
function builderTileShelfOf(shelves, offerFor = defaultOffer) {
	return shelves.find((shelf) => shelf.items.some((s) => isCivilWarScenario(s, offerFor)))?.id ?? null;
}
/** The shelves with the "Build your own" tile at the head of the Civil War shelf. Every other shelf is untouched. */
function shelvesWithBuilderTile(shelves, offerFor = defaultOffer) {
	const tileShelf = builderTileShelfOf(shelves, offerFor);
	return shelves.map((shelf) => shelf.id === tileShelf ? {
		...shelf,
		items: [BUILDER_TILE, ...shelf.items]
	} : shelf);
}
function rememberedBuildOf(draft) {
	if (!draft.civilWar) return null;
	return {
		scenarioId: draft.scenarioId,
		stageIds: draft.civilWar.stageIds,
		modularSetIds: draft.modularSetIds,
		blind: draft.civilWar.blind
	};
}
/** Puts a remembered build back on `draft` through the setup-draft functions, so the offer reconciles it. */
function recallBuild(draft, build) {
	let next = setScenario(draft, void 0, build.scenarioId);
	next = setModularSetIds(next, build.modularSetIds);
	build.stageIds.forEach((id, i) => {
		next = setMainSchemeStage(next, i + 1, id);
	});
	return setCivilWarBlind(next, build.blind);
}
var lastBuild = null;
/** Remembers the draft's build for the rest of the session (the scene calls this on every way out). */
function rememberBuild(draft) {
	lastBuild = rememberedBuildOf(draft) ?? lastBuild;
}
/**
* "Customize" opens on that scenario exactly as printed, at the review step. "Build your own" resumes the last build of
* the session at the side step, or the first leader as printed when there is none.
*/
function enterBuilder(kind, draft, scenarioId, offerFor = defaultOffer, remembered = lastBuild) {
	if (kind === "customize") return openBuilderOn(draft, scenarioId);
	if (remembered) return {
		draft: recallBuild(draft, remembered),
		step: 1
	};
	const offer = offerFor(scenarioId);
	return offer ? openBuilderBuildYourOwn(draft, offer) : openBuilderOn(draft, scenarioId);
}
function handoffOf(draft, poolScenarioIds) {
	return poolScenarioIds.has(draft.scenarioId) ? {
		kind: "seats",
		draft
	} : {
		kind: "blocked",
		message: NOT_IN_POOL_MESSAGE
	};
}
/** The Title's own row for the box (owner, 2026-10-13): directly under Campaign. */
var CIVIL_WAR_TITLE_LABEL = "Civil War!";
/** The unlock wave of the Civil War box (`progression/unlocks.ts`). */
var CIVIL_WAR_CYCLE_ID = "cycle10";
/**
* The Title's "Civil War!" row: present once the box is open (`waveLock` null: the same wave lock that opens the Civil
* War shelf on Scenario select) and a Civil War scenario is in the pool; absent, never disabled, before. Names the
* leader the builder opens on when there is no remembered build.
*/
function civilWarTitleEntryOf(waveLock, scenarios, offerFor = defaultOffer) {
	if (waveLock !== null) return null;
	const first = scenarios.find((s) => isCivilWarScenario(s, offerFor));
	return first ? { scenarioId: first.id } : null;
}
var builderOrigin = "scenarioSelect";
/** Remembered for the session, so coming back from hero select (or Table setup) to the builder still backs out to the same place. */
var setBuilderOrigin = (origin) => {
	builderOrigin = origin;
};
var lastBuilderOrigin = () => builderOrigin;
export { enterBuilder as a, isCivilWarScenario as c, setBuilderOrigin as d, shelvesWithBuilderTile as f, customizeEntryOf as i, lastBuilderOrigin as l, CIVIL_WAR_TITLE_LABEL as n, handoffOf as o, civilWarTitleEntryOf as r, isBuilderTile as s, CIVIL_WAR_CYCLE_ID as t, rememberBuild as u };
