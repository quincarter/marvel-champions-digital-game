import { i as t } from "./translate-7QrPtBxA.js";
// src/view/civil-war-blind.ts
var hiddenStageName = () => t("civilWar.hiddenStageName");
var hiddenStageText = () => t("civilWar.hiddenStageText");
var hiddenSetName = () => t("civilWar.hiddenSetName");
function stage2ReachedIn(game) {
	const scheme = game.mainScheme;
	return (scheme.stageOrder ? scheme.stageOrder.indexOf(scheme.stageIndex) : scheme.stageIndex) >= 1;
}
/** The sets of `setIds` with a card out of the encounter deck and off the set-aside pile. */
function revealedSetsIn(game, setIds) {
	const wanted = new Set(setIds);
	const waiting = new Set(game.encounterSetAside);
	for (const deck of Object.values(game.encounterDecks)) for (const id of deck.deck) waiting.add(id);
	for (const player of game.players) for (const id of player.dealtEncounter) waiting.add(id);
	for (const instance of Object.values(game.instances)) for (const id of instance.boostCards) waiting.add(id);
	const revealed = /* @__PURE__ */ new Set();
	for (const instance of Object.values(game.instances)) {
		if (waiting.has(instance.instanceId) && !instance.faceup) continue;
		const card = game.cardPool[instance.cardId];
		if (!card || !("encounterSetIds" in card)) continue;
		for (const id of card.encounterSetIds) if (wanted.has(id)) revealed.add(id);
	}
	return revealed;
}
/** Null when the game was not started blind (nothing to mask). `game` null means nothing has turned up yet. */
function blindRevealOf(config, game) {
	if (!config?.blind) return null;
	const modularSetIds = config.modularSetIds ?? [];
	return {
		stage2Reached: game ? stage2ReachedIn(game) : false,
		stage2Id: config.mainSchemeStageIds?.[1] ?? null,
		modularSetIds,
		revealedSetIds: game ? revealedSetsIn(game, modularSetIds) : /* @__PURE__ */ new Set()
	};
}
/** The name a modular set prints under: its own once it has turned up, else the hidden word. */
function maskedSetName(setId, name, reveal) {
	return reveal && reveal.modularSetIds.includes(setId) && !reveal.revealedSetIds.has(setId) ? hiddenSetName() : name;
}
/**
* The scenario sheet's lines for a blind game (Pause): the stage pair and the modular sets, hidden pieces as words and a
* count. `names` supplies the printed names of the picks.
*/
function blindSheetLines(reveal, names, stage1Id) {
	const stage2Known = reveal.stage2Reached && reveal.stage2Id ? names.stage(reveal.stage2Id) : null;
	const shown = reveal.modularSetIds.filter((id) => reveal.revealedSetIds.has(id)).map((id) => names.set(id));
	const hidden = reveal.modularSetIds.length - shown.length;
	const sets = [...shown, ...hidden > 0 ? [t("civilWar.nHidden", { count: hidden })] : []].join(", ");
	return [
		...stage1Id ? [t("civilWar.sumStage", {
			n: 1,
			name: names.stage(stage1Id)
		})] : [],
		t("civilWar.sumStage", {
			n: 2,
			name: stage2Known ?? t("civilWar.hiddenLower")
		}),
		t("civilWar.sumModular", { names: sets })
	];
}
/** Set breakdown rows of the encounter-deck preview with the unrevealed modular sets' names hidden (counts kept). */
function maskSetRows(rows, reveal) {
	if (!reveal) return rows;
	return rows.map((row) => ({
		...row,
		setName: maskedSetName(row.setId, row.setName, reveal)
	}));
}
/** The Inspect sheet of a main scheme stage the game has not reached: no name, text, keywords or art of its own. */
function maskedStageInspect(model) {
	return {
		...model,
		name: hiddenStageName(),
		rulesText: hiddenStageText(),
		printedText: null,
		flavor: null,
		keywords: [],
		keywordChips: [],
		keywordDefinitions: [],
		traits: [],
		stats: [],
		abilities: [],
		timing: [],
		art: null,
		howItWorks: null,
		footerLeft: "",
		footerRight: ""
	};
}
/**
* Events as the log may show them in a blind game: the "stages chosen" announcement names stage 2, so it is dropped
* until the main scheme has advanced past stage 1. Applied to every batch folded into the log (a resumed game's whole
* history included), so no log surface can print it.
*/
function eventsForBlindLog(events, reveal) {
	if (!reveal || reveal.stage2Reached) return events;
	return events.filter((event) => event.type !== "mainSchemeStagesChosen");
}
export { maskedStageInspect as a, maskSetRows as i, blindSheetLines as n, eventsForBlindLog as r, blindRevealOf as t };
