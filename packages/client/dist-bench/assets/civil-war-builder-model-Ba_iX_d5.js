import "./src-Bd5ah3Vu.js";
import { Lt as scale, bt as mainSchemeValue, r as createGame, t as autoIncludedSetsInGame } from "./setup-DwgtlrGq.js";
import { a as setFacesOf, n as faceRefOf, o as setSheetOf, t as cardsBySet } from "./civil-war-builder-art-D7F8ERpz.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { a as randomVillainLabel, i as hasRandomVillain, t as foeWord } from "./foe-words-1gIsln3S.js";
import { M as civilWarPickProblems, P as offerOf, R as cardCountForSet, S as setScenario, U as modularAtMaxReason, b as setMainSchemeStage, g as setDifficulty, h as setCivilWarBlind, rt as encounterDeckSizeText, s as difficultyOptionsFor, x as setModularSetIds, z as descriptorForSet } from "./setup-draft-DtQ6zPy2.js";
import { t as formatScaling } from "./scaling-text-Dn211_rV.js";
import { r as POOL_DEPS } from "./pool-H7vPnMc2.js";
import { i as maskSetRows } from "./civil-war-blind-Bu3a_911.js";
import { i as qualifiedHeroName } from "./hero-names-Ca-JpI-O.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
// src/view/civil-leader-copy.ts
/** The words of a Civil War leader card (step 2) in the player's language: the view model's, not the element's. */
function leaderCopyOf(set, stages, lang = artLanguageNow()) {
	const ownSet = set ? tPlural("civilWar.ownSet", set.cards, { set: set.name }, lang) : "";
	return {
		choose: t("civilWar.chooseLeader", void 0, lang),
		ownSet,
		always: ownSet ? t("civilWar.alwaysIn", { set: ownSet }, lang) : "",
		stageLines: stages.map((stage) => t("civilWar.stageHp", {
			numeral: stage.numeral,
			hp: stage.hp
		}, lang)),
		readLabels: stages.map((stage) => t("civilWar.readStage", { numeral: stage.numeral }, lang))
	};
}
// src/view/game-mode-options.ts
/** What the status line says when the disabled Competitive option is tapped: it is played in an online room. */
var competitiveTappedMessage = () => t("comp.mode.tapped");
var GAME_MODE_OPTIONS = [{
	id: "cooperative",
	label: "Cooperative",
	enabled: true,
	note: "Co-op only for now"
}, {
	id: "competitive",
	label: "Competitive",
	enabled: false,
	note: "Online rooms",
	reason: "Two teams, each against the other's leader. Pick Competitive when you host an online room; hot-seat play is coming soon."
}];
/** The rows with the current pick marked. Any pick that is not an enabled option falls back to cooperative. */
function gameModeOptionsView(selected = "cooperative") {
	const chosen = GAME_MODE_OPTIONS.find((o) => o.id === selected && o.enabled)?.id ?? "cooperative";
	return {
		rows: GAME_MODE_OPTIONS.map((o) => ({
			...o,
			selected: o.id === chosen
		})),
		gameMode: "cooperative"
	};
}
/**
* Picks a mode. A disabled option changes nothing: the draft comes back as the same object with the reason in `message`.
* The draft carries no mode field (the config is always cooperative), so a successful pick returns it unchanged too.
*/
function selectMode(draft, mode) {
	const option = GAME_MODE_OPTIONS.find((o) => o.id === mode);
	if (!option || !option.enabled) return {
		ok: false,
		draft,
		message: competitiveTappedMessage()
	};
	return {
		ok: true,
		draft
	};
}
// src/view/encounter-preview.ts
var cardsOf = (pool) => Array.isArray(pool) ? pool : Object.values(pool);
function breakdownOf(cardIds, byId, setNames) {
	const typeCounts = /* @__PURE__ */ new Map();
	const setCounts = /* @__PURE__ */ new Map();
	let surgeCount = 0;
	for (const id of cardIds) {
		const card = byId.get(id);
		if (!card) continue;
		typeCounts.set(card.type, (typeCounts.get(card.type) ?? 0) + 1);
		if ("encounterSetIds" in card) for (const setId of card.encounterSetIds) setCounts.set(setId, (setCounts.get(setId) ?? 0) + 1);
		if ("keywords" in card && card.keywords.some((k) => k.name === "surge")) surgeCount += 1;
	}
	const byType = [...typeCounts.entries()].map(([type, count]) => ({
		type,
		count
	})).sort((a, b) => b.count - a.count);
	const bySet = [...setCounts.entries()].map(([setId, cardCount]) => ({
		setId,
		setName: setNames.get(setId) ?? setId,
		cardCount
	})).sort((a, b) => b.cardCount - a.cardCount);
	return {
		totalCards: cardIds.length,
		byType,
		bySet,
		surgeCount
	};
}
/**
* The deck with the cards linked to the villain a setup chooses shuffled in (`GameSetupConfig.villainChoice`; Shadows in
* the Night, Shadow Labyrinth: "shuffle each card linked to that villain into the encounter deck"). Which villain is
* drawn is the game's seeded draw and the preview does not reveal it, so a game with no `pick` counts the first
* option's cards: every option links the same number, so the size is exact and the type mix is a stand-in. They are
* listed apart as "<set> (linked)".
*/
function withLinkedCards(deck, config, byId, setNames) {
	const choice = config.villainChoice;
	if (!choice) return deck;
	const option = choice.options.find((candidate) => candidate.villainCardId === choice.pick) ?? choice.options[0];
	if (!option || option.linkedCardIds.length === 0) return deck;
	const linked = breakdownOf(option.linkedCardIds, byId, setNames);
	const byType = new Map(deck.byType.map((bucket) => [bucket.type, bucket.count]));
	for (const bucket of linked.byType) byType.set(bucket.type, (byType.get(bucket.type) ?? 0) + bucket.count);
	return {
		...deck,
		totalCards: deck.totalCards + linked.totalCards,
		surgeCount: deck.surgeCount + linked.surgeCount,
		byType: [...byType.entries()].map(([type, count]) => ({
			type,
			count
		})).sort((a, b) => b.count - a.count),
		bySet: [...deck.bySet, ...linked.bySet.map((set) => ({
			...set,
			setId: `${set.setId}:linked`,
			setName: `${set.setName} (linked)`
		}))].sort((a, b) => b.cardCount - a.cardCount)
	};
}
/**
* `config` is a `GameSetupConfig` built by `coreScenario`/`wave1Scenario` for
* the draft's current scenario/difficulty/modular-sets/seats — the same
* config `EngineSessionCore.start` would hand to `createGame`. `pool` is the
* card pool it was built against (`CORE_CARDS`/`WAVE1_CARDS`, or the app's
* `POOL_CARDS`); `encounterSets` supplies display names for `bySet`
* (`CORE_ENCOUNTER_SETS`/`WAVE1_ENCOUNTER_SETS`). `blind` (`blindRevealOf`; a Civil War game played blind) hides the
* name of every modular set that has not turned up, keeping its count.
*/
function encounterDeckPreviewOf(config, pool, encounterSets, blind = null, scenarioDecks = []) {
	const byId = new Map(cardsOf(pool).map((card) => [card.id, card]));
	const setNames = new Map(encounterSets.map((set) => [set.id, set.name]));
	const nameOf = (id) => byId.get(id)?.name ?? id;
	const decks = (config.villains && config.villains.length > 0 && config.sharedEncounterDeck !== true ? config.villains.map((villain) => ({
		villainCardId: villain.villainCardId,
		villainName: nameOf(villain.villainCardId),
		...breakdownOf(villain.encounterDeck, byId, setNames)
	})) : [{
		villainCardId: config.villainCardId,
		villainName: nameOf(config.villainCardId),
		...breakdownOf(config.encounterDeck, byId, setNames)
	}]).map((deck, index) => index === 0 ? withLinkedCards(deck, config, byId, setNames) : deck);
	const nemesisSetsHeldBack = [];
	const obligationsShuffledIn = [];
	const withObligations = config.includeIdentitySets !== false;
	const withNemesis = config.includeNemesisSets ?? withObligations;
	if (withObligations || withNemesis) for (const player of config.players) {
		const identity = byId.get(player.identityCardId);
		if (!identity || identity.type !== "hero_identity") continue;
		const heroIdentity = identity;
		const obligation = withObligations ? byId.get(heroIdentity.obligationCardId) : void 0;
		if (obligation) obligationsShuffledIn.push({
			identityCardId: heroIdentity.id,
			heroName: qualifiedHeroName(heroIdentity),
			obligationCardId: obligation.id,
			obligationName: obligation.name
		});
		const nemesisSetId = heroIdentity.nemesisEncounterSetId;
		const cardCount = cardsOf(pool).filter((card) => "encounterSetIds" in card && card.encounterSetIds.includes(nemesisSetId)).reduce((sum, card) => sum + card.quantityInSet, 0);
		if (withNemesis && cardCount > 0) nemesisSetsHeldBack.push({
			identityCardId: heroIdentity.id,
			heroName: qualifiedHeroName(heroIdentity),
			setId: nemesisSetId,
			setName: setNames.get(nemesisSetId) ?? nemesisSetId,
			cardCount
		});
	}
	return {
		decks: blind ? decks.map((deck) => ({
			...deck,
			bySet: maskSetRows(deck.bySet, blind)
		})) : decks,
		nemesisSetsHeldBack,
		obligationsShuffledIn,
		scenarioDecks
	};
}
// src/view/table-setup-preview.ts
var ROMAN = [
	"",
	"I",
	"II",
	"III",
	"IV",
	"V",
	"VI",
	"VII",
	"VIII"
];
var roman = (n) => ROMAN[n] ?? String(n);
/** "A" / "A and B" / "A, B and C" — the joined-possessive shape the nemesis-standby sentence needs ("Yon-Rogg, Titania and Killmonger's nemesis cards…"). */
function joinWithAnd(names) {
	if (names.length === 0) return "";
	if (names.length === 1) return names[0];
	if (names.length === 2) return `${names[0]} and ${names[1]}`;
	return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
/**
* The villain stage-number range this difficulty covers — `Scenario.villainStages[difficulty]`, or the union of
* standard and expert for Breakout's own "extreme". `startStageIndex` is the game's own start (`GameSetupConfig.
* villainStartStageIndex`): an earlier start than the difficulty's printed one (Apocalypse's easier start, which begins
* a stage sooner) widens the range down to it; a later or equal one changes nothing. `skirmishVersion` is skirmish
* mode's one villain version (`PlayModes.skirmish`), the whole villain deck when it is given.
*/
function stageRangeFor(scenario, difficulty, startStageIndex, skirmishVersion) {
	if (skirmishVersion !== void 0) return [Number(skirmishVersion), Number(skirmishVersion)];
	const [lo, hi] = stageRangeOfDifficulty(scenario, difficulty);
	return startStageIndex !== void 0 && startStageIndex + 1 < lo ? [startStageIndex + 1, hi] : [lo, hi];
}
function stageRangeOfDifficulty(scenario, difficulty) {
	if (difficulty !== "extreme") return scenario.villainStages[difficulty];
	const [standardLo, standardHi] = scenario.villainStages.standard;
	const [expertLo, expertHi] = scenario.villainStages.expert;
	return [Math.min(standardLo, expertLo), Math.max(standardHi, expertHi)];
}
function villainTotalHp(scenario, difficulty, cardsById, playerCount, startStageIndex, villains, skirmishVersion) {
	const [lo, hi] = stageRangeFor(scenario, difficulty, startStageIndex, skirmishVersion);
	const configured = scenario.multipleVillains ? villains : void 0;
	const villainCardIds = configured ? configured.map((v) => v.villainCardId) : scenario.multipleVillains ? scenario.multipleVillains.villains.map((v) => v.villainCardId) : [scenario.villainCardId];
	let total = 0;
	let infinite = false;
	villainCardIds.forEach((villainCardId, index) => {
		const card = cardsById.get(villainCardId);
		if (!card || card.type !== "villain") return;
		const side = card.sides.find((s) => s.side === (configured?.[index]?.side ?? card.startingSide ?? "A")) ?? card.sides[0];
		if (!side) return;
		const pinned = configured?.[index];
		if (pinned?.startStageIndex !== void 0) {
			const first = pinned.startStageIndex;
			const last = pinned.lastStageIndex ?? side.stages.length - 1;
			side.stages.forEach((stage, stageIndex) => {
				if (stageIndex >= first && stageIndex <= last) {
					total += scale(stage.hp, playerCount);
					if (stage.infiniteHp) infinite = true;
				}
			});
			return;
		}
		for (const stage of side.stages) if (stage.stageNumber >= lo && stage.stageNumber <= hi) {
			total += scale(stage.hp, playerCount);
			if (stage.infiniteHp) infinite = true;
		}
	});
	return {
		total,
		infinite
	};
}
var capitalize = (word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
/**
* "COMPOSITION" (the owner's D05 correction): every encounter set entering
* the deck — the villain's own required set(s), the modular set(s) chosen,
* Standard/Expert — each with its real card count, summed across every
* villain for a multi-villain scenario (Breakout) since the panel shows one
* deck's worth of composition, not four side by side. The obligations row is
* appended last and marked `red`, exactly as D05 draws it.
*/
function compositionRowsOf(encounterDeck) {
	const bySet = /* @__PURE__ */ new Map();
	for (const deck of encounterDeck.decks) for (const set of deck.bySet) {
		const existing = bySet.get(set.setId);
		bySet.set(set.setId, {
			name: set.setName,
			count: (existing?.count ?? 0) + set.cardCount
		});
	}
	const rows = [...bySet.values()].sort((a, b) => b.count - a.count).map((set) => ({
		label: set.name,
		count: set.count,
		red: false
	}));
	for (const deck of encounterDeck.scenarioDecks) rows.push({
		label: `${capitalize(deck.name)} deck (set apart)`,
		count: deck.count,
		red: false
	});
	if (encounterDeck.obligationsShuffledIn.length > 0) rows.push({
		label: "Obligations (shuffled in)",
		count: encounterDeck.obligationsShuffledIn.length,
		red: true
	});
	return rows;
}
/** The five card-type rows "WHAT'S IN THERE" always shows, in this order — a type not represented in the deck still gets its own zero row (a real, derived zero, not an omission). */
var WHATS_IN_THERE_TYPES = [
	{
		type: "minion",
		label: "Minions"
	},
	{
		type: "side_scheme",
		label: "Side schemes"
	},
	{
		type: "treachery",
		label: "Treacheries"
	},
	{
		type: "attachment",
		label: "Attachments"
	}
];
/**
* "WHAT'S IN THERE": Minions / Side schemes / Treacheries / Attachments (each
* a `CardType` bucket, summed across every villain deck) plus "Surge cards"
* (the `surge` keyword, cross-cutting with the four types above — a card
* counts in both its type row and the surge row).
*/
function whatsInThereRowsOf(encounterDeck) {
	const byType = /* @__PURE__ */ new Map();
	let surgeCount = 0;
	for (const deck of encounterDeck.decks) {
		for (const bucket of deck.byType) byType.set(bucket.type, (byType.get(bucket.type) ?? 0) + bucket.count);
		surgeCount += deck.surgeCount;
	}
	const rows = WHATS_IN_THERE_TYPES.map(({ type, label }) => ({
		label,
		count: byType.get(type) ?? 0,
		red: false
	}));
	rows.push({
		label: "Surge cards",
		count: surgeCount,
		red: false
	});
	return rows;
}
/** A blind build (owner answer 24A) hides the stage 2 scheme and the set list until each turns up; the deck's type mix would give the hidden sets away in part, so it reads "hidden" too. */
var BLIND_TYPE_MIX_SHOWN = "hidden";
function blindWhatsInThereRows(rows) {
	return rows.map((row) => ({
		...row,
		shown: BLIND_TYPE_MIX_SHOWN
	}));
}
/** "NEMESIS SETS HELD BACK": the sentence names the actual heroes whose nemesis sets are waiting off to the side, and the foot line totals every card across them. Null when the scenario uses no identity sets at all (The Wrecking Crew) — the panel itself is the caller's to omit or gray out in that case, not this module's. */
function nemesisStandbyOf(encounterDeck) {
	if (encounterDeck.nemesisSetsHeldBack.length === 0) return null;
	const names = encounterDeck.nemesisSetsHeldBack.map((n) => n.heroName);
	const totalCards = encounterDeck.nemesisSetsHeldBack.reduce((sum, n) => sum + n.cardCount, 0);
	return {
		sentence: encounterDeck.obligationsShuffledIn.length === 0 ? `${joinWithAnd(names)}'s nemesis cards are set aside, not in the deck.` : `${joinWithAnd(names)}'s nemesis cards stay out of the deck until an obligation pulls them in.`,
		totalCards
	};
}
/** "28 across both stages": the rollup names what it adds up, so it never reads as the first stage's own HP. */
function villainHpText(preview) {
	const span = preview.villainStageSpan;
	if (preview.villainHpInfinite) return "∞ HP";
	if (span <= 1) return `${preview.villainTotalHp} HP`;
	return `${preview.villainTotalHp} HP across ${span === 2 ? "both" : span} stages`;
}
/** "Horror, Crime, Western" for up to three sets, then "+N": the sidebar's row is one short line, the chips above hold the whole list. */
function setAsideValue(names) {
	return names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
}
/** "THE GAME YOU'LL GET" (the owner's D05 correction): label-over-value rows, every value read off `TableSetupPreview`'s own real, scaled numbers. */
function gameSummaryRowsOf(preview, tableRules) {
	return [
		{
			label: preview.foeWord,
			value: preview.villainIsRandom ? `${preview.villainName} · random` : preview.villainCount > 1 ? `${preview.villainCount} villains · ${villainHpText(preview)}` : `${preview.villainName} ${preview.villainStageLabel} · ${villainHpText(preview)}`
		},
		{
			label: "Main scheme",
			value: `${preview.mainSchemeThreatInfinite ? "∞" : preview.mainSchemeThreat} threat · accel ${preview.mainSchemeAcceleration}`
		},
		{
			label: "Starting threat",
			value: `${preview.startingThreat} (${preview.startingThreatPerPlayer} / player)`
		},
		{
			label: "Encounter deck",
			value: preview.encounterDeckSizeText
		},
		...preview.scenarioDecks.map((deck) => ({
			label: `${capitalize(deck.name)} deck`,
			value: `${deck.count} cards`
		})),
		{
			label: "Obligations",
			value: preview.obligationsCount === 0 ? "none" : `${preview.obligationsCount} shuffled in`
		},
		...preview.obligationsCount === 0 && preview.nemesisHeldBackCount > 0 ? [{
			label: "Nemesis sets",
			value: `${preview.nemesisHeldBackCount} held back`
		}] : [],
		...preview.addedSets.map((set) => ({
			label: "Added set",
			value: `${set.name} · ${set.why}${set.setAside > 0 ? ` · ${set.setAside} set aside` : ""}`
		})),
		...preview.setAsideSetNames.length > 0 ? [{
			label: "Set aside",
			value: setAsideValue(preview.setAsideSetNames)
		}] : [],
		{
			label: "Heroes",
			value: `${preview.playerCount}`
		},
		...tableRules?.sameNameHeroAllyConflict ? [{
			label: "Table rule",
			value: "Hero and ally of one name"
		}] : []
	];
}
/**
* DIFFICULTY's own cards (the owner's D05 correction): a Bangers name and a
* one-line description — derived from `stageRangeFor`'s own starting stage
* for this scenario, never invented flavor text. Heroic is out of scope (§4
* — `difficultyOptionsFor` never offers it), so this never returns more than
* "Standard"/"Expert"/Breakout's own "Extreme". `standardStartStageIndex` is the game's own start when the
* player began earlier than the printed stage (the easier start), so the card says where the game really begins.
*/
function difficultyCardsFor(scenario, standardStartStageIndex) {
	return difficultyOptionsFor(scenario).map((difficulty) => {
		const [lo] = stageRangeFor(scenario, difficulty, difficulty === "standard" ? standardStartStageIndex : void 0);
		return {
			id: difficulty,
			name: difficulty === "standard" ? "Standard" : difficulty === "expert" ? "Expert" : "Extreme",
			description: difficulty === "standard" ? `Standard encounter set only. Starts at stage ${roman(lo)}.` : difficulty === "expert" ? `Expert set added. Starts at stage ${roman(lo)}.` : `Every villain's A and B version in play. Starts at stage ${roman(lo)}.`
		};
	});
}
/**
* The main scheme's target threat at the deal. A printed "X" (Apocalypse's scheme) is a number only the rules in play
* can give, so that one is read from the engine: the deal is run on a preview state and `mainSchemeValue` answers.
* Every other stage is its printed value, scaled per player.
*/
function mainSchemeThreatOf(stage, config, playerCount, deps) {
	if (!stage.printedX?.includes("targetThreat")) return scale(stage.targetThreat, playerCount);
	const dealt = createGame(config, deps);
	return dealt.ok ? mainSchemeValue(dealt.state, "targetThreat", deps) : 0;
}
/**
* `config` with the cards of every scenario deck the setup builds on its own (`ScenarioSeparateDeck.buildAtSetup`: the
* trap deck, MC65 p. 12) taken out of its encounter deck, and what each deck holds. The deal is the engine's own, so
* which cards a deck pulls is never decided here; a config the engine refuses, or one with no such deck, is returned
* as it was.
*/
function scenarioDecksBuiltAtSetup(config, deps) {
	if (!(config.scenarioDecks ?? []).some((deck) => deck.buildAtSetup)) return {
		config,
		decks: []
	};
	const dealt = createGame(config, deps);
	if (!dealt.ok) return {
		config,
		decks: []
	};
	const taken = [];
	const decks = [];
	for (const [name, pile] of Object.entries(dealt.state.scenarioDecks)) {
		if (pile.deck.length === 0) continue;
		decks.push({
			name,
			count: pile.deck.length
		});
		for (const id of pile.deck) taken.push(dealt.state.instances[id].cardId);
	}
	const without = (list) => {
		const owed = [...taken];
		return list.filter((id) => {
			const at = owed.indexOf(id);
			if (at < 0) return true;
			owed.splice(at, 1);
			return false;
		});
	};
	return {
		config: {
			...config,
			encounterDeck: without(config.encounterDeck),
			...config.villains ? { villains: config.villains.map((villain) => ({
				...villain,
				encounterDeck: without(villain.encounterDeck)
			})) } : {}
		},
		decks
	};
}
function tableSetupPreviewOf(config, scenario, difficulty, cardsById, encounterSets, deps = POOL_DEPS, blind = null, skirmishVersion) {
	const playerCount = config.players.length;
	const stageRange = stageRangeFor(scenario, difficulty, config.villainStartStageIndex, skirmishVersion);
	const mainScheme = cardsById.get(scenario.mainSchemeCardId);
	if (!mainScheme || mainScheme.type !== "main_scheme") throw new Error(`scenario ${scenario.id} main scheme ${scenario.mainSchemeCardId} not found`);
	const added = autoIncludedSetsInGame(config);
	const shuffledIn = added.flatMap((setup) => setup.shuffledIn);
	const apart = scenarioDecksBuiltAtSetup(shuffledIn.length === 0 ? config : config.villains && config.villains.length > 0 && config.sharedEncounterDeck !== true ? {
		...config,
		villains: config.villains.map((villain, index) => index === 0 ? {
			...villain,
			encounterDeck: [...villain.encounterDeck, ...shuffledIn]
		} : villain)
	} : {
		...config,
		encounterDeck: [...config.encounterDeck, ...shuffledIn]
	}, deps);
	const encounterDeck = encounterDeckPreviewOf(apart.config, [...cardsById.values()], encounterSets, blind, apart.decks);
	const firstStage = mainScheme.stages[0];
	const hp = villainTotalHp(scenario, difficulty, cardsById, playerCount, config.villainStartStageIndex, config.villains, skirmishVersion);
	const villainCard = cardsById.get(scenario.villainCardId);
	const villainSide = villainCard?.type === "villain" ? villainCard.sides.find((s) => s.side === (villainCard.startingSide ?? "A")) ?? villainCard.sides[0] : void 0;
	const villainIsRandom = hasRandomVillain(scenario);
	const addedSets = added.map((setup) => ({
		name: encounterSets.find((candidate) => candidate.id === setup.encounterSetId)?.name ?? setup.encounterSetId,
		why: `${aspectName(setup.when.aspect)} deck`,
		setAside: setup.cardIds.length - setup.shuffledIn.length
	}));
	return {
		playerCount,
		villainName: randomVillainLabel(scenario, cardsById, new Map(encounterSets.map((set) => [set.id, set.name]))) ?? villainSide?.name ?? villainCard?.name ?? scenario.name,
		foeWord: foeWord(scenario, {
			cardsById,
			plural: false
		}),
		foeWordPlural: foeWord(scenario, {
			cardsById,
			plural: true,
			lower: true
		}),
		villainIsRandom,
		addedSets,
		villainCount: scenario.multipleVillains ? scenario.multipleVillains.villains.length : 1,
		villainStageLabel: roman(stageRange[0]),
		villainTotalHp: hp.total,
		villainHpInfinite: hp.infinite,
		mainSchemeThreatInfinite: firstStage.dashedValues?.includes("targetThreat") === true,
		scenarioDecks: apart.decks,
		villainStageSpan: stageRange[1] - stageRange[0] + 1,
		mainSchemeThreat: mainSchemeThreatOf(firstStage, config, playerCount, deps),
		mainSchemeAcceleration: scale(firstStage.acceleration, playerCount),
		startingThreat: scale(firstStage.startingThreat, playerCount),
		startingThreatPerPlayer: firstStage.startingThreat.perPlayer,
		encounterDeckSize: encounterDeck.decks.reduce((sum, deck) => sum + deck.totalCards, 0),
		encounterDeckSizeText: encounterDeckSizeText(scenario, encounterDeck.decks.reduce((sum, deck) => sum + deck.totalCards, 0)),
		obligationsCount: encounterDeck.obligationsShuffledIn.length,
		nemesisHeldBackCount: encounterDeck.nemesisSetsHeldBack.length,
		setAsideSetNames: scenario.modularSetPool ? (config.setAsideModularSets ?? []).map((set) => encounterSets.find((candidate) => candidate.id === set.encounterSetId)?.name ?? set.encounterSetId) : [],
		encounterDeck
	};
}
// src/view/civil-war-builder-model.ts
var BUILDER_TITLE = () => t("civilWar.title");
var OTHER_SIDE_COLLAPSED_LINE = (count, otherSide, leader) => tPlural("civilWar.otherSideCollapsed", count, {
	side: otherSide,
	leader
});
var NUMERALS = {
	1: "I",
	2: "II",
	3: "III",
	4: "IV"
};
var PLAYER_COUNTS = [
	1,
	2,
	3,
	4
];
var stepTitles = () => [
	t("civilWar.step.side"),
	t("civilWar.step.leader"),
	t("civilWar.step.scheme"),
	t("civilWar.step.sets"),
	t("civilWar.step.review")
];
var expertNote = () => t("civilWar.expertNote");
/** The draft's Civil War leader scenario record; null when the draft is not at one. */
function leaderScenarioOf(draft, ctx) {
	return ctx.scenarios.find((s) => s.id === draft.scenarioId && s.side !== void 0) ?? null;
}
var ids = (list) => list.map((x) => x);
/** The sets in effect: the draft's own, or the offer's recommended four. */
function effectiveSetIds(draft, offer) {
	return draft.modularSetIds ?? (offer.modularSets ?? []).filter((s) => s.recommended).map((s) => s.id);
}
var sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
/** True when the picks are the leader's ready-made scenario: stages as recorded, sets as a set (order is irrelevant). */
function isReadyMade(draft, offer) {
	const stages = offer.mainSchemeStages;
	if (!stages || !draft.civilWar) return false;
	return draft.civilWar.stageIds.length === stages.recommended.length && draft.civilWar.stageIds.every((id, i) => id === stages.recommended[i]) && sameSet(effectiveSetIds(draft, offer), (offer.modularSets ?? []).filter((s) => s.recommended).map((s) => s.id));
}
function sideOfLeader(offer, scenarioId) {
	return offer.sides?.find((s) => s.leaders.some((l) => l.scenarioId === scenarioId))?.side ?? null;
}
function leaderNameOf(offer, scenarioId) {
	for (const side of offer.sides ?? []) for (const l of side.leaders) if (l.scenarioId === scenarioId) return l.name;
	return scenarioId;
}
var sideName = (offer, side) => offer.sides?.find((s) => s.side === side)?.name ?? side;
/** Every problem the offer states for the draft, in its words: the stage pair, the count, then each refused set. */
function problemsOf(draft, offer) {
	const out = [];
	if (offer.mainSchemeStages?.problem) out.push(offer.mainSchemeStages.problem);
	if (offer.modularSetCount.problem) out.push(offer.modularSetCount.problem);
	for (const p of civilWarPickProblems(draft, offer)) if (!out.includes(p)) out.push(p);
	return out;
}
var stageNameOf = (offer, number, id) => offer.mainSchemeStages?.stages.find((s) => s.stageNumber === number)?.options.find((o) => o.printedCardId === id)?.name ?? "";
function leaderStages(ctx, scenario, difficulty) {
	const card = ctx.cards.get(scenario.villainCardId);
	return (difficulty === "expert" ? scenario.villainStages.expert : scenario.villainStages.standard).map((n) => {
		const stageIndex = card?.sides[0].stages.findIndex((s) => s.stageNumber === n) ?? -1;
		const stage = stageIndex >= 0 ? card?.sides[0].stages[stageIndex] : void 0;
		return {
			face: card && stageIndex >= 0 ? faceRefOf(card, {
				kind: "villainStage",
				sideIndex: 0,
				stageIndex
			}, `${card.name}, stage ${NUMERALS[n] ?? n}`) : null,
			numeral: NUMERALS[n] ?? String(n),
			hp: stage ? formatScaling(stage.hp) : "",
			hpByPlayers: stage ? PLAYER_COUNTS.map((p) => scale(stage.hp, p)) : []
		};
	});
}
/**
* A main scheme stage's own printed card, drawn as its B side (the one that carries the threat). A side's stages are
* printed on the main scheme cards of more than one box (docs/phase7-synthezoid.md §3 M1), so the stage is looked up on
* the scenario's own card first and then on any other.
*/
function stageFaceOf(ctx, scenario, printedCardId, name) {
	const own = ctx.cards.get(scenario.mainSchemeCardId);
	for (const card of [own, ...ctx.cards.values()]) {
		if (card?.type !== "main_scheme") continue;
		const stageIndex = card.stages.findIndex((stage) => stage.printedCardId === printedCardId);
		if (stageIndex >= 0) return faceRefOf(card, {
			kind: "mainSchemeStage",
			stageIndex,
			side: "B"
		}, name);
	}
	return null;
}
/** The "cards in this set" sheet for one modular set. */
function setSheetFor(ctx, setId) {
	const name = ctx.encounterSets.find((s) => s.id === setId)?.name ?? setId;
	return setSheetOf(setId, name, cardsBySet(ctx.cards).get(setId) ?? []);
}
function setNameOf(ctx, id) {
	return ctx.encounterSets.find((s) => s.id === id)?.name ?? id;
}
/** The builder, or null when the draft is not at a Civil War leader. */
/** A leader set's cards without the leader: what goes into the encounter deck. */
var encounterCardCountForSet = (setId, cards) => cardCountForSet(setId, new Map([...cards].filter(([, card]) => card.type !== "villain")));
function builderViewOf(draft, ctx) {
	const offer = ctx.offer ?? offerOf(draft);
	const scenario = leaderScenarioOf(draft, ctx);
	if (!scenario || !offer.sides || !offer.mainSchemeStages || !offer.modularSets || !draft.civilWar) return null;
	const step = ctx.step ?? 1;
	const blind = draft.civilWar.blind;
	const mySide = sideOfLeader(offer, draft.scenarioId) ?? scenario.side;
	const otherSideKey = offer.sides.find((s) => s.side !== mySide)?.side ?? "";
	const leaderName = leaderNameOf(offer, draft.scenarioId);
	const chosenIds = effectiveSetIds(draft, offer);
	const range = {
		min: offer.modularSetCount.min,
		max: offer.modularSetCount.max
	};
	const atMax = modularAtMaxReason(range, chosenIds.length);
	const sealProblems = ctx.sealSide && chosenIds.some((id) => offer.modularSets?.find((s) => s.id === id)?.side === null) ? [t("comp.builder.neutral")] : [];
	const problems = [...problemsOf(draft, offer), ...sealProblems];
	const ready = isReadyMade(draft, offer);
	const sideChoices = offer.sides.filter((s) => !ctx.sealSide || s.side === ctx.sealSide).map((s) => ({
		side: s.side,
		name: s.name,
		action: `civil:side:${s.side}`,
		selected: s.side === mySide,
		leaderNames: s.leaders.map((l) => l.name),
		leaders: s.leaders.map((l) => ({
			scenarioId: l.scenarioId,
			cardId: l.leaderCardId,
			name: l.name
		}))
	}));
	const leaderChoices = (offer.sides.find((s) => s.side === mySide)?.leaders ?? []).map((l) => {
		const rec = ctx.scenarios.find((x) => x.id === l.scenarioId);
		const own = rec ? ids(rec.encounterSetIds)[0] : void 0;
		const stages = rec ? leaderStages(ctx, rec, draft.difficulty) : [];
		const copy = leaderCopyOf(own ? {
			name: setNameOf(ctx, own),
			cards: encounterCardCountForSet(own, ctx.cards)
		} : null, stages);
		return {
			scenarioId: l.scenarioId,
			cardId: l.leaderCardId,
			name: l.name,
			word: foeWord(ctx.cards.get(l.leaderCardId), { lang: artLanguageNow() }),
			action: `civil:leader:${l.scenarioId}`,
			selected: l.scenarioId === draft.scenarioId,
			stages,
			openingStage: stages[0]?.numeral ?? "",
			ownSet: copy.ownSet,
			copy
		};
	});
	const stageRows = offer.mainSchemeStages.stages.map((row, i) => {
		const picked = draft.civilWar.stageIds[i];
		const hidden = blind && i === 1;
		return {
			stageNumber: row.stageNumber,
			label: i === 0 ? t("civilWar.stageTop") : t("civilWar.stageN", { n: row.stageNumber }),
			hidden,
			options: hidden ? [] : row.options.map((o) => ({
				printedCardId: o.printedCardId,
				name: o.name,
				targetThreat: formatScaling(o.targetThreat),
				gist: o.gist,
				action: `civil:stage:${row.stageNumber}:${o.printedCardId}`,
				selected: o.printedCardId === picked,
				recommended: o.printedCardId === offer.mainSchemeStages.recommended[i],
				face: stageFaceOf(ctx, scenario, o.printedCardId, o.name)
			}))
		};
	});
	const stage1 = stageNameOf(offer, 1, draft.civilWar.stageIds[0]);
	const stage2 = stageNameOf(offer, 2, draft.civilWar.stageIds[1]);
	const stageSummary = blind ? "" : t("civilWar.stageSummary", {
		first: stage1,
		second: stage2
	});
	const bySet = cardsBySet(ctx.cards);
	const tile = (s) => {
		const selected = chosenIds.includes(s.id);
		const reason = ctx.sealSide !== void 0 && s.side === null ? t("comp.builder.neutral") : !s.ok ? s.problem : !selected ? atMax : null;
		return {
			id: s.id,
			name: s.name,
			cardCount: s.cardCount,
			descriptor: descriptorForSet(s.id, ctx.cards),
			action: `civil:set:${s.id}`,
			selected,
			recommended: s.recommended,
			enabled: reason === null,
			...s.ok && !selected && atMax ? { capNote: t("civilWar.capNote", {
				count: chosenIds.length,
				max: range.max
			}) } : {},
			faces: setFacesOf(bySet.get(s.id) ?? []),
			...reason !== null ? { disabledReason: reason } : {}
		};
	};
	const sets = offer.modularSets;
	const byRecommended = (a, b) => Number(b.recommended) - Number(a.recommended);
	const ownTiles = sets.filter((s) => s.side === mySide).map(tile).sort(byRecommended);
	const neutralTiles = sets.filter((s) => s.side === null).map(tile);
	const otherTiles = sets.filter((s) => s.side !== null && s.side !== mySide).map(tile);
	const expanded = ctx.otherSideExpanded ?? false;
	const sections = [
		{
			key: "side",
			label: t("civilWar.sideSets", { side: sideName(offer, mySide) }),
			tiles: ownTiles
		},
		{
			key: "other",
			label: t("civilWar.otherProducts"),
			tiles: neutralTiles
		},
		{
			key: "otherSide",
			label: t("civilWar.otherSideSets", { side: sideName(offer, otherSideKey) }),
			tiles: otherTiles,
			collapsedLine: OTHER_SIDE_COLLAPSED_LINE(otherTiles.length, sideName(offer, otherSideKey), leaderName),
			expanded
		}
	];
	const count = chosenIds.length;
	const exact = tPlural("tableSetup.sets", range.max);
	const noun = range.min === range.max ? exact : t("civilWar.setsEither", range);
	const lead = range.min === range.max ? exact : t("civilWar.setsSpan", range);
	const allowed = range.min === range.max ? String(range.max) : range.max === range.min + 1 ? t("civilWar.orPair", range) : t("civilWar.toSpan", range);
	const needed = Math.max(0, range.min - count);
	const allowedMore = Math.max(0, range.max - count);
	const modular = {
		allowed,
		counterLine: t("civilWar.counter", {
			lead,
			count
		}),
		hint: needed > 0 ? t("civilWar.pickMore", { count: needed }) : allowedMore > 0 ? t("civilWar.roomMore", { count: allowedMore }) : null,
		chosen: count,
		rangeLabel: noun,
		sections: blind ? [] : sections,
		hidden: blind
	};
	const modeOptions = ctx.sealSide ? [] : gameModeOptionsView().rows;
	const difficultyChoices = (ctx.sealSide ? [] : difficultyCardsFor(scenario)).filter((card) => card.id !== "extreme").map((card) => ({
		id: card.id,
		name: card.name,
		description: card.description,
		action: `civil:difficulty:${card.id}`,
		selected: draft.difficulty === card.id
	}));
	const expertNoteText = draft.difficulty === "expert" ? expertNote() : null;
	const difficultyNote = t(draft.difficulty === "expert" ? "civilWar.diffExpert" : "civilWar.diffStandard");
	const standardSet = setNameOf(ctx, ids(scenario.standardEncounterSetIds)[0] ?? "");
	const expertSet = setNameOf(ctx, ids(scenario.expertEncounterSetIds)[0] ?? "");
	const ownSetId = ids(scenario.encounterSetIds)[0] ?? "";
	const chosenNames = chosenIds.map((id) => sets.find((s) => s.id === id)?.name ?? id);
	const leader = leaderChoices.find((l) => l.selected);
	const foe = foeWord(ctx.cards.get(scenario.villainCardId), { lang: artLanguageNow() });
	const buildWord = t(ready ? "civilWar.readyMade" : "civilWar.custom");
	const summary = [
		buildWord,
		leader?.openingStage ? t("civilWar.sumLeaderStage", {
			foe,
			leader: leaderName,
			stage: leader.openingStage
		}) : t("civilWar.sumLeader", {
			foe,
			leader: leaderName
		}),
		t("civilWar.sumSide", { side: sideName(offer, mySide) }),
		t("civilWar.sumStage", {
			n: 1,
			name: stage1
		}),
		t("civilWar.sumStage", {
			n: 2,
			name: blind ? t("civilWar.hiddenLower") : stage2
		}),
		t("civilWar.sumOwnSet", {
			leader: leaderName,
			set: setNameOf(ctx, ownSetId)
		}),
		t("civilWar.sumEncounter", { set: draft.difficulty === "expert" ? expertSet : standardSet }),
		t("civilWar.sumModular", { names: blind ? t("civilWar.nHidden", { count }) : chosenNames.join(", ") }),
		t("civilWar.sumDifficulty", { difficulty: difficultyNote })
	];
	const canStart = problems.length === 0 && count >= range.min && count <= range.max;
	const done = [
		true,
		true,
		!offer.mainSchemeStages.problem,
		!offer.modularSetCount.problem && count >= range.min && count <= range.max && problems.length === 0,
		canStart
	];
	const lines = [
		sideName(offer, mySide),
		leaderName,
		blind ? t("civilWar.railStagesHidden", { stage1 }) : `${stage1}, ${stage2}`,
		blind ? t("civilWar.railSetsHidden", { count }) : tPlural("tableSetup.sets", count),
		buildWord
	];
	const stageRowsFirst = stageRows[0];
	const stageRowsSecond = stageRows[1];
	const stageEntry = (row, number, name, hidden) => ({
		label: t("civilWar.stageN", { n: number }),
		name: hidden ? t("civilWar.hidden") : name,
		face: hidden ? null : row?.options.find((o) => o.selected)?.face ?? null,
		hidden
	});
	const summaryArt = {
		leader: {
			scenarioId: draft.scenarioId,
			cardId: scenario.villainCardId,
			name: leaderName
		},
		stages: [stageEntry(stageRowsFirst, 1, stage1, false), stageEntry(stageRowsSecond, 2, stage2, blind)],
		setsHidden: blind,
		sets: blind ? [] : chosenIds.map((id) => ({
			id,
			name: sets.find((x) => x.id === id)?.name ?? id,
			faces: setFacesOf(bySet.get(id) ?? [], 1)
		})),
		setCount: count
	};
	const titles = stepTitles();
	const steps = Array.from({ length: 5 }, (_, i) => {
		const n = i + 1;
		return {
			step: n,
			action: `civil:step:${n}`,
			title: titles[i],
			line: lines[i],
			complete: done[i],
			active: n === step,
			incompleteLabel: t("civilWar.incomplete"),
			phoneTitle: t("civilWar.stepTitle", {
				n,
				title: titles[i]
			})
		};
	});
	const stepControls = step === 1 ? sideChoices.map((s) => s.action) : step === 2 ? leaderChoices.map((l) => l.action) : step === 3 ? stageRows.flatMap((r) => r.options.map((o) => o.action)) : step === 4 ? modular.sections.flatMap((s) => s.key === "otherSide" ? ["civil:other-side", ...expanded ? s.tiles.map((t) => t.action) : []] : s.tiles.map((t) => t.action)) : [...difficultyChoices.map((d) => d.action), ...modeOptions.map((m) => `civil:mode:${m.id}`)];
	const pins = ctx.pins ?? {};
	const rollCount = pins.modularCount ?? 4;
	const randomPins = [
		{
			action: "civil:lock:side",
			label: t(pins.side ? "civilWar.randomKeepsSide" : "civilWar.randomChangesSide"),
			on: !!pins.side
		},
		{
			action: "civil:lock:leader",
			label: t(pins.leader ? "civilWar.randomKeepsLeader" : "civilWar.randomChangesLeader"),
			on: !!pins.leader
		},
		{
			action: `civil:count:${rollCount === 3 ? 4 : 3}`,
			label: tPlural("civilWar.randomDraws", rollCount),
			on: rollCount === 3
		}
	];
	const focusOrder = [
		...steps.map((s) => s.action),
		...stepControls,
		...step === 5 ? randomPins.map((p) => p.action) : [],
		"civil:random",
		"civil:random-blind",
		...blind ? ["civil:blind:show"] : [],
		...step === 5 ? ["civil:preconstructed"] : [],
		"civil:back",
		"civil:start"
	];
	return {
		title: BUILDER_TITLE(),
		words: builderWords(),
		step,
		steps,
		sideChoices,
		leaderChoices,
		expertNote: expertNoteText,
		stageRows,
		stageSummary,
		modular,
		modeOptions,
		difficulty: draft.difficulty,
		difficultyChoices,
		blind,
		seal: ctx.sealSide ? { side: ctx.sealSide } : null,
		randomPins,
		isPreconstructed: ready,
		preconstructedEnabled: !ready,
		preconstructedLabel: t("deckBuilder.precon"),
		summary,
		summaryArt,
		problems,
		canStart,
		startProblem: problems[0] ?? null,
		statusLine: ctx.status ?? null,
		focusOrder,
		layout: {
			step,
			leaderCount: leaderChoices.length,
			sideLeaderCount: Math.max(2, ...sideChoices.map((s) => s.leaders.length)),
			stageOptionCount: Math.max(4, ...stageRows.map((r) => r.options.length)),
			setCounts: {
				side: ownTiles.length,
				other: neutralTiles.length,
				otherSide: otherTiles.length
			},
			otherSideExpanded: expanded,
			extraSets: ctx.extraSets ?? 0
		}
	};
}
var unchanged = (draft, status = null) => ({
	draft,
	status
});
/** Restores the current leader's ready-made stages and sets (keeps blind and everything off the builder). */
function resetToReadyMade(draft) {
	const recommended = offerOf(draft).mainSchemeStages?.recommended ?? [];
	let next = setModularSetIds(draft, null);
	recommended.forEach((id, i) => {
		next = setMainSchemeStage(next, i + 1, id);
	});
	return next;
}
/** "Customize this scenario": the draft on that leader exactly as printed; the review step. */
function openBuilderOn(draft, scenarioId) {
	return {
		draft: resetToReadyMade(setCivilWarBlind(setScenario(draft, void 0, scenarioId), false)),
		step: 5
	};
}
/** "Build your own": the first leader of the first side, as printed, starting at the side step. */
function openBuilderBuildYourOwn(draft, offer) {
	const first = offer.sides?.[0]?.leaders[0]?.scenarioId;
	if (!first) return {
		draft,
		step: 1
	};
	return {
		draft: resetToReadyMade(setCivilWarBlind(setScenario(draft, void 0, first), false)),
		step: 1
	};
}
function changeLeader(draft, ctx, scenarioId, preface) {
	if (scenarioId === draft.scenarioId) return unchanged(draft);
	const wasCustom = !isReadyMade(draft, ctx.offer ?? offerOf(draft));
	const next = resetToReadyMade(setScenario(draft, void 0, scenarioId));
	const name = leaderNameOf(offerOf(next), scenarioId);
	return {
		draft: next,
		status: wasCustom ? `${preface}${t("civilWar.picksReset", { name })}` : null
	};
}
/** Applies one action string. Unknown or refused actions return the same draft object. */
function applyBuilderAction(draft, action, ctx) {
	const result = applyAction(draft, action, ctx);
	const was = draft.civilWar;
	const now = result.draft.civilWar;
	if (!was?.random || !now?.random || action.startsWith("civil:random")) return result;
	return result.draft.scenarioId === draft.scenarioId && now.stageIds.join() === was.stageIds.join() && (result.draft.modularSetIds ?? []).join() === (draft.modularSetIds ?? []).join() ? result : {
		...result,
		draft: {
			...result.draft,
			civilWar: {
				stageIds: now.stageIds,
				blind: now.blind
			}
		}
	};
}
function applyAction(draft, action, ctx) {
	const offer = offerOf(draft);
	const [prefix, kind, first, second] = action.split(":");
	if (prefix !== "civil" || !draft.civilWar || !offer.mainSchemeStages) return unchanged(draft);
	switch (kind) {
		case "step": {
			const n = Number(first);
			return n >= 1 && n <= 5 ? {
				draft,
				status: null,
				effect: {
					kind: "step",
					step: n
				}
			} : unchanged(draft);
		}
		case "other-side": return {
			draft,
			status: null,
			effect: { kind: "toggleOtherSide" }
		};
		case "back": return {
			draft,
			status: null,
			effect: { kind: "back" }
		};
		case "start": return {
			draft,
			status: null,
			effect: { kind: "start" }
		};
		case "side": {
			const target = offer.sides?.find((s) => s.side === first && (!ctx.sealSide || s.side === ctx.sealSide));
			if (!target || sideOfLeader(offer, draft.scenarioId) === first) return unchanged(draft);
			const leader = target.leaders[0];
			return leader ? changeLeader(draft, ctx, leader.scenarioId, t("civilWar.changedTo", { name: target.name })) : unchanged(draft);
		}
		case "leader": {
			const mySide = offer.sides?.find((s) => s.leaders.some((l) => l.scenarioId === draft.scenarioId));
			if (!first || !mySide?.leaders.some((l) => l.scenarioId === first)) return unchanged(draft);
			return changeLeader(draft, ctx, first, "");
		}
		case "stage": {
			const number = Number(first);
			const row = offer.mainSchemeStages.stages.find((s) => s.stageNumber === number);
			if (!row || !row.options.some((o) => o.printedCardId === second)) return unchanged(draft);
			return unchanged(setMainSchemeStage(draft, number, second));
		}
		case "set": {
			const listed = offer.modularSets?.find((s) => s.id === first);
			if (!listed || !listed.ok) return unchanged(draft);
			const chosen = effectiveSetIds(draft, offer);
			if (ctx.sealSide && listed.side === null && !chosen.includes(listed.id)) return unchanged(draft);
			if (chosen.includes(listed.id)) return unchanged(setModularSetIds(draft, chosen.filter((x) => x !== listed.id)));
			if (modularAtMaxReason({
				min: offer.modularSetCount.min,
				max: offer.modularSetCount.max
			}, chosen.length)) return unchanged(draft);
			return unchanged(setModularSetIds(draft, [...chosen, listed.id]));
		}
		case "difficulty": return first === "standard" || first === "expert" ? unchanged(setDifficulty(draft, first)) : unchanged(draft);
		case "mode": {
			const result = selectMode(draft, first === "competitive" ? "competitive" : "cooperative");
			return result.ok ? unchanged(result.draft) : unchanged(result.draft, result.message);
		}
		case "preconstructed": return isReadyMade(draft, offer) ? unchanged(draft) : unchanged(resetToReadyMade(draft));
		case "blind": return unchanged(setCivilWarBlind(draft, first !== "show"));
		case "lock": {
			const key = first === "side" ? "side" : first === "leader" ? "leader" : null;
			if (!key) return unchanged(draft);
			return {
				draft,
				status: null,
				effect: {
					kind: "pins",
					pins: {
						...ctx.pins,
						[key]: !ctx.pins?.[key]
					}
				}
			};
		}
		case "count": {
			const n = Number(first);
			return n === 3 || n === 4 ? {
				draft,
				status: null,
				effect: {
					kind: "pins",
					pins: {
						...ctx.pins,
						modularCount: n
					}
				}
			} : unchanged(draft);
		}
		case "random":
		case "random-blind": {
			const blind = kind === "random-blind";
			const mySide = sideOfLeader(offer, draft.scenarioId);
			const request = {
				seed: draft.seed,
				...ctx.pins?.side && mySide ? { side: mySide } : {},
				...ctx.pins?.leader ? { leaderId: draft.scenarioId } : {},
				...ctx.pins?.modularCount !== void 0 ? { modularCount: ctx.pins.modularCount } : {}
			};
			if (!ctx.random) return {
				draft,
				status: null,
				effect: {
					kind: "random",
					blind,
					request
				}
			};
			let picks;
			try {
				picks = ctx.random(request);
			} catch (error) {
				return unchanged(draft, error instanceof Error ? error.message : String(error));
			}
			let next = picks.leaderId === draft.scenarioId ? draft : setScenario(draft, void 0, picks.leaderId);
			next = setModularSetIds(next, picks.modularSetIds);
			picks.stageIds.forEach((id, i) => {
				next = setMainSchemeStage(next, i + 1, id);
			});
			next = setCivilWarBlind({
				...next,
				seed: draft.seed + 1
			}, blind);
			if (next.civilWar) next = {
				...next,
				civilWar: {
					...next.civilWar,
					random: true
				}
			};
			return {
				draft: next,
				status: null,
				effect: {
					kind: "random",
					blind,
					request
				}
			};
		}
		default: return unchanged(draft);
	}
}
/**
* The offer's words for an action the view shows disabled, for the status line when the player taps it or moves focus
* onto it (a keyboard or pad user reads the reason this way): a disabled set tile's reason, a disabled game mode's
* reason, or Start's problem. Null for anything enabled.
*/
function refusalOf(view, action) {
	if (action === "civil:start") return view.canStart ? null : view.startProblem;
	if (action.startsWith("civil:set:")) {
		const tile = view.modular.sections.flatMap((s) => s.tiles).find((t) => t.action === action);
		return tile && !tile.enabled ? tile.disabledReason ?? null : null;
	}
	if (action.startsWith("civil:mode:")) {
		const row = view.modeOptions.find((m) => `civil:mode:${m.id}` === action);
		return row && !row.enabled ? row.reason ?? null : null;
	}
	return null;
}
/**
* The status line when no notice is up: the engine's problem while Start is refused, else the one plain sentence that
* reads the whole scenario ("Iron Man, Cut Off Support then Negative Zone Prison, 4 modular sets (3 or 4 allowed).").
*/
function defaultStatusOf(view) {
	if (view.startProblem) return view.startProblem;
	const leader = view.leaderChoices.find((l) => l.selected)?.name ?? "";
	const pickOf = (row) => row.options.find((o) => o.selected)?.name ?? "";
	const [row1, row2] = view.stageRows;
	const schemes = view.blind || !row1 || !row2 ? t("civilWar.schemesHidden") : t("civilWar.schemesPair", {
		first: pickOf(row1),
		second: pickOf(row2)
	});
	const chosen = view.modular.chosen;
	const sets = view.blind ? t("civilWar.statusSetsHidden", { count: chosen }) : view.modular.allowed ? tPlural("civilWar.statusSetsAllowed", chosen, { allowed: view.modular.allowed }) : tPlural("civilWar.statusSets", chosen);
	return t("civilWar.statusLine", {
		leader,
		schemes,
		sets
	});
}
/** The builder's small words, in the player's language (read once per view). */
function builderWords() {
	return {
		random: t("tableSetup.random"),
		randomBlind: t("civilWar.randomBlind"),
		showMe: t("civilWar.showMe"),
		start: t("civilWar.continue"),
		chooseStage: t("civilWar.chooseStage"),
		stageHidden: t("civilWar.sumStage", {
			n: 2,
			name: t("civilWar.hiddenLower")
		}),
		stageHiddenSentence: t("civilWar.stageHiddenSentence"),
		readCard: t("civilWar.readCard"),
		recommended: t("civilWar.recommended"),
		incomplete: t("civilWar.incomplete"),
		hidden: t("civilWar.hidden")
	};
}
export { openBuilderBuildYourOwn as a, setSheetFor as c, difficultyCardsFor as d, gameSummaryRowsOf as f, whatsInThereRowsOf as h, effectiveSetIds as i, blindWhatsInThereRows as l, tableSetupPreviewOf as m, builderViewOf as n, openBuilderOn as o, nemesisStandbyOf as p, defaultStatusOf as r, refusalOf as s, applyBuilderAction as t, compositionRowsOf as u };
