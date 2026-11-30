import { i as t } from "./translate-7QrPtBxA.js";
import { d as playableScenarioOffer } from "./scenario-options-ieT5nTSj.js";
import "./src-DScCXzM6.js";
// src/view/civil-war-label.ts
/**
* The one-line name of a Civil War game, built from its stored `SessionConfig` alone (docs/phase7-wave10-client.md
* section 9): "Civil War: Iron Man" for a leader as printed, "Custom Civil War: Iron Man, Cut Off Support then
* Negative Zone Prison, 4 sets" for the player's own picks, "Random Civil War: ..." for a roll left as it fell. A game
* played blind keeps its hidden pieces hidden here too: the label cannot read the log, so stage 2 and every set stay
* hidden words and a count.
*
* Names come from the cards package's offer, never from the save's own text. `null` for any game that is not a
* Civil War leader's, so callers fall back to the scenario's name.
*/
var defaultOffer = (id) => {
	try {
		return playableScenarioOffer(id);
	} catch {
		return null;
	}
};
var plural = (count, one) => `${count} ${one}${count === 1 ? "" : "s"}`;
var sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));
/** "custom" or "random" for a Civil War game the player built or rolled; "ready" for a leader as printed; null for any other scenario. */
function civilWarKindOf(config, offerFor = defaultOffer) {
	const label = describeCivilWar(config, offerFor);
	if (label === null) return null;
	return label.startsWith("Random") ? "random" : label.startsWith("Custom") ? "custom" : "ready";
}
function describeCivilWar(config, offerFor = defaultOffer) {
	const offer = offerFor(config.scenarioId);
	const stages = offer?.mainSchemeStages;
	if (!offer || !stages) return null;
	const leader = offer.sides?.flatMap((side) => side.leaders).find((l) => l.scenarioId === config.scenarioId)?.name ?? config.scenarioId;
	const stageName = (number, id) => stages.stages.find((s) => s.stageNumber === number)?.options.find((o) => o.printedCardId === id)?.name ?? "?";
	const recommendedSets = (offer.modularSets ?? []).filter((s) => s.recommended).map((s) => s.id);
	const stageIds = config.mainSchemeStageIds ?? stages.recommended;
	const setIds = config.modularSetIds ?? recommendedSets;
	const readyMade = !config.randomScenario && stageIds.length === stages.recommended.length && stageIds.every((id, i) => id === stages.recommended[i]) && sameIds(setIds, recommendedSets);
	const kind = config.randomScenario ? "Random" : readyMade ? "" : "Custom";
	const heading = `${kind ? `${kind} ` : ""}Civil War${config.blind ? " (blind)" : ""}`;
	if (readyMade && !config.blind) return `${heading}: ${leader}`;
	return `${heading}: ${leader}, ${config.blind ? `${stageName(1, stageIds[0])} then a hidden stage 2, ${plural(setIds.length, "set")} hidden` : `${stageName(1, stageIds[0])} then ${stageName(2, stageIds[1])}, ${plural(setIds.length, "set")}`}`;
}
// src/view/continue-label.ts
/** `names` widened with the config's own packs, when it carries any and the names know how. */
function labelNamesFor(config, names) {
	const packs = config.packs;
	return packs && packs.length > 0 && names.forPacks ? names.forPacks(packs) : names;
}
function continueLabelOf(save, names) {
	return t("title.continue", {
		game: gameLabelOf(save.config, names),
		n: save.round
	});
}
/** "Rhino · Spider-Man": what a game is, without its round — the name a sync conflict prompt shows. */
function gameLabelOf(config, names) {
	names = labelNamesFor(config, names);
	return `${describeCivilWar(config) ?? config.packs?.flatMap((pack) => pack.scenarios ?? []).find((s) => s.id === config.scenarioId)?.name ?? names.scenarioName(config.scenarioId) ?? config.scenarioId} · ${config.players.map((player) => {
		if (!("starterDeckId" in player)) return names.identityName(player.identityCardId) ?? player.identityCardId;
		return names.starterDeckName(player.starterDeckId)?.split(/ — | \/ /)[0] ?? player.starterDeckId;
	}).join(", ")}`;
}
export { describeCivilWar as i, gameLabelOf as n, civilWarKindOf as r, continueLabelOf as t };
