import { Cc as autoIncludedSetsOf, G as WAVE9_ENCOUNTER_SETS, H as WAVE8_SCENARIOS, K as WAVE9_SCENARIOS, Ks as CORE_STARTER_DECKS, Nc as perPlayerOnly, Rc as cardId, U as WAVE8_STARTER_DECKS, Vc as encounterSetId, o as WAVE10_SCENARIOS, q as WAVE9_STARTER_DECKS, r as PLAYABLE_CARDS, s as WAVE10_STARTER_DECKS } from "./src-CjKF1qqL.js";
import { Js as SINGLE_GROUP, a as mainSchemeStageIndexesProblem, dc as difficultyEncounterSetIds, fc as difficultyOf, pc as difficultySetChoiceErrors } from "./setup-DwgtlrGq.js";
import "./src-Bd5ah3Vu.js";
import { Ap as self, Kn as on, Mf as named, Ms as placeThreat, Si as whenRevealed, Y as boost, Zp as threatOn, a as modularSetupCardIds, d as checkModularPickCount, dm as valueAtLeast, dn as gainsKeyword, f as chooseModularSets, ht as constant, l as PLAYABLE_ENCOUNTER_SETS, m as extraModularCardIds, o as resolveModes, r as encounterCardsOf, s as setSeparateDecks, sn as forcedResponse, t as checkScenarioSetupOptions, tp as perHero, vn as gets, vp as query, w as defineAbilities, y as scenarioSideClause, yd as each } from "./setup-B2CYFpGG.js";
// ../cards/src/wave8/aoa/infinites.ts
var GENE_POOL = named("Gene Pool");
var THIS_MINION = query("minion", { self: true });
/**
* Modular encounter set `infinites` (Age of Apocalypse, docs/phase7-wave8.md §2.2, §3.3, §3.4, §8.4). Every card is
* existing vocabulary.
*
* Infinite Soldier's three tiers are cumulative constants read live (RRG "Ability", p. 4), so each turns off when
* threat leaves Gene Pool. Its self-granted quickstrike and surge are read at its own reveal (§3.3). Gene Pool is
* Permanent and Setup (data): it starts in play with 4 threat and is never defeated.
*
* Cards (3):
* - 45069 Infinite Soldier (minion)
* - 45070 Culling the Weak (treachery)
* - 45071 Gene Pool (side_scheme)
*/
var INFINITES = defineAbilities({
	"45069.infinite-soldier-constant": constant(gainsKeyword({ name: "quickstrike" }, THIS_MINION, { while: valueAtLeast(threatOn(GENE_POOL), 3) })),
	"45069.infinite-soldier-constant-2": constant(gainsKeyword({ name: "surge" }, THIS_MINION, { while: valueAtLeast(threatOn(GENE_POOL), 6) })),
	"45069.infinite-soldier-constant-3": constant(gets("hp", 3, THIS_MINION, { while: valueAtLeast(threatOn(GENE_POOL), 9) })),
	"45070.when-revealed": whenRevealed(placeThreat(4, GENE_POOL)),
	"45070.boost": boost(placeThreat(2, GENE_POOL)),
	"45071.gene-pool-forced-response": forcedResponse(on.defeated(query("ally"), { consequential: false }), placeThreat(3, self))
});
/** The encounter set whose presence in a game offers `infinitesGenePoolThreat`, whatever the scenario. */
var INFINITES_SET_ID = "infinites";
/** The id the `setupOptionApplied` log entry carries. */
var INFINITES_GENE_POOL_THREAT_OPTION = "infinites.gene-pool-threat";
var INFINITES_GENE_POOL_THREAT_CITATION = "MC45 p. 8";
/** The most threat per player the option takes (the rulebook's highest recommendation). */
var INFINITES_GENE_POOL_THREAT_MAX = 3;
/**
* MC45 p. 8, "Modular Difficulty" (docs/phase7-wave8.md §2.2 step 4, §3.5, §4.1 Q1 = A: a setup control, off unless the
* players turn it on):
*
*   "If players wish to modify the difficulty of a scenario while using the Infinites modular set, they may place
*    threat on Gene Pool during setup … The amount of threat placed is up to the players as a group"
*    » Skirmish Mode: Place 0 threat.
*    » Standard Mode: Place 1[per_hero] threat.
*    » Expert Mode: Place 2[per_hero] threat.
*    » Heroic Mode: Place 3[per_hero] threat.
*
* `perPlayer` is the amount the players stated, 1 to 3 per player, placed on Gene Pool after it has entered play at
* step 11 and before step 12 (`GameSetupConfig.setupOptions`). It is never read from the mode: the recommendations
* above are `infinitesGenePoolThreatRecommendation`, which is only where a setup control starts.
*/
function infinitesGenePoolThreat(perPlayer) {
	if (!Number.isInteger(perPlayer) || perPlayer < 1 || perPlayer > 3) throw new Error(`Gene Pool setup threat is 1 to 3 per player, not ${perPlayer}`);
	return {
		option: INFINITES_GENE_POOL_THREAT_OPTION,
		amount: perPlayer,
		text: `Modular Difficulty: Place ${perPlayer}[per_hero] threat on Gene Pool.`,
		citation: INFINITES_GENE_POOL_THREAT_CITATION,
		effects: [placeThreat(perHero(perPlayer), each(query("sideScheme", { name: "Gene Pool" })))]
	};
}
/** The rulebook's recommended amount per player for the modes being played: where the setup control starts. */
var infinitesGenePoolThreatRecommendation = (modes) => modes.skirmish ? 0 : modes.heroic ? 3 : modes.expert ? 2 : 1;
// ../cards/src/wave8/cards.ts
/**
* The wave 8 (cycle 8, Age of Apocalypse) card pool: every earlier playable card plus the five wave 8 packs (`aoa`,
* `iceman`, `jubilee`, `ncrawler`, `magneto`). `@mc/content`'s `PLAYABLE_CARDS` lists them, so this is the playable
* pool itself (like `../wave7/cards.ts`): a modular set of any earlier box is a card the wave 8 scenario builder can
* deal, and a wave 8 scenario seats a deck of any wave.
*/
/** Every card the wave 8 scenarios and decks can name, each exactly once. */
var WAVE8_CARDS = PLAYABLE_CARDS;
// ../cards/src/wave8/setup.ts
/**
* The stage a scenario's villain starts on with `Wave8ScenarioOptions.easierStart`, by scenario id. A setup choice the
* rules insert offers, not scenario data (docs/phase7-wave8.md section 1.12).
*/
var EASIER_START_STAGE = { apocalypse: 1 };
/** Whether a game of `scenarioId` in `difficulty` offers `Wave8ScenarioOptions.easierStart` (Q12 = A: standard only). */
var offersEasierStart = (scenarioId, difficulty = "standard") => difficulty === "standard" && EASIER_START_STAGE[scenarioId] !== void 0;
/** Whether a game built from these encounter sets offers `Wave8ScenarioOptions.genePoolThreatPerPlayer`. */
var offersGenePoolThreat = (encounterSetIds) => encounterSetIds.includes(INFINITES_SET_ID);
var cardsById$2 = new Map(WAVE8_CARDS.map((card) => [card.id, card]));
/**
* Whether a scenario's Standard set may be replaced by another set of the Standard classification (Standard II,
* Standard III): exactly when the scenario requires the one Standard set (docs/phase7-wave8.md section 3.6, section 4.1
* Q10 = A: "Standard III may replace the Standard set on any scenario that uses it"; RRG 1.8 "Standard Set", p. 40). The
* rule reads the scenario record and nothing else, so it holds for a scenario of any pack. A scenario that requires no
* Standard set, or another one, has nothing to replace.
*/
var standardSetReplaceable = (scenario) => scenario.standardEncounterSetIds.length === 1 && scenario.standardEncounterSetIds[0] === "standard";
/**
* Refuses a Standard or Expert set choice that names no known set of the matching classification, and a Standard
* choice at a scenario whose Standard set cannot be replaced. Standard III has no Expert partner: choosing it leaves the
* Expert set as it was (the scenario's own, or an Expert alternative chosen on its own).
*/
function checkDifficultySets(scenario, choice) {
	if (!choice) return;
	const errors = difficultySetChoiceErrors(choice, PLAYABLE_ENCOUNTER_SETS);
	if (errors.length > 0) throw new Error(`${scenario.name}: difficultySets: ${errors.join("; ")}`);
	if (choice.standard !== void 0 && !standardSetReplaceable(scenario)) throw new Error(`${scenario.name}: difficultySets: the scenario does not use the Standard set`);
}
/** A double-sided encounter card whose two faces are both emitted as cards of one set is one card in the deck: its front face. */
function withoutBackFaces$1(deck) {
	const inDeck = new Set(deck);
	return deck.filter((id) => {
		const other = cardsById$2.get(id)?.otherFaceId;
		return other === void 0 || !inDeck.has(other) || String(id) < String(other);
	});
}
/** Sets that hold only villain and main scheme cards deal nothing and are skipped (`encounterCardsOf` refuses an empty set). */
function dealtSets(sets) {
	const setupTypes = ["villain", "main_scheme"];
	return sets.filter((setId) => WAVE8_CARDS.some((card) => "encounterSetIds" in card && card.encounterSetIds.includes(setId) && !setupTypes.includes(card.type)));
}
/**
* Dark Beast's three Setting sets (Blue Moon, Genosha, Savage Land): Bogus Journey 1A's Setup (45121a, MC45 p. 16) "Set
* the Blue Moon, Genosha, and Savage Land sets aside (including each environment card in those sets)", and Dark
* Beast's When Revealed brings in a random set-aside environment. Each is a `setAsideModularSets` entry, and
* `setAsideUntilCalled` keeps their environments' setup keyword from putting them into play at step 11 (RRG 1.8
* Appendix II step 11, p. 51). They are the scenario's own sets, so they never count as modular picks.
*/
var SETTING_SETS = { "dark-beast": [
	"blue_moon",
	"genosha",
	"savage_land"
] };
/** The Horsemen's side B card for a Horseman's side A card, and whether the scenario takes the per-villain choice. */
var horsemanCardId = (entry, side) => side === "B" ? requireSideB(entry) : entry.villainCardId;
var requireSideB = (entry) => {
	if (entry.sideBCardId === void 0) throw new Error(`${entry.villainCardId} has no side B card to build`);
	return entry.sideBCardId;
};
/** The index of `stageNumber` among the stages of `villain`'s side `sideLetter`. */
function stageIndexOf(villain, sideLetter, stageNumber) {
	const side = villain.sides.find((s) => s.side === sideLetter);
	if (!side) throw new Error(`${villain.name} has no side ${sideLetter}`);
	const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
	if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
	return index;
}
var villainCard = (id) => {
	const card = cardsById$2.get(id);
	if (!card || card.type !== "villain") throw new Error(`${id} is not a villain`);
	return card;
};
/**
* A `WAVE8_SCENARIOS` record's `GameSetupConfig`, modeled on `wave7/setup.ts`'s `buildScenario`.
*
* - **Unus**: `unus` + `infinites` + Standard (+ Expert) + one modular set. Gene Pool (permanent, setup) is dealt with
*   the Infinites set and enters play at step 11 with its printed 4 threat. The expert-mode facedown card per player
*   is 45062a's own Setup.
* - **Four Horsemen**: four villains (`villains`, one `sharedEncounterDeck`) that start set aside; 45085a's Setup puts
*   them into play in a random row with the active counter on the leftmost, and each player reveals a random side
*   scheme of the set. Each Horseman's version is picked per villain (`options.horsemanSides`, default from the
*   difficulty).
* - **Apocalypse**: the five Prelates (45179b to 45183b) and The Tyrant's Throne (45105a) are set aside
*   (`Scenario.setAsideCardIds`); Heart of the Empire (45104a) is in the deck. He starts on stage II (III in expert),
*   or on stage I with `options.easierStart`; every later stage is reached by the main scheme, up to IV.
* - **Dark Beast**: the Setting sets are set aside whole (`SETTING_SETS`).
* - **En Sabah Nur**: one villain card with sides A, B and C over three stages, started on side A.
*/
function buildScenario$1(scenario, options) {
	if (options.horsemanSides && !scenario.multipleVillains) throw new Error(`${scenario.name}: horsemanSides belongs to the Four Horsemen scenario`);
	const modes = resolveModes(options.difficulty, options.modes);
	const difficulty = modes.expert ? "expert" : "standard";
	if (options.easierStart && !offersEasierStart(scenario.id, difficulty)) throw new Error(EASIER_START_STAGE[scenario.id] === void 0 ? `${scenario.name}: easierStart belongs to the Apocalypse scenario` : `${scenario.name}: easierStart is a standard mode option`);
	if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1-4 players");
	const modular = chooseModularSets(scenario, PLAYABLE_ENCOUNTER_SETS, {
		...options,
		playerCount: options.players.length
	});
	const settingSets = SETTING_SETS[scenario.id] ?? [];
	const ownSets = scenario.encounterSetIds.filter((id) => !settingSets.includes(id));
	checkDifficultySets(scenario, options.difficultySets);
	const sets = [
		...ownSets,
		...modular.modularSetIds,
		...difficultyEncounterSetIds(scenario, difficulty, options.difficultySets)
	];
	if (options.genePoolThreatPerPlayer !== void 0 && !offersGenePoolThreat(sets)) throw new Error(`${scenario.name}: genePoolThreatPerPlayer belongs to a game that uses the Infinites set`);
	const setupOptions = options.genePoolThreatPerPlayer !== void 0 && options.genePoolThreatPerPlayer !== 0 ? [infinitesGenePoolThreat(options.genePoolThreatPerPlayer)] : [];
	const settingAside = settingSets.map((setId) => ({
		encounterSetId: setId,
		cardIds: withoutBackFaces$1(encounterCardsOf([setId], WAVE8_CARDS))
	}));
	const inSettingSets = new Set(settingAside.flatMap((entry) => entry.cardIds));
	const setAside = (scenario.setAsideCardIds ?? []).filter((id) => !inSettingSets.has(id)).flatMap((id) => {
		const card = cardsById$2.get(id);
		if (!card) throw new Error(`${scenario.name}: unknown set-aside card ${id}`);
		return Array.from({ length: "quantityInSet" in card ? card.quantityInSet : 1 }, () => id);
	});
	const setAsideIds = new Set(setAside);
	const encounterDeck = [
		...withoutBackFaces$1(encounterCardsOf(dealtSets(sets), WAVE8_CARDS)).filter((id) => !setAsideIds.has(id)),
		...modularSetupCardIds(modular.modularSetIds, WAVE8_CARDS),
		...extraModularCardIds(modular.extraModularSetIds, WAVE8_CARDS)
	];
	const seats = seatsOf$2(options.players);
	const common = {
		seed: options.seed,
		cards: WAVE8_CARDS,
		mainSchemeCardId: scenario.mainSchemeCardId,
		encounterDeck,
		players: seats,
		autoIncludedSets: autoIncludedSetsOf(PLAYABLE_ENCOUNTER_SETS, WAVE8_CARDS),
		...setAside.length > 0 ? { setAside } : {},
		...settingAside.length > 0 ? {
			setAsideModularSets: settingAside,
			setAsideUntilCalled: { encounterSetIds: settingSets }
		} : {},
		...scenario.separateDecks || setSeparateDecks(sets).length > 0 ? { scenarioDecks: [...scenario.separateDecks ?? [], ...setSeparateDecks(sets)] } : {},
		...scenario.victory ? { victory: scenario.victory } : {},
		...setupOptions.length > 0 ? { setupOptions } : {},
		includeIdentitySets: true,
		requireIdentitySets: true,
		requireLegalDecks: true,
		...difficulty === "expert" ? { difficulty: "expert" } : {},
		...options.firstPlayerIndex !== void 0 ? { firstPlayerIndex: options.firstPlayerIndex } : {}
	};
	const multi = scenario.multipleVillains;
	if (multi) {
		if (multi.encounterDecks !== "shared") throw new Error(`${scenario.name}: only a shared encounter deck is built here`);
		const defaultSide = !modes.skirmish && (modes.expert || modes.heroic) ? "B" : "A";
		const sides = options.horsemanSides ?? multi.villains.map(() => defaultSide);
		if (sides.length !== multi.villains.length) throw new Error(`${scenario.name}: expected ${multi.villains.length} Horseman sides, got ${sides.length}`);
		const villains = multi.villains.map((entry, index) => {
			const villainCardId = horsemanCardId(entry, sides[index]);
			villainCard(villainCardId);
			return {
				villainCardId,
				side: "A",
				startStageIndex: 0,
				lastStageIndex: 0,
				encounterDeck: []
			};
		});
		if (multi.atSetup !== "setAside") throw new Error(`${scenario.name}: only villains that start set aside are built here`);
		return {
			...common,
			villainCardId: villains[0].villainCardId,
			villains,
			sharedEncounterDeck: true,
			villainsStartSetAside: true
		};
	}
	const villain = villainCard(scenario.villainCardId);
	const startSide = villain.startingSide ?? "A";
	const [modeFirstStage, lastStage] = scenario.villainStages[difficulty];
	const firstStage = options.easierStart ? EASIER_START_STAGE[scenario.id] ?? modeFirstStage : modeFirstStage;
	return {
		...common,
		villainCardId: scenario.villainCardId,
		villainSide: startSide,
		villainStartStageIndex: stageIndexOf(villain, startSide, firstStage),
		villainLastStageIndex: stageIndexOf(villain, startSide, lastStage)
	};
}
/** A wave 8 hero pack or Core starter deck as a player seat (quantities expanded). */
function wave8StarterDeckSetup(starterDeckId) {
	const starter = [...WAVE8_STARTER_DECKS, ...CORE_STARTER_DECKS].find((d) => d.id === starterDeckId);
	if (!starter) throw new Error(`no wave 8 or Core starter deck ${starterDeckId}`);
	return {
		identityCardId: starter.identityCardId,
		aspects: starter.aspects,
		deck: starter.cards.flatMap(({ cardId, quantity }) => Array.from({ length: quantity }, () => cardId))
	};
}
var seatsOf$2 = (players) => players.map((seat) => {
	if ("starterDeckId" in seat) return wave8StarterDeckSetup(seat.starterDeckId);
	return {
		identityCardId: seat.identityCardId,
		deck: seat.deck,
		...seat.aspects ? { aspects: seat.aspects } : {}
	};
});
/**
* An Age of Apocalypse scenario's `GameSetupConfig` from its emitted `Scenario` record (`unus`, `four-horsemen`,
* `apocalypse`, `dark-beast`, `en-sabah-nur`). Throws for any other id: Core's scenarios are built by `wave6Scenario`.
*/
function wave8Scenario(scenarioId, options) {
	checkScenarioSetupOptions(scenarioId, options.setupOptions);
	const record = WAVE8_SCENARIOS.find((s) => s.id === scenarioId);
	if (!record) throw new Error(`no wave 8 scenario ${scenarioId}`);
	return buildScenario$1(record, options);
}
// ../cards/src/wave9/cards.ts
/**
* The wave 9 (cycle 9) card pool: every earlier playable card plus the six wave 9 packs (`aos`, `bp`, `silk`, `falcon`,
* `winter`, `tt`). `@mc/content`'s `PLAYABLE_CARDS` lists them, so this is the playable pool itself (like
* `../wave8/cards.ts`).
*/
/** Every card the wave 9 scenarios and decks can name, each exactly once. */
var WAVE9_CARDS = PLAYABLE_CARDS;
// ../cards/src/wave9/setup.ts
/**
* Every encounter set a game can name. `modular-pool.ts`'s playable list stops at wave 8 (wave 9 is not playable yet),
* so the wave 9 sets are added here, each once.
*/
var ENCOUNTER_SETS = [...new Map([...PLAYABLE_ENCOUNTER_SETS, ...WAVE9_ENCOUNTER_SETS].map((set) => [set.id, set])).values()];
var cardsById$1 = new Map(WAVE9_CARDS.map((card) => [card.id, card]));
/**
* Cards a scenario's own Setup sets aside that its record does not list in `Scenario.setAsideCardIds` (the data agent
* has not added them yet): `quantityInSet` copies of each stay out of the encounter deck until a card asks for them.
* docs/phase7-wave9.md section 1.10 (`setAsideCardIds`). Rescued Captive 50091 has no encounter set, so only its place
* in `setAside` matters; the four Adaptoid upgrade environments (50109 to 50112) carry the `m.o.d.o.k.` set and are
* taken out of its deck. The Holding Cell a-sides (50105a to 50108a) stay in it: the record's `separateDecks` entry
* names them and the engine builds the Holding Cell deck from them at Setup. The Thunderbolt minions chosen at setup (section 2.5) are not
* set aside here; that waits on the Thunderbolts script.
*/
var SETASIDE_BY_SCENARIO = {
	batroc: [cardId("50091")],
	modok: [
		"50109",
		"50110",
		"50111",
		"50112"
	].map(cardId)
};
/** A double-sided encounter card whose two faces are both in one deck is one card: its front face. */
function withoutBackFaces(deck) {
	const inDeck = new Set(deck);
	return deck.filter((id) => {
		const other = cardsById$1.get(id)?.otherFaceId;
		return other === void 0 || !inDeck.has(other) || String(id) < String(other);
	});
}
var keywordNamesOf = (card) => card && "keywords" in card ? card.keywords.map((k) => k.name) : [];
/** Permanent, no setup keyword: the scenario's Setup text (not step 11) puts it into play. Card data decides. */
function isPermanentWithoutSetup(id) {
	const names = keywordNamesOf(cardsById$1.get(id));
	return names.includes("permanent") && !names.includes("setup");
}
/** `Scenario.victoryCondition`'s mode key. */
function victoryConditionModeOf(modes) {
	if (modes.skirmish) return "skirmish";
	if (modes.heroic) return "heroic";
	return difficultyOf(modes);
}
/**
* The pod record of a scenario with neutral cards, in Single Group Mode (MC55 p. 10: "the only group in your pod is your
* own group"; docs/phase7-wave9.md sections 3.59 and 3.64): one group, this engine its own coordinator. The two neutral
* cards are made by `createGame` in a closed `neutral` area, which is Worlds Collide (A)'s Setup ("create a separate
* game area for each player group"); their hit points and target are read from the card data and scaled once with the
* game's counts. Loki, God of Lies' flip line is his own text: "10 [per player] or fewer remaining hit points" (55027a).
*/
function singleGroupPod(scenario, players) {
	const neutral = scenario.neutralCards;
	if (!neutral) throw new Error(`${scenario.name} has no neutral cards`);
	return {
		groupId: SINGLE_GROUP,
		coordinator: "local",
		groupsInPod: 1,
		groupsInGame: 1,
		playersInGame: players,
		neutral: {
			area: "neutral",
			villainCardId: neutral.villainCardId,
			mainSchemeCardId: neutral.mainSchemeCardId,
			villainFlipAtRemaining: perPlayerOnly(10)
		}
	};
}
/**
* A `WAVE9_SCENARIOS` record's `GameSetupConfig`, modeled on `wave6/setup.ts`'s `buildSingleVillain`.
*
* - **Villain face by mode**: `Scenario.expertVillains` replaces the villain in expert mode (Baron Zemo 50165a standard,
*   50166a expert); every other scenario's villain card holds both modes as stages (`villainStages`).
* - **Set aside**: `Scenario.setAsideCardIds` plus `SETASIDE_BY_SCENARIO` go to `GameSetupConfig.setAside`; God of Lies'
*   other three Avatars of Loki (`setAsideVillainCardIds`) are passed through; `startingVillain: "bySetup"` sets
*   `villainsStartSetAside` (no villain in play until Mischief and Mayhem 1A's Setup). `neutralCards` (Loki, God of
*   Lies and Worlds Collide) are checked to be in the pool and go into `GameSetupConfig.pod` (`singleGroupPod`), not into
*   the encounter deck, the set-aside list or the villain list (docs/phase7-wave9.md sections 3.59 and 3.64).
* - **Permanent cards by keyword**: a permanent card without the setup keyword (Hypnotic Gaze x5, Intense Focus, the
*   four Synergy environments, the Executive Board attachments' b faces) is set aside, not dealt; Gene Pool-style
*   permanent + setup cards stay dealt for step 11. A double-sided card is dealt once, front face (`otherFaceId`), for
*   every route including the extra modular set.
*   A linked ally (Trickster Magic's four) is not set aside here: the engine does it at setup when its named minion is in the game.
* - **Thunderbolts**: `chooseModularSets` takes the restricted pool and the set-aside count (base 1 + 1 per player).
* - **Baron Zemo**: Executive Board Evidence (50185 to 50193) is never in the encounter deck (docs/phase7-wave9.md
*   section 1.10): it is left out here, and the hidden piles wait on the engine row 3.29 and data item 1. The scenario
*   is not playable until then.
*/
function buildScenario(scenario, options) {
	const modes = resolveModes(options.difficulty, options.modes);
	const difficulty = modes.expert ? "expert" : "standard";
	const expertVillain = difficulty === "expert" ? scenario.expertVillains : void 0;
	const villainCardId = expertVillain ? expertVillain.villainCardId : scenario.villainCardId;
	const villain = cardsById$1.get(villainCardId);
	if (!villain || villain.type !== "villain") throw new Error(`${villainCardId} is not a villain`);
	const side = villain.sides[0];
	if (!side) throw new Error(`${villain.name} has no sides`);
	const stageIndex = (stageNumber) => {
		const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
		if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
		return index;
	};
	const [firstStage, lastStage] = scenario.villainStages[difficulty];
	if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1-4 players");
	const modular = chooseModularSets(scenario, ENCOUNTER_SETS, {
		...options,
		playerCount: options.players.length
	});
	const sets = [
		...scenario.encounterSetIds,
		...modular.modularSetIds,
		...difficultyEncounterSetIds(scenario, difficulty, options.difficultySets)
	];
	for (const id of scenario.neutralCards ? [scenario.neutralCards.villainCardId, scenario.neutralCards.mainSchemeCardId] : []) if (!cardsById$1.has(id)) throw new Error(`${scenario.name}: unknown neutral card ${id}`);
	const isEvidence = (id) => cardsById$1.get(id)?.type === "evidence";
	const namedAside = [...scenario.setAsideCardIds ?? [], ...SETASIDE_BY_SCENARIO[scenario.id] ?? []].flatMap((id) => {
		const card = cardsById$1.get(id);
		if (!card) throw new Error(`${scenario.name}: unknown set-aside card ${id}`);
		return Array.from({ length: "quantityInSet" in card ? card.quantityInSet : 1 }, () => id);
	});
	const namedAsideKinds = new Set(namedAside);
	const dealt = withoutBackFaces([
		...encounterCardsOf(sets, WAVE9_CARDS).filter((id) => !isEvidence(id) && !namedAsideKinds.has(id)),
		...modularSetupCardIds(modular.modularSetIds, WAVE9_CARDS),
		...extraModularCardIds(modular.extraModularSetIds, WAVE9_CARDS)
	]);
	const encounterDeck = dealt.filter((id) => !isPermanentWithoutSetup(id));
	const permanentAside = dealt.filter(isPermanentWithoutSetup);
	const setAside = [...namedAside, ...permanentAside];
	const setAsideVillainCardIds = (expertVillain ?? scenario).setAsideVillainCardIds ?? [];
	return {
		seed: options.seed,
		cards: WAVE9_CARDS,
		villainCardId,
		villainSide: side.side,
		villainStartStageIndex: expertVillain ? 0 : stageIndex(firstStage),
		villainLastStageIndex: expertVillain ? side.stages.length - 1 : stageIndex(lastStage),
		mainSchemeCardId: scenario.mainSchemeCardId,
		encounterDeck,
		players: seatsOf$1(options.players),
		...setAside.length > 0 ? { setAside } : {},
		...modular.setAsideModularSetIds.length > 0 ? {
			setAsideModularSets: modular.setAsideModularSetIds.map((encounterSetId) => ({
				encounterSetId,
				cardIds: withoutBackFaces(encounterCardsOf([encounterSetId], WAVE9_CARDS))
			})),
			setAsideUntilCalled: { encounterSetIds: modular.setAsideModularSetIds }
		} : {},
		...scenario.separateDecks || setSeparateDecks(sets).length > 0 ? { scenarioDecks: [...scenario.separateDecks ?? [], ...setSeparateDecks(sets)] } : {},
		...setAsideVillainCardIds.length > 0 ? { setAsideVillainCardIds } : {},
		...scenario.neutralCards ? { pod: singleGroupPod(scenario, options.players.length) } : {},
		...scenario.startingVillain === "bySetup" ? { villainsStartSetAside: true } : {},
		...scenario.victoryCondition ? { victoryCondition: scenario.victoryCondition[victoryConditionModeOf(modes)] } : {},
		...scenario.victory ? { victory: scenario.victory } : {},
		includeIdentitySets: true,
		requireIdentitySets: true,
		requireLegalDecks: true,
		...difficulty === "expert" ? { difficulty: "expert" } : {},
		...options.firstPlayerIndex !== void 0 ? { firstPlayerIndex: options.firstPlayerIndex } : {}
	};
}
/**
* A wave 9 hero pack, Agents of S.H.I.E.L.D. or Core starter deck as a player seat (quantities expanded). Nick Fury's
* Assault / Stealth 50035a is Permanent: it is listed in the deck and the engine sets it aside before setup and puts it
* into play, so it is outside the 40 cards (as Iceman's Frostbite is).
*/
function wave9StarterDeckSetup(starterDeckId) {
	const starter = [...WAVE9_STARTER_DECKS, ...CORE_STARTER_DECKS].find((d) => d.id === starterDeckId);
	if (!starter) throw new Error(`no wave 9 or Core starter deck ${starterDeckId}`);
	return {
		identityCardId: starter.identityCardId,
		aspects: starter.aspects,
		deck: starter.cards.flatMap(({ cardId: id, quantity }) => Array.from({ length: quantity }, () => id))
	};
}
var seatsOf$1 = (players) => players.map((seat) => {
	if ("starterDeckId" in seat) return wave9StarterDeckSetup(seat.starterDeckId);
	return {
		identityCardId: seat.identityCardId,
		deck: seat.deck,
		...seat.aspects ? { aspects: seat.aspects } : {}
	};
});
/**
* A wave 9 scenario's `GameSetupConfig` from its emitted `Scenario` record (`black-widow`, `batroc`, `modok`,
* `thunderbolts`, `baron-zemo`, `enchantress`, `god-of-lies`). Throws for any other id.
*/
function wave9Scenario(scenarioId, options) {
	checkScenarioSetupOptions(scenarioId, options.setupOptions);
	const record = WAVE9_SCENARIOS.find((s) => s.id === scenarioId);
	if (!record) throw new Error(`no wave 9 scenario ${scenarioId}`);
	return buildScenario(record, options);
}
// ../cards/src/wave10/cards.ts
/**
* The wave 10 (cycle 10) card pool: every earlier playable card plus the Civil War box (`cw`). `@mc/content`'s
* `PLAYABLE_CARDS` lists them, so this is the playable pool itself (like `../wave9/cards.ts`). `wonder_man` and
* `hercules` join when their data is emitted and scripted.
*/
/** Every card the wave 10 scenarios and decks can name, each exactly once. */
var WAVE10_CARDS = PLAYABLE_CARDS;
// ../cards/src/main-scheme-stages.ts
/**
* A main scheme deck made of chosen stages (docs/phase7-wave10.md §3.1; MC56 pp. 4-5, step 4: "Select one stage 1 main
* scheme and one stage 2 main scheme from the chosen side. Place the stage 1 main scheme on top of the stage 2 main
* scheme."). A side's stages are printed across main scheme cards of several boxes (Civil War's eight, Synthezoid
* Smackdown's two), each stage keyed by the id of its printed B face (`MainSchemeStage.printedCardId`);
* `sideMainSchemeCard` gathers them into the one card a game indexes, and `Scenario.mainSchemeStages` says a setup
* chooses among them and which pair the rulebook recommends. This module turns the players' picks into
* `GameSetupConfig.mainSchemeStageIndexes` and lists the options a setup screen shows.
*
* What a legal deck is belongs to the engine (`mainSchemeStageIndexesProblem`: one stage of each number, ascending,
* none twice); this module adds only what the engine cannot know from indexes, that a pick names a stage of this card
* at all, and says so in terms of the side when the stage is the other side's.
*/
/** The side of a main scheme card: the side of its first sided encounter set, or undefined for an unsided card. */
function mainSchemeSideOf(card, encounterSets) {
	return encounterSets.find((set) => card.encounterSetIds.includes(set.id) && set.side !== void 0)?.side;
}
/**
* The main scheme card a sided scenario's main scheme deck is chosen from: under the `"side"` pool, the scenario's own
* card (`Scenario.mainSchemeCardId`: its id, name, A side and set) holding every stage of the side, card by card in
* `cards` order (Civil War's eight, then Synthezoid Smackdown's two), each stage still keyed by its `printedCardId`
* and carrying its own text and abilities, so a stage plays the same whichever card it is printed on. Every stage 1 of
* a side prints the same A side (MC56 p. 4: "Each stage 1 has the same side A and a different side B"; MC57 p. 3), so
* the chosen stage 1's own A side is the one resolved.
*
* The card handed back is a composition, not a printed card: `wave10Scenario` puts it in the game's card pool in place
* of the printed one, so the state's `cardPool` (what a saved game and the client read) names every stage the game can
* index. The scenario's own card is unchanged when it is the side's only card, when the pool is `"scenario"`, or for
* an unsided scenario. Throws when two stages of the side share a `printedCardId` (a pick could not say which).
*
* Only a card whose set is in `encounterSets` joins another scenario's pool: pass the playable sets and a gated box's
* card (`playable/unscripted.ts`) offers its stages to no one, while the scenario's own card always holds its own.
*/
function sideMainSchemeCard(scenario, cards, encounterSets, pool = "side") {
	const own = cards.find((card) => card.id === scenario.mainSchemeCardId);
	if (!own || own.type !== "main_scheme") throw new Error(`${scenario.mainSchemeCardId} is not a main scheme`);
	if (pool === "scenario" || scenario.side === void 0 || !scenario.mainSchemeStages) return own;
	const sideCards = cards.filter((card) => card.type === "main_scheme" && (card === own || mainSchemeSideOf(card, encounterSets) === scenario.side));
	if (sideCards.length <= 1) return own;
	const stages = sideCards.flatMap((card) => card.stages);
	const keys = /* @__PURE__ */ new Set();
	for (const stage of stages) {
		if (stage.printedCardId === void 0) continue;
		if (keys.has(stage.printedCardId)) throw new Error(`two ${scenario.side} main scheme stages are printed as ${stage.printedCardId}`);
		keys.add(stage.printedCardId);
	}
	const [first, ...rest] = stages;
	return first ? {
		...own,
		stages: [first, ...rest]
	} : own;
}
/** Why `id` is not a stage of `card`: the other side's stage by name and side, anything else by id. */
function unknownStageProblem(scenario, card, id, context) {
	for (const other of context.cards ?? PLAYABLE_CARDS) {
		if (other.type !== "main_scheme" || other.id === card.id) continue;
		const stage = other.stages.find((candidate) => candidate.printedCardId === id);
		if (!stage) continue;
		const side = mainSchemeSideOf(other, context.encounterSets ?? PLAYABLE_ENCOUNTER_SETS);
		if (side !== void 0 && scenario.side !== void 0 && side !== scenario.side) return `${stage.name ?? other.name} is a ${side} stage; ${scenarioSideClause(scenario)} (MC56 p. 4)`;
		const name = stage.name ?? other.name;
		if (other.name === card.name) return `${name} is a stage of ${other.name} (${other.id}), not of this scenario's ${card.name} (${card.id})`;
		return `${stage.name ?? other.name} is a stage of ${other.name}, not of ${card.name}`;
	}
	return `${id} is not a stage of ${card.name}`;
}
/**
* The stage indexes of `card` that `picks` name, or why they are not a main scheme deck for `scenario`. `picks` are
* `printedCardId`s, one per stage number, in stage order; absent is the record's recommended pair.
*/
function resolveStagePicks(scenario, card, picks, context) {
	if (card.id !== scenario.mainSchemeCardId) return { problem: `${card.name} is not this scenario's main scheme` };
	if (!scenario.mainSchemeStages) {
		if (picks === void 0) return { indexes: void 0 };
		return { problem: "the main scheme's stages are not a setup choice at this scenario" };
	}
	const indexes = [];
	for (const id of picks ?? scenario.mainSchemeStages.recommended) {
		const index = card.stages.findIndex((stage) => stage.printedCardId === id);
		if (index < 0) return { problem: unknownStageProblem(scenario, card, id, context) };
		indexes.push(index);
	}
	const problem = mainSchemeStageIndexesProblem(card, indexes);
	return problem ? { problem } : { indexes };
}
/** Why `picks` cannot be `scenario`'s main scheme deck, or null when they can. Worded for a player. */
function mainSchemeStagesProblem(scenario, card, picks, context = {}) {
	const resolved = resolveStagePicks(scenario, card, picks, context);
	return "problem" in resolved ? resolved.problem : null;
}
/**
* `GameSetupConfig.mainSchemeStageIndexes` for a game of `scenario`: the picked stages of its main scheme card, the
* recommended pair when there are no picks, and `undefined` for a scenario whose stages are not a choice (every stage
* of the card in printed order, the engine's default). Throws `"<scenario name>: <problem>"` on an illegal pick.
*/
function chooseMainSchemeStages(scenario, card, picks, context = {}) {
	const resolved = resolveStagePicks(scenario, card, picks, context);
	if ("problem" in resolved) throw new Error(`${scenario.name}: ${resolved.problem}`);
	return resolved.indexes;
}
/** A sentence ends at ". " or the end of the line, but not after a one-letter abbreviation ("S.H.I.E.L.D. Recruits"). */
function firstSentence(line) {
	for (const match of line.matchAll(/[.!?]\)?(?=\s|$)/g)) {
		const at = match.index;
		if (line[at] === "." && /^(?:|.*[\s.(])[A-Z]$/.test(line.slice(0, at))) continue;
		return line.slice(0, at + match[0].length);
	}
	return line;
}
/**
* The first sentence of a stage's text that is its own. Every Civil War stage 1 opens with the same hinder line ("If
* there is more than 1 player on your team, this stage gains hinder ..."), which tells a player nothing about the
* choice, so that line is passed over when the stage prints anything else.
*/
function mainSchemeStageGist(text) {
	const lines = text.split("\n").map((line) => line.trim()).filter((line) => line.length > 0);
	const line = lines.filter((line) => !/\bgains hinder\b/i.test(line))[0] ?? lines[0];
	return line === void 0 ? "" : firstSentence(line.replace(/^\[star\]\s*/, ""));
}
/** The stage choices of `scenario`, or null when its main scheme deck is not a setup choice. */
function mainSchemeStagesOffer(scenario, card) {
	if (!scenario.mainSchemeStages || card.id !== scenario.mainSchemeCardId) return null;
	return {
		stages: [...new Set(card.stages.map((stage) => stage.stageNumber))].sort((a, b) => a - b).map((stageNumber) => ({
			stageNumber,
			options: card.stages.filter((stage) => stage.stageNumber === stageNumber && stage.printedCardId !== void 0).map((stage) => ({
				printedCardId: stage.printedCardId,
				name: stage.name ?? card.name,
				stageNumber,
				targetThreat: stage.targetThreat,
				gist: mainSchemeStageGist(stage.text.current)
			}))
		})),
		recommended: scenario.mainSchemeStages.recommended
	};
}
// ../cards/src/wave10/setup.ts
/**
* Every encounter set a Civil War game can name: the playable sets, which now hold the wave's own (the hero packs' sets
* are gated, `playable/unscripted.ts`).
*/
var WAVE10_GAME_ENCOUNTER_SETS = PLAYABLE_ENCOUNTER_SETS;
var cardsById = new Map(WAVE10_CARDS.map((card) => [card.id, card]));
/** A `WAVE10_SCENARIOS` record (one per leader), or a throw naming the id. */
function wave10ScenarioRecord(scenarioId) {
	const record = WAVE10_SCENARIOS.find((scenario) => scenario.id === scenarioId);
	if (!record) throw new Error(`no wave 10 scenario ${scenarioId}`);
	return record;
}
/**
* Which stages a Civil War leader may choose once both Civil War and Synthezoid Smackdown are in the pool
* (docs/phase7-synthezoid.md §3 M1, §4.1 Q1). Owner SS1 open, built A: every stage of the leader's side from either box
* (five stage 1s and five stage 2s per side). Reading B (the leader's own box only) is `"scenario"`.
*/
var WAVE10_MAIN_SCHEME_STAGE_POOL = "side";
var sideCards = /* @__PURE__ */ new Map();
/**
* The card a Civil War scenario's main scheme deck is chosen from and played on: its own main scheme card holding
* every stage of its side (`sideMainSchemeCard`; Civil War's eight, then Synthezoid Smackdown's two). Civil War's
* stages keep their indexes 0 to 7 on Civil War's cards, so a game saved before the pack joined resumes on the same
* stages. The side is read from the playable sets, so a gated box's main scheme card (`playable/unscripted.ts`) offers
* its stages to no other leader until it is un-gated.
*/
function wave10MainSchemeCard(scenario) {
	const cached = sideCards.get(scenario.id);
	if (cached) return cached;
	const card = sideMainSchemeCard(scenario, WAVE10_CARDS, WAVE10_GAME_ENCOUNTER_SETS, WAVE10_MAIN_SCHEME_STAGE_POOL);
	sideCards.set(scenario.id, card);
	return card;
}
/**
* A wave 10 hero (`tigra-aggression`, `hulkling-protection`) or Core starter deck as a player seat, quantities
* expanded.
*/
function wave10StarterDeckSetup(starterDeckId) {
	const starter = [...WAVE10_STARTER_DECKS, ...CORE_STARTER_DECKS].find((d) => d.id === starterDeckId);
	if (!starter) throw new Error(`no wave 10 or Core starter deck ${starterDeckId}`);
	return {
		identityCardId: starter.identityCardId,
		aspects: starter.aspects,
		deck: starter.cards.flatMap(({ cardId: id, quantity }) => Array.from({ length: quantity }, () => id))
	};
}
var seatsOf = (players) => players.map((seat) => {
	if ("starterDeckId" in seat) return wave10StarterDeckSetup(seat.starterDeckId);
	return {
		identityCardId: seat.identityCardId,
		deck: seat.deck,
		...seat.aspects ? { aspects: seat.aspects } : {}
	};
});
/**
* A Civil War scenario's `GameSetupConfig` from its leader's record (`registration-iron-man`,
* `registration-captain-marvel`, `resistance-captain-america`, `resistance-spider-woman`, and Synthezoid Smackdown's
* `registration-she-hulk` and `resistance-vision`, MC57 pp. 6-7) and the players' choices:
* the six preconstructed scenarios with no choices, any custom scenario with them (MC56 pp. 4-5, steps 1 to 4). Throws
* for any other id and for a choice the rules forbid.
*
* - **Leader**: the record's villain card, started at the difficulty's first stage (I, or III in expert mode) and
*   ending at its second (II or IV); MC56 p. 4 and each stage 1A's "Contents" line.
* - **Main scheme deck**: the chosen stage 1 over the chosen stage 2, from every stage of the side in either box
*   (`wave10MainSchemeCard`; docs/phase7-synthezoid.md §3 M1), handed to the engine as `mainSchemeStageIndexes`
*   (`chooseMainSchemeStages`) on the gathered card, which takes the printed card's place in `cards`.
* - **Encounter deck**: the leader's set, the three or four modular sets, the Standard set and, in expert mode, the
*   Expert set. The side's main scheme set and the competitive-only Standard PvP sets are never in it. The leader's
*   permanent attachment and side scheme stay in the deck: the leader's and stage 1A's "Setup" abilities find them
*   there (docs/phase7-wave10.md section 2), so nothing is set aside by this builder.
* - **Same name on both sides of the table** (question 5 = A): a hero may face the leader of the same name in a
*   cooperative game, so no seat is refused for it.
*/
function wave10Scenario(scenarioId, options) {
	return withSideMainSchemeCard(scenarioId, wave10ScenarioConfig(scenarioId, options, "standard"));
}
/**
* The scenario a team builds for the other team to face in competitive mode (MC56 pp. 4-5, 14; docs/competitive-mode-
* plan.md M1): the same choices as `wave10Scenario`, with the Standard PvP set of the leader's side in place of the
* Standard set (MC56 p. 3: "used instead of the Standard encounter set"; each scenario holds its own copy, Q15).
* `options.players` are the players who will face it. Used by `civilWarCompetitive`, never as a game of its own.
*/
function wave10CompetitiveScenario(scenarioId, options) {
	return withSideMainSchemeCard(scenarioId, wave10ScenarioConfig(scenarioId, options, "standardPvp"));
}
function withSideMainSchemeCard(scenarioId, config) {
	const mainScheme = wave10MainSchemeCard(wave10ScenarioRecord(scenarioId));
	if (mainScheme === cardsById.get(mainScheme.id)) return config;
	return {
		...config,
		cards: config.cards.map((card) => card.id === mainScheme.id ? mainScheme : card)
	};
}
function wave10ScenarioConfig(scenarioId, options, standardSet) {
	checkScenarioSetupOptions(scenarioId, options.setupOptions);
	const scenario = wave10ScenarioRecord(scenarioId);
	const modes = resolveModes(options.difficulty, options.modes);
	const difficulty = difficultyOf(modes);
	const villain = cardsById.get(scenario.villainCardId);
	if (!villain || villain.type !== "villain") throw new Error(`${scenario.villainCardId} is not a villain`);
	const side = villain.sides[0];
	if (!side) throw new Error(`${villain.name} has no sides`);
	const stageIndex = (stageNumber) => {
		const index = side.stages.findIndex((stage) => stage.stageNumber === stageNumber);
		if (index < 0) throw new Error(`${villain.name} has no stage ${stageNumber}`);
		return index;
	};
	const [firstStage, lastStage] = scenario.villainStages[difficulty];
	if (options.players.length < 1 || options.players.length > 4) throw new Error("a game has 1-4 players");
	checkModularPickCount(scenario, options.modularSetIds);
	const modular = chooseModularSets(scenario, WAVE10_GAME_ENCOUNTER_SETS, {
		...options,
		playerCount: options.players.length
	});
	if (options.difficultySets) {
		const errors = difficultySetChoiceErrors(options.difficultySets, WAVE10_GAME_ENCOUNTER_SETS);
		if (errors.length > 0) throw new Error(`${scenario.name}: difficultySets: ${errors.join("; ")}`);
	}
	const mainSchemeStageIndexes = chooseMainSchemeStages(scenario, wave10MainSchemeCard(scenario), options.mainSchemeStageIds, {
		cards: WAVE10_CARDS,
		encounterSets: WAVE10_GAME_ENCOUNTER_SETS
	});
	if (standardSet === "standardPvp" && !scenario.side) throw new Error(`${scenario.name} has no side`);
	const difficultySets = standardSet === "standard" ? difficultyEncounterSetIds(scenario, difficulty, options.difficultySets) : [encounterSetId(`standard_pvp_${scenario.side}`), ...difficultyEncounterSetIds({
		...scenario,
		standardEncounterSetIds: []
	}, difficulty, options.difficultySets)];
	const sets = [
		...scenario.encounterSetIds,
		...modular.modularSetIds,
		...difficultySets
	];
	const encounterDeck = withoutBackFaces([
		...encounterCardsOf(sets, WAVE10_CARDS),
		...modularSetupCardIds(modular.modularSetIds, WAVE10_CARDS),
		...extraModularCardIds(modular.extraModularSetIds, WAVE10_CARDS)
	]);
	const separateDecks = setSeparateDecks(sets);
	return {
		seed: options.seed,
		cards: WAVE10_CARDS,
		villainCardId: scenario.villainCardId,
		villainSide: side.side,
		villainStartStageIndex: stageIndex(firstStage),
		villainLastStageIndex: stageIndex(lastStage),
		mainSchemeCardId: scenario.mainSchemeCardId,
		...mainSchemeStageIndexes ? { mainSchemeStageIndexes } : {},
		encounterDeck,
		players: seatsOf(options.players),
		...separateDecks.length > 0 ? { scenarioDecks: separateDecks } : {},
		includeIdentitySets: true,
		requireIdentitySets: true,
		requireLegalDecks: true,
		...difficulty === "expert" ? { difficulty: "expert" } : {},
		...options.firstPlayerIndex !== void 0 ? { firstPlayerIndex: options.firstPlayerIndex } : {},
		...options.stack ? { stack: options.stack } : {},
		...options.gameMode !== void 0 ? { gameMode: options.gameMode } : {}
	};
}
export { INFINITES_SET_ID as _, wave10ScenarioRecord as a, WAVE10_CARDS as c, offersEasierStart as d, offersGenePoolThreat as f, INFINITES_GENE_POOL_THREAT_MAX as g, INFINITES as h, wave10Scenario as i, wave9Scenario as l, wave8Scenario as m, wave10CompetitiveScenario as n, mainSchemeStagesOffer as o, standardSetReplaceable as p, wave10MainSchemeCard as r, mainSchemeStagesProblem as s, WAVE10_GAME_ENCOUNTER_SETS as t, withoutBackFaces as u, infinitesGenePoolThreat as v, infinitesGenePoolThreatRecommendation as y };
