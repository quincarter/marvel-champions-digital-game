import { Ks as CORE_STARTER_DECKS, Rc as cardId, d as WAVE11_STARTER_DECKS, l as WAVE11_ENCOUNTER_SETS, o as WAVE10_SCENARIOS, r as PLAYABLE_CARDS, u as WAVE11_SCENARIOS } from "./src-CjKF1qqL.js";
import { as as COMPETITIVE_MODE_UNAVAILABLE_MESSAGE, cc as playerId, dc as difficultyEncounterSetIds, fc as difficultyOf, pc as difficultySetChoiceErrors } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { Fo as forEachPlayer, Us as putIntoPlay, Wp as thatPlayer, Xu as chosen, Zc as selectCards, _ as modularPickProblem, a as modularSetupCardIds, bd as eachPlayer, d as checkModularPickCount, f as chooseModularSets, g as modularPickCountRange, h as modularPickCountProblem, l as PLAYABLE_ENCOUNTER_SETS, m as extraModularCardIds, o as resolveModes, r as encounterCardsOf, s as setSeparateDecks, t as checkScenarioSetupOptions, u as PLAYABLE_SCENARIO_RECORDS, v as scenarioOwnSetIds, vo as encounterSetAside, vp as query, x as scenarioIsScripted } from "./setup-B2CYFpGG.js";
import { d as offersEasierStart, f as offersGenePoolThreat, o as mainSchemeStagesOffer, p as standardSetReplaceable, r as wave10MainSchemeCard, s as mainSchemeStagesProblem, t as WAVE10_GAME_ENCOUNTER_SETS, u as withoutBackFaces, y as infinitesGenePoolThreatRecommendation } from "./setup-DBR9_Mxt.js";
import { t as WAVE11_CARDS } from "./cards-DaRWqPGn.js";
// ../cards/src/wave11/setup.ts
/**
* Every encounter set a wave 11 game can name: the playable sets and the wave's own. The wave is not joined to
* `PLAYABLE_ENCOUNTER_SETS` yet, so its sets are added here (each once, the playable record first).
*/
var WAVE11_GAME_ENCOUNTER_SETS = (() => {
	const seen = /* @__PURE__ */ new Set();
	return [...PLAYABLE_ENCOUNTER_SETS, ...WAVE11_ENCOUNTER_SETS].filter((set) => !seen.has(set.id) && !!seen.add(set.id));
})();
var cardsById = new Map(WAVE11_CARDS.map((card) => [card.id, card]));
/** A `WAVE11_SCENARIOS` record, or a throw naming the id. */
function wave11ScenarioRecord(scenarioId) {
	const record = WAVE11_SCENARIOS.find((scenario) => scenario.id === scenarioId);
	if (!record) throw new Error(`no wave 11 scenario ${scenarioId}`);
	return record;
}
/**
* The villain option a game of `scenario` is played against: `villainSetId`'s, or the default when it is absent. Null at
* a scenario whose villain is not a choice and no set was asked for. Throws for a set that is not one of the options,
* and for any set at a scenario without options, rather than building a game against another villain silently.
*/
function villainOptionOf(scenario, villainSetId) {
	const choice = scenario.villainOptions;
	if (!choice) {
		if (villainSetId !== void 0) throw new Error(`${scenario.name}: the villain is not a setup choice (no villainOptions), got ${villainSetId}`);
		return null;
	}
	if (choice.keyedBy === "card") {
		if (villainSetId !== void 0) throw new Error(`${scenario.name}: its villains share one encounter set; choose one by villainCardId`);
		return cardKeyedOption(scenario, choice.defaultCardId);
	}
	const wanted = villainSetId ?? choice.defaultSetId;
	const option = choice.options.find((candidate) => candidate.villainSetId === wanted);
	if (!option) throw new Error(`${scenario.name}: ${wanted} is not one of its villains (${choice.options.map((o) => o.villainSetId).join(", ")})`);
	return option;
}
/**
* `scenario` played against one of its villain options (docs/phase7-wave11-scenarios.md §S3.3): the option's villain
* card, stages and victory in place of the record's, and its villain set in place of the default's among the
* encounter sets (MC60 p. 9 step 6: "Gather your chosen main scheme, your chosen villain, and their corresponding
* encounter sets"). The record is returned as it is for the default or a scenario without options.
*/
function scenarioWithVillain(scenario, villainSetId) {
	const option = villainOptionOf(scenario, villainSetId);
	if (!option || scenario.villainOptions?.keyedBy === "card") return scenario;
	const defaultSetId = scenario.villainOptions.defaultSetId;
	const { expertVillains: _expert, victory: _victory, ...rest } = scenario;
	return {
		...rest,
		villainCardId: option.villainCardId,
		villainStages: option.villainStages,
		encounterSetIds: scenario.encounterSetIds.map((id) => id === defaultSetId ? option.villainSetId : id),
		...option.victory ? { victory: option.victory } : {},
		...option.expertVillainCardId ? { expertVillains: {
			villainCardId: option.expertVillainCardId,
			setAsideVillainCardIds: []
		} } : {}
	};
}
/** What a card-keyed choice's `villainCardId` is given to leave the pick to the game's seeded draw. */
var RANDOM_VILLAIN = "random";
/** Whether `villainCardId` is one of a card-keyed choice's villain cards. */
function cardKeyedHasOption(scenario, villainCardId) {
	return (scenario.villainOptions?.options ?? []).some((option) => option.villainCardId === villainCardId);
}
/** A card-keyed choice's option by its villain card, or a throw naming the options. */
function cardKeyedOption(scenario, villainCardId) {
	const options = scenario.villainOptions?.options ?? [];
	const option = options.find((candidate) => candidate.villainCardId === villainCardId);
	if (!option) throw new Error(`${scenario.name}: ${villainCardId ?? "no card"} is not one of its villains (${options.map((o) => o.villainCardId).join(", ")})`);
	return option;
}
/**
* A card-keyed villain choice (`villainOptions.keyedBy: "card"`; docs/phase7-shadowland.md §4.1) as the engine's
* `GameSetupConfig.villainChoice`, or null at a scenario without one. `villainCardId` picks an option; absent or
* `"random"` leaves the draw to the engine's seeded RNG when the record's `selection` is `"random"`, and is the default
* card otherwise. The options carry their `linkedCardIds`: the chosen villain's are shuffled into the encounter deck,
* the rest of the set waits set aside (RRG 1.8 "Linked", p. 27; Shadows in the Night 1A, Shadow Labyrinth 1A).
* Throws for a card that is not an option, and for a card at a scenario whose choice is not card-keyed.
*
* Hidden while set aside (rules expert, reading (a)): 65038A prints no "reveal" (unlike 65001A "and reveal its side
* A"); 65039 2A "Reveal the chosen villain's side A" and 65040 "side A faceup" are the first reveals, so the choice and
* the unchosen linked cards stay facedown while set aside. RRG 1.8 "Set Aside" p. 39 is silent on visibility; engine
* reading from the card text (docs/phase7-shadowland.md).
*/
function villainChoiceOf(scenario, villainCardId) {
	const choice = scenario.villainOptions;
	if (choice?.keyedBy !== "card") {
		if (villainCardId !== void 0) throw new Error(`${scenario.name}: the villain is not chosen by card here, got ${villainCardId}`);
		return null;
	}
	const random = choice.selection === "random";
	const asked = villainCardId === "random" ? void 0 : villainCardId;
	if (villainCardId === "random" && !random) throw new Error(`${scenario.name}: the players choose the villain; it is not drawn at random`);
	const pick = asked ?? (random ? void 0 : choice.defaultCardId);
	if (pick !== void 0) cardKeyedOption(scenario, pick);
	return {
		options: choice.options.map((option) => ({
			villainCardId: option.villainCardId,
			linkedCardIds: option.linkedCardIds ?? []
		})),
		...pick !== void 0 ? { pick } : {},
		chosenVillain: choice.chosenVillain ?? "inPlay"
	};
}
/**
* A wave 11 or Core starter deck as a player seat, quantities expanded. Another wave's precon is seated through
* `playableScenario`, which resolves it to a deck list first.
*/
function wave11StarterDeckSetup(starterDeckId) {
	const starter = [...WAVE11_STARTER_DECKS, ...CORE_STARTER_DECKS].find((d) => d.id === starterDeckId);
	if (!starter) throw new Error(`no wave 11 or Core starter deck ${starterDeckId}`);
	return {
		identityCardId: starter.identityCardId,
		aspects: starter.aspects,
		deck: starter.cards.flatMap(({ cardId: id, quantity }) => Array.from({ length: quantity }, () => id))
	};
}
var seatsOf = (players) => players.map((seat) => {
	if ("starterDeckId" in seat) return wave11StarterDeckSetup(seat.starterDeckId);
	return {
		identityCardId: seat.identityCardId,
		deck: seat.deck,
		...seat.aspects ? { aspects: seat.aspects } : {}
	};
});
/** `GameSetupConfig.mainSchemeChoice` from the record and the seats' picks (see `Wave11ScenarioOptions`). */
function mainSchemeChoiceOf(scenario, options, expert) {
	const choice = scenario.mainSchemeChoice;
	const picks = options.mainSchemePicks;
	if (!choice) {
		if (picks !== void 0) throw new Error(`${scenario.name}: there is one main scheme, not one per player`);
		return;
	}
	if (expert) {
		if (picks !== void 0) throw new Error(`${scenario.name}: each main scheme is drawn at random in expert mode`);
		return {
			kind: choice.kind,
			cardIds: choice.cardIds
		};
	}
	if (picks === void 0 || picks.length !== options.players.length) throw new Error(`${scenario.name}: each player chooses a main scheme (mainSchemePicks, one per seat)`);
	return {
		kind: choice.kind,
		cardIds: choice.cardIds,
		picks: Object.fromEntries(picks.map((card, index) => [playerId(`p${index + 1}`), card]))
	};
}
/** A wave 11 scenario's `GameSetupConfig` from its record (`WAVE11_SCENARIOS`); see `buildWave11Scenario`. */
function wave11Scenario(scenarioId, options) {
	return buildWave11Scenario(wave11ScenarioRecord(scenarioId), options);
}
var HEART_OF_SHADOW = "heart-of-shadow";
/** Creeping Corruption (Black Flower 72A). */
var CREEPING_CORRUPTION_ID = cardId("65072a");
/**
* "Each player puts a Creeping Corruption upgrade into play. Set the rest aside" for a standalone game (Setup keyword,
* Max 1 per player). It resolves as scenario text after Appendix II step 12 rather than at step 11, which no effect
* between the two can tell apart: the copies are held back from step 11 so that all four do not land under one player.
*/
var PUT_CREEPING_CORRUPTION = {
	id: "black_flower.creeping-corruption",
	text: "Each player puts a Creeping Corruption upgrade (72A) into play. Set the rest aside.",
	citation: "MC65 pp. 4, 9; RRG 1.8 Setup (Keyword)",
	effects: [forEachPlayer(eachPlayer, selectCards("cc", encounterSetAside(query("upgrade", { printedId: CREEPING_CORRUPTION_ID }), { random: 1 })), putIntoPlay(chosen("cc"), thatPlayer))]
};
/** Every printed copy of Creeping Corruption (72A). */
function creepingCorruptionCopies() {
	const card = WAVE11_CARDS.find((c) => c.id === "65072a");
	if (!card) throw new Error("Creeping Corruption (65072a) is not in the wave 11 card pool");
	return Array.from({ length: card.quantityInSet }, () => card.id);
}
/**
* Player-typed cards with an encounter back that belong to one of the game's sets through `specificTo` (a player card
* type has no `encounterSetIds`): Shop Proprietor (60139), the Protection Racket set's ally, revealed from the encounter
* deck ("When Revealed: Put Shop Proprietor into play under your control").
*/
function encounterBackedCardIds(sets) {
	const ids = [];
	for (const card of WAVE11_CARDS) {
		if (card.cardBack !== "encounter" || !("specificTo" in card) || card.specificTo?.kind !== "scenario") continue;
		if (!sets.includes(card.specificTo.encounterSetId)) continue;
		if ("encounterSetIds" in card && card.encounterSetIds.length > 0) continue;
		for (let copy = 0; copy < card.quantityInSet; copy++) ids.push(card.id);
	}
	return ids;
}
/**
* The villain fields of a game whose card-keyed choice puts the chosen villain in play (`chosenVillain: "inPlay"`):
* the pick's when there is one. A random draw happens in the engine, after this config is built, so every option must
* start on the same side and stage indexes and none may carry its own victory or expert card: the config's fields then
* hold whichever is drawn (the engine puts the drawn card in `villainCardId`'s place). Throws when they differ, rather
* than build a game whose stages fit one villain only.
*/
function chosenVillainPlan(record, choice, planOf) {
	const options = record.villainOptions.options;
	if (record.expertVillains) throw new Error(`${record.name}: a card-keyed villain choice cannot be combined with expertVillains`);
	for (const option of options) if (option.victory !== void 0 || option.expertVillainCardId !== void 0) throw new Error(`${record.name}: a card-keyed villain option cannot carry its own victory or expert villain`);
	const plan = planOf(cardKeyedOption(record, choice.pick ?? record.villainOptions.defaultCardId ?? options[0]?.villainCardId));
	if (choice.pick === void 0) for (const option of options) {
		const other = planOf(option);
		if (other.side.side !== plan.side.side || other.start !== plan.start || other.last !== plan.last) throw new Error(`${record.name}: its villains start on different sides or stages; a random draw needs them alike`);
	}
	return plan;
}
/**
* A wave 11 scenario's `GameSetupConfig` from a scenario record and the players' choices (RRG 1.8 Appendix II, p. 51;
* MC60 p. 5). Throws for a choice the rules forbid.
*
* - **Villain** (§S3.3): the chosen option's card, started at the difficulty's first stage and ending at its last
*   (I-II standard, II-III expert; Typhoid Mary A standard, B expert, MC60 p. 5), and its victory (Typhoid Mary's
*   Disturbed Psyche wins the game, so `"cardAbility"`). An `expertVillains` card (Kingpin's B1/B2) replaces the villain
*   in expert mode, started at its first stage. A card-keyed choice (Shadowland's Dark Protégé) is passed to the engine
*   as `villainChoice` (`villainChoiceOf`): it draws the villain, shuffles that villain's linked cards in and sets the
*   rest of the set aside, the chosen card being the villain (`"inPlay"`) or set aside beside the record's own villain
*   (`"setAside"`, Shadow Labyrinth's Shifting Corridors).
* - **Encounter deck**: the scenario's sets with the chosen villain's, the modular sets, and the Standard (plus Expert)
*   sets, a double-sided card once by its front face. Permanent and Setup cards stay in it: the villains' and stage
*   1A's Setup texts find them there, and step 11 puts setup cards into play (RRG 1.8 "Find", "Setup (Keyword)").
* - **Main schemes**: one per player where the record says so (`mainSchemeChoice`).
*/
function buildWave11Scenario(record, options) {
	checkScenarioSetupOptions(record.id, options.setupOptions);
	const campaignVillainCard = record.villainOptions?.keyedBy === "card" && options.villainCardId === void 0 && cardKeyedHasOption(record, options.villainSetId) ? options.villainSetId : void 0;
	const scenario = scenarioWithVillain(record, campaignVillainCard === void 0 ? options.villainSetId : void 0);
	const villainChoice = villainChoiceOf(record, options.villainCardId ?? campaignVillainCard);
	const modes = resolveModes(options.difficulty, options.modes);
	const difficulty = difficultyOf(modes);
	const expertVillain = difficulty === "expert" ? scenario.expertVillains : void 0;
	/** A villain card's first side and the stage indexes `stages[difficulty]` names on it. */
	const villainPlan = (cardId, stages) => {
		const villain = cardsById.get(cardId);
		if (!villain || villain.type !== "villain") throw new Error(`${cardId} is not a villain`);
		const side = villain.sides[0];
		if (!side) throw new Error(`${villain.name} has no sides`);
		const stageIndex = (stageNumber) => {
			const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
			if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
			return index;
		};
		const [firstStage, lastStage] = stages[difficulty];
		return {
			villainCardId: cardId,
			side,
			start: expertVillain ? 0 : stageIndex(firstStage),
			last: expertVillain ? side.stages.length - 1 : stageIndex(lastStage)
		};
	};
	const plan = villainChoice?.chosenVillain === "inPlay" ? chosenVillainPlan(record, villainChoice, (option) => villainPlan(option.villainCardId, option.villainStages)) : villainPlan(expertVillain ? expertVillain.villainCardId : scenario.villainCardId, scenario.villainStages);
	if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1-4 players");
	checkModularPickCount(scenario, options.modularSetIds);
	const modular = chooseModularSets(scenario, WAVE11_GAME_ENCOUNTER_SETS, {
		...options,
		playerCount: options.players.length
	});
	if (options.difficultySets) {
		const errors = difficultySetChoiceErrors(options.difficultySets, WAVE11_GAME_ENCOUNTER_SETS);
		if (errors.length > 0) throw new Error(`${scenario.name}: difficultySets: ${errors.join("; ")}`);
	}
	const mainSchemeChoice = mainSchemeChoiceOf(scenario, options, difficulty === "expert");
	const sets = [
		...scenario.encounterSetIds,
		...modular.modularSetIds,
		...difficultyEncounterSetIds(scenario, difficulty, options.difficultySets)
	];
	const encounterDeck = withoutBackFaces([
		...encounterCardsOf(sets, WAVE11_CARDS),
		...encounterBackedCardIds(sets),
		...modularSetupCardIds(modular.modularSetIds, WAVE11_CARDS),
		...extraModularCardIds(modular.extraModularSetIds, WAVE11_CARDS)
	]);
	const creepingCorruption = sets.includes("black_flower") ? creepingCorruptionCopies() : [];
	const heldBack = scenario.packCode === "shadowland" ? [CREEPING_CORRUPTION_ID] : creepingCorruption;
	const standaloneCorruption = creepingCorruption.length > 0 && record.id !== HEART_OF_SHADOW;
	const setAside = [...scenario.setAsideCardIds ?? [], ...creepingCorruption];
	const scenarioDecks = [...scenario.separateDecks ?? [], ...setSeparateDecks(sets)];
	return {
		seed: options.seed,
		cards: WAVE11_CARDS,
		villainCardId: plan.villainCardId,
		villainSide: plan.side.side,
		villainStartStageIndex: plan.start,
		villainLastStageIndex: plan.last,
		...villainChoice ? { villainChoice } : {},
		mainSchemeCardId: scenario.mainSchemeCardId,
		...mainSchemeChoice ? { mainSchemeChoice } : {},
		encounterDeck: creepingCorruption.length > 0 ? encounterDeck.filter((id) => id !== CREEPING_CORRUPTION_ID) : encounterDeck,
		players: seatsOf(options.players),
		...setAside.length > 0 ? { setAside } : {},
		...standaloneCorruption ? { scenarioSetupInstructions: [PUT_CREEPING_CORRUPTION] } : {},
		...heldBack.length > 0 ? { setAsideUntilCalled: { cardIds: [...new Set(heldBack)] } } : {},
		...scenarioDecks.length > 0 ? { scenarioDecks } : {},
		includeIdentitySets: scenario.usesIdentityEncounterSets ?? true,
		requireIdentitySets: true,
		requireLegalDecks: true,
		...scenario.victory ? { victory: scenario.victory } : {},
		...difficulty === "expert" ? { difficulty: "expert" } : {},
		...options.firstPlayerIndex !== void 0 ? { firstPlayerIndex: options.firstPlayerIndex } : {},
		...options.stack ? { stack: options.stack } : {},
		...options.gameMode !== void 0 ? { gameMode: options.gameMode } : {}
	};
}
// ../cards/src/playable/scenario-options.ts
/**
* Which setup choices a playable scenario offers, as plain functions a setup screen asks before it draws a control
* (docs/phase7-wave8.md section 4.1 Q1, Q9, Q10, Q12). `playableScenario` takes the answers through
* `PlayableScenarioOptions` and refuses one the scenario does not offer, so a screen that follows these never builds a
* game that throws.
*
* - **Standard and Expert set alternatives** (`difficultySetAlternativesFor`): The Hood insert, p. 2, "Alternative
*   Sets": "When a scenario requires the Standard encounter set, the Standard II encounter set may be used instead",
*   and the same for Expert II. Owner decision (Q10 = A, not printed in the insert or RRG): Standard III may replace the
*   Standard set on any scenario that uses it. The rule reads the scenario record, never its pack: every scenario whose Standard set is the plain Standard set, from
*   any box, is offered every other set of the Standard classification.
* - **The Horsemen's versions** (`horsemanSidesOffer`): the Four Horsemen only, one A/B choice per villain (Q9 = B).
* - **The easier Apocalypse start** (`offersEasierStart`): Apocalypse on standard only (Q12 = A).
* - **Threat on Gene Pool** (`genePoolThreatOffer`): any game whose sets include Infinites (Q1 = A), 0 to 3 per player.
* - **A Civil War scenario's choices** (docs/phase7-wave10.md §3.1, MC56 pp. 4-5): the two sides and their leaders
*   (`sides`), the stage 1 and stage 2 options of the leader's side (`mainSchemeStages`), every modular set with
*   whether this leader may use it (`modularSets`), and the game modes (`gameModes`). All four are null at a scenario
*   that is not a Civil War leader. `modularSetCount` is the count of modular picks any scenario takes, as a range.
* - **The villain** (`villainChoiceOffer`; docs/phase7-wave11-scenarios.md §S3.3, MC60 p. 5): the villains a Fear No
*   Evil scenario may be played against and its default, answered as `PlayableScenarioOptions.villainSetId`; at a
*   card-keyed choice (Shadowland's Dark Protégé, docs/phase7-shadowland.md §4.1) answered as `villainCardId`, with
*   "random" the default. Null at every scenario whose villain is fixed (`Scenario.villainOptions` absent).
* - **Skirmish mode** (`skirmishOffer`; RRG 1.8 p. 29, issue #611): the villain versions to choose from, an offer with no
*   choice where the rulebook prints its own skirmish rule, or null where one version cannot stand alone.
*/
/**
* Whether a scenario's Expert set may be replaced by another set of the Expert classification (Expert II): exactly when
* it requires the one Expert set. The Hood insert, p. 2: "When a scenario requires the Expert encounter set ... the
* Expert II encounter set may be used instead."
*/
var expertSetReplaceable = (scenario) => scenario.expertEncounterSetIds.length === 1 && scenario.expertEncounterSetIds[0] === "expert";
/**
* The Standard and Expert sets a game of `scenario` may use in place of the printed ones, in the order `encounterSets`
* lists them. Both lists are empty for a scenario that requires no Standard set or a set of its own.
*/
function difficultySetAlternativesFor(scenario, encounterSets = PLAYABLE_ENCOUNTER_SETS) {
	if (!scenario) return {
		standard: [],
		expert: []
	};
	const others = (classification, printed) => encounterSets.filter((set) => set.classification === classification && !printed.includes(set.id)).map((set) => set.id);
	return {
		standard: standardSetReplaceable(scenario) ? others("standard", scenario.standardEncounterSetIds) : [],
		expert: expertSetReplaceable(scenario) ? others("expert", scenario.expertEncounterSetIds) : []
	};
}
/**
* Refuses a Standard or Expert set choice the scenario does not offer: a set that is unknown or of the wrong
* classification, or a replacement at a scenario whose own set cannot be replaced. `playableScenario` calls it for every
* wave's builder, so the rule is the same at Rhino as at Unus.
*/
function checkPlayableDifficultySets(scenario, choice, encounterSets = PLAYABLE_ENCOUNTER_SETS) {
	if (!choice) return;
	const errors = difficultySetChoiceErrors(choice, encounterSets);
	if (errors.length > 0) throw new Error(`${scenario.name}: difficultySets: ${errors.join("; ")}`);
	if (choice.standard !== void 0 && !standardSetReplaceable(scenario)) throw new Error(`${scenario.name}: difficultySets: the scenario does not use the Standard set`);
	if (choice.expert !== void 0 && !expertSetReplaceable(scenario)) throw new Error(`${scenario.name}: difficultySets: the scenario does not use the Expert set`);
}
/**
* The per-villain A/B choice of the Four Horsemen (MC45 p. 11; Q9 = B), or null for every other scenario. A scenario
* offers it when each of its villains prints a side B card (`MultipleVillains.villains[].sideBCardId`).
*/
function horsemanSidesOffer(scenario, modes = {}) {
	const villains = scenario?.multipleVillains?.villains ?? [];
	if (villains.length === 0 || villains.some((entry) => entry.sideBCardId === void 0)) return null;
	const side = !modes.skirmish && (modes.expert || modes.heroic) ? "B" : "A";
	return {
		villainNames: villains.map((entry) => PLAYABLE_CARDS.find((card) => card.id === entry.villainCardId)?.name ?? entry.villainCardId),
		defaultSides: villains.map(() => side)
	};
}
/**
* The encounter sets a game of `scenario` is known to use before it is built: its own, each villain's, and the modular
* picks (the recommendation when none are stated and the scenario draws from no pool; a random pick from a pool is not
* known until the game is built, so it is not listed).
*/
function scenarioGameSetIds(scenario, modularSetIds) {
	const picks = modularSetIds ?? (scenario.modularSetPool ? [] : scenario.recommendedModularSetIds);
	return [.../* @__PURE__ */ new Set([...scenarioOwnSetIds(scenario), ...picks])];
}
/**
* Whether a game of `scenario` can be played in skirmish mode. Three shapes (issue #611 question 3):
*
* - The rulebook has its own skirmish rule: offered with no choice. Mansion Attack and Loki print the count of villains
*   to defeat (`Scenario.victoryCondition`), the Four Horsemen their sides (MC45 p. 11).
* - One villain that wins when its last stage is defeated, with more than one stage in the deck: the version picker.
* - Anything else is null. The villain leaves play by card text a removed stage would break (Kang, Apocalypse, The
*   God of Lies), several villains share the game with no printed rule (RRG 1.8 p. 29's "any one version of the villain"
*   does not say which), or the villain deck has one version already, so there is nothing to shorten.
*
* A villain chosen at setup by its set (Fear No Evil's Underling villains, MC60 p. 5; issue #995) is one villain, so the
* chosen option's stages and victory are read as the scenario's own: `villainSetId`, or the default when it is absent.
* A choice keyed by card (Shadowland's Dark Protégé villains) is drawn by the engine at setup, so it offers none.
* Every version is offered ("any one version", RRG 1.8 p. 29), even where a later stage leans on a card only an earlier
* one finds: Electro III never finds Electric Charge, so it stays set aside and his charge effects do nothing (settled by
* the rules expert on PR #1020's review).
*
* A Civil War leader's stage II or IV prints no Setup, and picking it runs none: RRG 1.8 p. 29 removes the other versions
* at step 8, and step 12c resolves Setup only on the villain in play. A Permanent attachment stays set aside (p. 32),
* effects naming it do nothing, and the stage's When Revealed still resolves.
*/
function skirmishOffer(scenario, modes = {}, villainSetId) {
	if (!scenario) return null;
	if (scenario.victoryCondition?.skirmish !== void 0 || horsemanSidesOffer(scenario, modes) !== null) return {
		versions: [],
		printed: true
	};
	if (scenario.multipleVillains) return null;
	const choice = scenario.villainOptions;
	if (choice && choice.keyedBy === "card") return null;
	const option = choice?.options.find((candidate) => candidate.villainSetId === (villainSetId ?? choice.defaultSetId));
	if (choice && !option) return null;
	const villain = option ?? scenario;
	if ((villain.victory ?? "finalVillainStage") !== "finalVillainStage") return null;
	const [first, last] = villain.villainStages[modes.expert ? "expert" : "standard"];
	if (first === last) return null;
	return {
		versions: Array.from({ length: last - first + 1 }, (_, i) => String(first + i)),
		printed: false
	};
}
/** The Infinites set's "Modular Difficulty" for a game that uses these sets, or null when Infinites is not among them. */
function genePoolThreatOffer(encounterSetIds, modes = {}) {
	if (!offersGenePoolThreat(encounterSetIds)) return null;
	return {
		max: 3,
		recommended: infinitesGenePoolThreatRecommendation(modes)
	};
}
var SIDE_NAMES = {
	registration: "Registration",
	resistance: "Resistance"
};
var isCivilWarLeader = (scenario) => scenario.side !== void 0 && WAVE10_SCENARIOS.some((candidate) => candidate.id === scenario.id);
/**
* The two sides of the Civil War box and each side's leaders (MC56 p. 4, steps 1 and 2), registration first. A leader
* whose own set is gated (`playable/unscripted.ts`: Synthezoid Smackdown's She-Hulk and Vision while they are scripted)
* is not offered; `scenarios` is every leader record to choose from, in printed order.
*/
function civilWarSidesOffer(scenarios = WAVE10_SCENARIOS.filter(scenarioIsScripted)) {
	return ["registration", "resistance"].map((side) => ({
		side,
		name: SIDE_NAMES[side],
		leaders: scenarios.filter((scenario) => scenario.side === side).map((scenario) => ({
			scenarioId: scenario.id,
			name: PLAYABLE_CARDS.find((card) => card.id === scenario.villainCardId)?.name ?? scenario.name,
			leaderCardId: scenario.villainCardId
		}))
	}));
}
/**
* Every set that is a modular set at a Civil War leader, the box's sixteen first and then each neutral set from
* another product, with whether this leader may use it. The one rule that separates them is the side rule, so a set is
* listed when nothing but its side stands against it (`modularPickProblem` with and without the scenario's side). A
* set with no cards in the pool cannot be shuffled in and is not listed.
*/
function civilWarModularSets(scenario, encounterSets = WAVE10_GAME_ENCOUNTER_SETS) {
	const { side: _side, ...sideless } = scenario;
	const candidates = encounterSets.filter((set) => modularPickProblem(sideless, set.id, encounterSets) === null);
	return [...candidates.filter((set) => set.side !== void 0), ...candidates.filter((set) => set.side === void 0)].map((set) => {
		const counts = /* @__PURE__ */ new Map();
		for (const card of PLAYABLE_CARDS) if ("encounterSetIds" in card && card.encounterSetIds.includes(set.id)) counts.set(card.type, (counts.get(card.type) ?? 0) + card.quantityInSet);
		const dominant = [...counts].reduce((best, entry) => best === null || entry[1] > best[1] ? entry : best, null);
		const problem = modularPickProblem(scenario, set.id, encounterSets);
		return {
			id: set.id,
			name: set.name,
			side: set.side ?? null,
			cardCount: [...counts.values()].reduce((sum, count) => sum + count, 0),
			dominantCardType: dominant ? dominant[0] : null,
			recommended: scenario.recommendedModularSetIds.includes(set.id),
			ok: problem === null,
			problem
		};
	}).filter((set) => set.cardCount > 0);
}
/**
* The villains `scenario` may be played against (docs/phase7-wave11-scenarios.md §S1.2, §S3.3; MC60 p. 5: "one of
* the five interchangeable villains"), or null when its villain is fixed. Each is named by its encounter set, because
* a villain card's first face may carry another name (Typhoid Mary's is Bloody Mary, 60110b).
*/
function villainChoiceOffer(scenario, encounterSets = WAVE11_GAME_ENCOUNTER_SETS) {
	const choice = scenario.villainOptions;
	if (!choice) return null;
	const byCard = choice.keyedBy === "card";
	const random = choice.selection === "random";
	const cardName = (id) => (PLAYABLE_CARDS.find((card) => card.id === id) ?? WAVE11_CARDS.find((card) => card.id === id))?.name;
	return {
		keyedBy: byCard ? "card" : "set",
		defaultId: byCard ? random ? RANDOM_VILLAIN : choice.defaultCardId ?? choice.options[0]?.villainCardId ?? "" : choice.defaultSetId,
		defaultSetId: choice.defaultSetId,
		random,
		chosenVillain: choice.chosenVillain ?? "inPlay",
		options: choice.options.map((option) => ({
			id: byCard ? option.villainCardId : option.villainSetId,
			villainSetId: option.villainSetId,
			name: byCard ? cardName(option.villainCardId) ?? option.villainCardId : encounterSets.find((set) => set.id === option.villainSetId)?.name ?? cardName(option.villainCardId) ?? option.villainSetId,
			villainCardId: option.villainCardId
		}))
	};
}
/** The main schemes each player chooses among (`Scenario.mainSchemeChoice`), or null when none are chosen on `expert`. */
function mainSchemePicksOffer(scenario, expert) {
	const choice = scenario.mainSchemeChoice;
	if (!choice || expert) return null;
	return { options: choice.cardIds.map((id) => {
		const card = PLAYABLE_CARDS.find((candidate) => candidate.id === id) ?? WAVE11_CARDS.find((c) => c.id === id);
		return {
			cardId: id,
			name: (card?.type === "main_scheme" ? card.stages[0] : void 0)?.name ?? card?.name ?? id
		};
	}) };
}
/** Cooperative and competitive (MC56 pp. 4, 14); the engine does not play a competitive game yet and says so. */
function civilWarGameModes() {
	return [{
		mode: "cooperative",
		available: true,
		note: null
	}, {
		mode: "competitive",
		available: false,
		note: COMPETITIVE_MODE_UNAVAILABLE_MESSAGE
	}];
}
/**
* What a pack's scenario offers (`playableScenarioWithCustom` builds it): the difficulty choices a base scenario has,
* under the same rules (#786): the Standard and Expert set alternatives and skirmish mode (heroic is offered at every
* scenario). The pack builder refuses every other choice, so nothing else is offered.
*/
function packScenarioOffer(scenario, choices = {}) {
	return {
		difficultySets: difficultySetAlternativesFor(scenario),
		horsemanSides: null,
		skirmish: skirmishOffer(scenario, resolveModes(choices.difficulty, choices.modes)),
		easierStart: false,
		genePoolThreat: null,
		modularSetCount: {
			min: 0,
			max: 0,
			problem: null
		},
		sides: null,
		mainSchemeStages: null,
		modularSets: null,
		gameModes: null,
		villains: null,
		mainSchemePicks: null
	};
}
/**
* Every optional setup choice a game of `scenarioId` offers under the choices made so far. Ask again when the
* difficulty or the modular picks change: the easier start is standard only, the Horsemen's defaults follow the mode,
* and the Gene Pool control follows the Infinites set. Throws for a scenario the playable pool does not have.
*/
function playableScenarioOffer(scenarioId, choices = {}) {
	const scenario = PLAYABLE_SCENARIO_RECORDS.find((candidate) => candidate.id === scenarioId) ?? WAVE10_SCENARIOS.find((candidate) => candidate.id === scenarioId) ?? WAVE11_SCENARIOS.find((candidate) => candidate.id === scenarioId);
	if (!scenario) throw new Error(`no playable scenario ${scenarioId}`);
	const modes = resolveModes(choices.difficulty, choices.modes);
	const civilWar = isCivilWarLeader(scenario);
	const stages = civilWar ? mainSchemeStagesOffer(scenario, wave10MainSchemeCard(scenario)) : null;
	return {
		difficultySets: difficultySetAlternativesFor(scenario),
		horsemanSides: horsemanSidesOffer(scenario, modes),
		skirmish: skirmishOffer(scenario, modes, choices.villainSetId),
		easierStart: offersEasierStart(scenarioId, modes.expert ? "expert" : "standard"),
		genePoolThreat: genePoolThreatOffer([...scenarioGameSetIds(scenario, choices.modularSetIds), ...choices.houseModularSetIds ?? []], modes),
		modularSetCount: {
			...modularPickCountRange(scenario),
			problem: choices.modularSetIds ? modularPickCountProblem(scenario, choices.modularSetIds.length) : null
		},
		sides: civilWar ? civilWarSidesOffer() : null,
		mainSchemeStages: stages && {
			...stages,
			problem: mainSchemeStagesProblem(scenario, wave10MainSchemeCard(scenario), choices.mainSchemeStageIds, { encounterSets: WAVE10_GAME_ENCOUNTER_SETS })
		},
		modularSets: civilWar ? civilWarModularSets(scenario) : null,
		gameModes: civilWar ? civilWarGameModes() : null,
		villains: villainChoiceOffer(scenario),
		mainSchemePicks: mainSchemePicksOffer(scenario, modes.expert === true)
	};
}
export { wave11Scenario as _, difficultySetAlternativesFor as a, horsemanSidesOffer as c, playableScenarioOffer as d, scenarioGameSetIds as f, scenarioWithVillain as g, RANDOM_VILLAIN as h, civilWarSidesOffer as i, mainSchemePicksOffer as l, villainChoiceOffer as m, civilWarGameModes as n, expertSetReplaceable as o, skirmishOffer as p, civilWarModularSets as r, genePoolThreatOffer as s, checkPlayableDifficultySets as t, packScenarioOffer as u };
