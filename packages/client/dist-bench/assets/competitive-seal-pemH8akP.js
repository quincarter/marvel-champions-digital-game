import { o as titleSharedWithLeader } from "./competitive-start-DreeeSWg.js";
import { i as effectiveSetIds } from "./civil-war-builder-model-Ba_iX_d5.js";
// src/view/competitive-seal.ts
var sealing = null;
/** The side whose scenario is being built for the other team, or null in every ordinary builder. */
var sealingFor = () => sealing;
function startSealing(team) {
	sealing = team;
}
function stopSealing() {
	sealing = null;
}
/**
* What a builder draft seals for the other team: the leader, the modular sets and the two main scheme stages, the plain
* data `parseSealedScenario` (`live/competitive-start.ts`) reads back at Start. Null when the draft is no Civil War build.
*/
function sealedScenarioOf(draft, offer) {
	if (!draft.civilWar) return null;
	return {
		leaderScenarioId: draft.scenarioId,
		modularSetIds: effectiveSetIds(draft, offer),
		mainSchemeStageIds: draft.civilWar.stageIds,
		...draft.extraModularSetIds.length > 0 ? { extraModularSetIds: draft.extraModularSetIds } : {}
	};
}
/**
* The first hero among `heroes` (a team's seat decks' identity card ids, null for a seat with no deck) whose name is the title of the
* team's own leader, or null. A team cannot field an identity that shares a title with its own leader (MC56 pp. 14, 16);
* the engine refuses it at Start, and this tells the team before it seals.
*/
function heroSharingLeaderTitle(heroes, leaderName, cards) {
	for (const cardId of heroes) {
		const clash = cardId === null ? null : titleSharedWithLeader(cards.get(cardId), leaderName);
		if (clash) return clash;
	}
	return null;
}
export { stopSealing as a, startSealing as i, sealedScenarioOf as n, sealingFor as r, heroSharingLeaderTitle as t };
