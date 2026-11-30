import { b as randomCivilWarScenario } from "./src-DScCXzM6.js";
// src/view/civil-war-random.ts
/**
* The Civil War builder's randomizer (docs/phase7-wave10-client.md 2.5): `randomCivilWarScenario` from `@mc/cards`
* behind the builder model's `CivilWarRandomizer` seam. The draw is the cards package's; this only carries the request
* across and the result back. Stages and sets are never pinned from the builder (they are what is being drawn), so the
* request has no way to name them.
*/
/** Keys are left out when undefined: the cards options type forbids an explicit `undefined`. */
var cardsRandomizer = (request) => {
	const options = {
		...request.side !== void 0 ? { side: request.side } : {},
		...request.leaderId !== void 0 ? { leaderId: request.leaderId } : {},
		...request.modularCount !== void 0 ? { modularCount: request.modularCount } : {}
	};
	const drawn = randomCivilWarScenario(request.seed, options);
	return {
		leaderId: drawn.scenarioId,
		stageIds: drawn.mainSchemeStageIds,
		modularSetIds: drawn.modularSetIds
	};
};
export { cardsRandomizer as t };
