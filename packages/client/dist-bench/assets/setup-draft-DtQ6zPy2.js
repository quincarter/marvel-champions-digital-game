import { Tc as setAsideModularSetCountFor, Vc as encounterSetId, wc as modularSetCountRangeOf } from "./src-CjKF1qqL.js";
import "./src-DScCXzM6.js";
import { t as EMPTY_ROSTER_FILTER } from "./roster-filter-f09bs0Cg.js";
import { h as modularPickCountProblem } from "./setup-B2CYFpGG.js";
import { c as horsemanSidesOffer, d as playableScenarioOffer, g as scenarioWithVillain, h as RANDOM_VILLAIN, u as packScenarioOffer } from "./scenario-options-ieT5nTSj.js";
import { r as rollSeed } from "./seed-DO1nJUFA.js";
import { b as isPackEncounterSet, i as POOL_ENCOUNTER_SETS, m as currentEncounterSets, v as currentScenarios, x as isPackScenario } from "./pool-H7vPnMc2.js";
import { a as extraSetIsOffered, c as modularExclusionReason, i as RECOMMENDED_GROUP_ID, n as EXTRAS_GROUP_ID, o as modularCandidatesFor, r as POOL_GROUP_ID, s as MODULAR_SET_EXCLUSIONS, t as ALL_OPEN } from "./modular-candidates-DWf_q8w5.js";
import { r as customBadge } from "./custom-content-DgIElML9.js";
// src/view/play-mode-options.ts
var ROMAN = [
	"0",
	"I",
	"II",
	"III",
	"IV",
	"V"
];
var romanOf = (stage) => ROMAN[Number(stage)] ?? stage;
/** The modes fields a choice adds to a `PlayModes`: nothing when both are off. */
function modesOfChoice(choice) {
	return {
		...choice.heroicLevel ? { heroic: choice.heroicLevel } : {},
		...choice.skirmish ? { skirmish: choice.skirmish } : {}
	};
}
/** A skirmish choice the offer still allows: off where it has none, the first version where the chosen one left. */
function reconcileSkirmish(skirmish, offer) {
	if (!skirmish || !offer) return null;
	if (offer.printed) return {};
	const version = skirmish.villainVersion;
	return { villainVersion: version !== void 0 && offer.versions.includes(version) ? version : offer.versions[0] };
}
function heroicRow(level) {
	return {
		id: "heroic",
		name: "Heroic level",
		meta: level > 0 ? `${level} extra encounter card${level === 1 ? "" : "s"} each` : "Off",
		span: 1,
		active: level > 0,
		help: "Heroic mode: X extra encounter cards to each player in every villain phase. It does not add the Expert set.",
		control: {
			kind: "stepper",
			down: {
				action: "heroic:down",
				label: "−",
				selected: false,
				enabled: level > 0
			},
			up: {
				action: "heroic:up",
				label: "+",
				selected: false,
				enabled: level < 4
			},
			valueLabel: level > 0 ? String(level) : "Off"
		}
	};
}
function skirmishRow(skirmish, offer) {
	const help = "Skirmish mode shortens the game: play one version of the villain and remove the others.";
	if (offer.printed) return {
		id: "skirmish",
		name: "Skirmish",
		meta: skirmish ? "On · the scenario's own skirmish rule" : "Off",
		span: 1,
		active: Boolean(skirmish),
		help: `${help} This scenario's rulebook prints its own skirmish rule.`,
		control: {
			kind: "toggle",
			action: "skirmish:toggle"
		}
	};
	const version = skirmish?.villainVersion;
	return {
		id: "skirmish",
		name: "Skirmish",
		meta: version !== void 0 ? `Only stage ${romanOf(version)}` : "Off",
		span: 1,
		active: version !== void 0,
		help,
		control: {
			kind: "groups",
			groups: [{
				label: null,
				chips: [{
					action: "skirmish:off",
					label: "Off",
					selected: version === void 0,
					enabled: true
				}, ...offer.versions.map((stage) => ({
					action: `skirmish:${stage}`,
					label: romanOf(stage),
					selected: version === stage,
					enabled: true
				}))]
			}]
		}
	};
}
/** The Heroic row, and the Skirmish row where the scenario offers it. */
function playModeRows(choice, offer) {
	return [heroicRow(choice.heroicLevel ?? 0), ...offer ? [skirmishRow(choice.skirmish, offer)] : []];
}
/** Applies a `heroic:` or `skirmish:` action; anything else, or an action the offer does not list, changes nothing. */
function applyPlayModeOption(choice, action, offer) {
	const [kind, value] = action.split(":");
	if (kind === "heroic") {
		const level = (choice.heroicLevel ?? 0) + (value === "up" ? 1 : -1);
		return {
			...choice,
			heroicLevel: Math.min(Math.max(0, level), 4)
		};
	}
	if (kind !== "skirmish" || !offer) return choice;
	if (value === "toggle") return offer.printed ? {
		...choice,
		skirmish: choice.skirmish ? null : {}
	} : choice;
	if (value === "off") return {
		...choice,
		skirmish: null
	};
	return offer.versions.includes(value ?? "") ? {
		...choice,
		skirmish: { villainVersion: value }
	} : choice;
}
// src/view/modular-summary.ts
/**
* What a scenario says about its modular sets in words (MojoMania, docs/phase7-wave6.md §3.63): a scenario with a
* `modularSetPool` draws its genre sets at random, and Mojo sets some aside instead of shuffling any in. Its
* `recommendedModularSetIds` is the whole pool, so naming the first of them ("Crime") says nothing true. Pure text
* over `Scenario`'s own counts: no rules here, the engine's setup decides what really happens.
*/
var plural = (n, noun) => `${n} ${noun}${n === 1 ? "" : "s"}`;
/**
* A scenario whose modular picks are sets it sets aside and shuffles none in at the start (Mojo): the table's picks on
* Table setup are the set-aside sets, and 1B brings one of them in at setup, chosen at random (the card says so, and the
* engine draws it from the game's seed), so the pick order means nothing.
*/
function modularPicksAreSetAside(scenario) {
	return scenario.modularSetPool !== void 0 && (scenario.modularSetCount ?? 1) === 0 && setAsideModularSetCountFor(scenario, 1) > 0;
}
/** A scenario that sets modular sets aside and shuffles none in at the start (Mojo): 1B brings one of them in at setup. */
var setAsideJoinsAtSetup = modularPicksAreSetAside;
/** A pooled scenario's modular sets as one phrase for Scenario select, null for every other scenario. */
function pooledModularSummary(scenario) {
	if (!scenario.modularSetPool) return null;
	const count = scenario.modularSetCount ?? 1;
	if (count > 0) return `${plural(count, "random genre set")}`;
	const aside = scenario.setAsideModularSetCount;
	if (aside === void 0) return "No modular sets";
	if (typeof aside === "number") return `${plural(aside, "genre set")} set aside`;
	return aside.perPlayer > 0 ? `${plural(aside.base, "genre set")} + ${aside.perPlayer} per hero set aside` : `${plural(aside.base, "genre set")} set aside`;
}
/**
* A pooled scenario's modular sets in a few words for a narrow cell (Scenario select's stat strip), null when the
* full `pooledModularSummary` already says it briefly or the scenario isn't pooled. The detail panel keeps the full wording.
*/
function pooledModularShortSummary(scenario) {
	if (!scenario.modularSetPool) return null;
	if ((scenario.modularSetCount ?? 1) > 0) return pooledModularSummary(scenario);
	return scenario.setAsideModularSetCount === void 0 ? "No modular sets" : "Genre sets set aside";
}
/**
* Table setup's Modular sets header, right side. A plain scenario: "1 required · 1 chosen". A pooled scenario says
* how many sets the table picks (Mojo: its set-aside count for this table's size, one of which joins at random) and
* where the picks stand: none is "random", a full pick is "chosen", anything between or past it says what is off.
*/
function modularHeaderRightLabel(scenario, requiredCount, playerCount, pickedCount, houseCount = null) {
	const required = `${requiredCount} required`;
	const count = scenario.modularSetCount ?? 1;
	if (scenario.modularSetPool && count === 0) {
		const aside = setAsideModularSetCountFor(scenario, Math.max(1, playerCount));
		if (aside === 0) return `${required} · none used`;
		const joins = modularPicksAreSetAside(scenario) ? "one joins at random at setup" : "none shuffled in";
		if (pickedCount === 0) return `${required} · ${aside} set aside at random · ${joins}`;
		if (pickedCount === aside) return `${required} · ${aside} set aside, chosen · ${joins}`;
		return `${required} · ${pickedCount} chosen, ${aside} needed or pick Random`;
	}
	if (scenario.modularSetPool) {
		if (pickedCount === 0) return `${required} · ${count} random`;
		if (pickedCount === count) return `${required} · ${count} chosen`;
		return `${required} · ${pickedCount} of ${count} chosen, or pick Random`;
	}
	if (pickedCount < count) return `${required} · ${pickedCount} of ${count} chosen`;
	const chosen = `${required} · ${count} chosen`;
	if (houseCount === null) return chosen;
	return houseCount === 0 ? `${chosen} · house rule: add more` : `${chosen} + ${houseCount} extra (house rule)`;
}
/** The "Encounter deck N cards" summary value: Mojo's deck grows at setup when 1B shuffles a set-aside set in. */
function encounterDeckSizeText(scenario, size) {
	return setAsideJoinsAtSetup(scenario) ? `${size} cards + 1 set` : `${size} cards`;
}
// src/view/house-modular-sets.ts
/**
* Does the rule apply to this scenario? Not to a scenario that draws its sets from a pool (MojoMania) or sets them aside
* (Mojo, The Hood), whose picks are not a count of sets shuffled in, nor to a Civil War leader's 3-or-4 range, which has
* its own builder.
*/
function houseModularAllowed(scenario) {
	return scenario.modularSetPool === void 0 && scenario.modularSetCountRange === void 0 && !modularPicksAreSetAside(scenario) && scenario.setAsideModularSetCount === void 0;
}
/** The draft's sets beyond the scenario's count. */
var houseModularSetIdsOf = (draft) => draft.houseModularSetIds ?? [];
/** `draft` with `setId` added to the sets beyond the count, or taken out when it is there. */
function toggleHouseModularSet(draft, setId) {
	const current = houseModularSetIdsOf(draft);
	return withHouseModularSetIds(draft, current.includes(setId) ? current.filter((id) => id !== setId) : [...current, setId]);
}
/** `draft` with exactly these sets beyond the count; none leaves the field off, so a draft that never had it keeps its shape. */
function withHouseModularSetIds(draft, ids) {
	if (ids.length > 0) return {
		...draft,
		houseModularSetIds: ids
	};
	const { houseModularSetIds: _none, ...rest } = draft;
	return rest;
}
// src/view/modular-sets.ts
/** The handful of encounter-card types a modular/required set is actually built from, each with a plural label a card can carry ("7 CARDS · SIDE SCHEMES"). Any other/mixed dominant type (or a set with no cards in this pool) omits the descriptor rather than guessing — PLAN.md's "don't invent copy". */
var SET_TYPE_LABELS = {
	minion: "Minions",
	side_scheme: "Side schemes",
	treachery: "Treacheries",
	attachment: "Attachments",
	environment: "Environment",
	obligation: "Obligations"
};
/** Every card belonging to encounter set `setId`, in `cardsById`'s pool. */
function cardsInSet(setId, cardsById) {
	return [...cardsById.values()].filter((card) => "encounterSetIds" in card && card.encounterSetIds.includes(setId));
}
/** The set's real printed card count (`quantityInSet` summed, not "one row per unique card"). */
function cardCountForSet(setId, cardsById) {
	return cardsInSet(setId, cardsById).reduce((sum, card) => sum + card.quantityInSet, 0);
}
/** The set's dominant printed card type, worded for the card's own label line — null when the set has no cards in this pool, or its most common type isn't one `SET_TYPE_LABELS` names. */
function descriptorForSet(setId, cardsById) {
	const counts = /* @__PURE__ */ new Map();
	for (const card of cardsInSet(setId, cardsById)) counts.set(card.type, (counts.get(card.type) ?? 0) + card.quantityInSet);
	let best = null;
	let bestCount = 0;
	for (const [type, count] of counts) if (count > bestCount) {
		best = type;
		bestCount = count;
	}
	return best ? SET_TYPE_LABELS[best] ?? null : null;
}
/** The "Random" chip's id: a pooled scenario's way to say "draw the sets at random" (clears the picks). */
var RANDOM_MODULAR_OPTION_ID = "random";
/** `scenario.encounterSetIds` — the villain's own set(s), always shuffled in, never a modular pick — with the same real counts/descriptor the candidate cards carry, so the section can draw them side by side without a second data shape. */
function requiredEncounterSetsFor(scenario, cardsById) {
	const setsById = new Map(currentEncounterSets().map((set) => [set.id, set.name]));
	return scenario.encounterSetIds.map((id) => ({
		id,
		name: setsById.get(id) ?? id,
		cardCount: cardCountForSet(id, cardsById),
		descriptor: descriptorForSet(id, cardsById)
	}));
}
/** The draft's modular set(s) in effect right now: its own choice, or the scenario's recommendation when the draft hasn't overridden it (matches `coreScenario`/`wave1Scenario`'s own default). */
function effectiveModularSetIds(draft, scenario) {
	if (modularPicksAreSetAside(scenario)) return draft.setAsideModularSetIds ?? [];
	if (scenario.modularSetPool) return draft.modularSetIds ?? [];
	return draft.modularSetIds ?? scenario.recommendedModularSetIds;
}
/** How many sets the table picks on the picker: the scenario's modular count, or Mojo's 1 + 1 per hero set aside. */
function modularPickCountFor(scenario, playerCount) {
	if (modularPicksAreSetAside(scenario)) return setAsideModularSetCountFor(scenario, Math.max(1, playerCount));
	return scenario.modularSetCount ?? 1;
}
/** The pick range for `scenario`; a fixed-count scenario (everything but Civil War) is `{ n, n }`, as `modularPickCountFor`. */
function modularPickRangeFor(scenario, playerCount) {
	if (modularPicksAreSetAside(scenario)) {
		const n = modularPickCountFor(scenario, playerCount);
		return {
			min: n,
			max: n
		};
	}
	const range = modularSetCountRangeOf(scenario);
	return {
		min: range.min,
		max: range.max
	};
}
var COUNT_WORDS = {
	1: "One",
	2: "Two",
	3: "Three",
	4: "Four",
	5: "Five",
	6: "Six"
};
/** Why an unchosen tile is disabled once a range is full: "Four is the most (MC56 p. 4)". Null below the maximum or for a fixed count. */
function modularAtMaxReason(range, picked) {
	if (range.min === range.max || picked < range.max) return null;
	return `${COUNT_WORDS[range.max] ?? String(range.max)} is the most (MC56 p. 4)`;
}
/** What the picker says about the count: how many are chosen, how many more are needed or allowed. */
function modularPickStatus(scenario, picked, playerCount) {
	const range = modularPickRangeFor(scenario, playerCount);
	const noun = (n) => `${n} set${n === 1 ? "" : "s"}`;
	const rangeLabel = range.min === range.max ? noun(range.max) : `${range.min} or ${range.max} sets`;
	const lead = range.min === range.max ? noun(range.max) : `${range.min} to ${range.max} sets`;
	const needed = Math.max(0, range.min - picked);
	const allowedMore = Math.max(0, range.max - picked);
	return {
		rangeLabel,
		line: `${lead}. Chosen: ${picked}.`,
		needed,
		allowedMore,
		hint: needed > 0 ? `Pick ${needed} more` : allowedMore > 0 ? `Room for ${allowedMore} more` : null,
		problem: modularPicksAreSetAside(scenario) ? null : modularPickCountProblem(scenario, picked)
	};
}
/**
* Why "Deal it out" waits on the modular picks ("Pick 1 more modular set to deal it out"), or null when the picks make a
* game. Deselecting a chosen set leaves the draft short of the scenario's count, and the game builder refuses a short
* pick, so Table setup draws no preview and holds the deal until the count is back (#161). A pooled scenario never
* waits: a half-made pick there is not sent (`toSessionConfig`), so its sets come at random.
*/
function modularDealBlockOf(draft, scenario, playerCount = draft.seats.length) {
	if (scenario.modularSetPool) return null;
	const status = modularPickStatus(scenario, effectiveModularSetIds(draft, scenario).length, playerCount);
	if (status.problem === null) return null;
	if (status.needed === 0) return status.problem;
	return `Pick ${status.needed} more modular set${status.needed === 1 ? "" : "s"} to deal it out`;
}
/** Every candidate, with its display name, real card count/descriptor, and whether it's currently chosen. Listed group by group. */
function modularSetOptionsFor(draft, scenario, cardsById, context = {}) {
	const scope = context.scope ?? ALL_OPEN;
	const exclusions = context.exclusions ?? MODULAR_SET_EXCLUSIONS;
	const base = new Set(effectiveModularSetIds(draft, scenario));
	const allowMore = context.allowMore === true && houseModularAllowed(scenario);
	const houseIds = allowMore ? houseModularSetIdsOf(draft) : [];
	const chosen = /* @__PURE__ */ new Set([...base, ...houseIds]);
	const encounterSets = context.encounterSets ?? currentEncounterSets();
	const setsById = new Map(encounterSets.map((set) => [set.id, set.name]));
	const scenarioId = scenario.id;
	const candidates = modularCandidatesFor(scenario, scope, encounterSets, context.campaign);
	const atMaxReason = allowMore ? null : modularAtMaxReason(modularPickRangeFor(scenario, draft.seats.length), candidates.filter((c) => chosen.has(c.id)).length);
	const asOption = (c, index) => ({
		kind: "set",
		id: c.id,
		name: setsById.get(c.id) ?? c.id,
		selected: chosen.has(c.id),
		...houseIds.includes(c.id) ? { house: true } : {},
		recommended: c.recommended,
		cardCount: cardCountForSet(c.id, cardsById),
		descriptor: isPackEncounterSet(c.id) ? [customBadge(), descriptorForSet(c.id, cardsById)].filter((part) => part !== null).join(" · ") : descriptorForSet(c.id, cardsById),
		groupId: c.groupId,
		groupLabel: index === 0 || candidates[index - 1].groupId !== c.groupId ? c.groupLabel : null,
		disabledReason: c.disabledReason ?? modularExclusionReason(scenarioId, c.id, exclusions) ?? (chosen.has(c.id) ? null : atMaxReason)
	});
	const firstGroupId = candidates[0]?.groupId ?? "recommended";
	const firstGroupEnd = candidates.findIndex((c) => c.groupId !== firstGroupId);
	const split = firstGroupEnd === -1 ? candidates.length : firstGroupEnd;
	const sets = candidates.slice(0, split).map(asOption);
	if (scenario.modularSetPool && modularPickCountFor(scenario, draft.seats.length) > 0) sets.push({
		kind: "random",
		id: RANDOM_MODULAR_OPTION_ID,
		name: "Random",
		selected: chosen.size === 0,
		recommended: false,
		cardCount: 0,
		descriptor: null,
		groupId: firstGroupId === "pool" ? POOL_GROUP_ID : RECOMMENDED_GROUP_ID,
		groupLabel: null,
		disabledReason: null
	});
	let firstExtra = true;
	for (const set of isPackScenario(scenarioId) ? [] : POOL_ENCOUNTER_SETS) {
		if (!set.extraModular || !extraSetIsOffered(set, scope)) continue;
		sets.push({
			kind: "extra",
			id: set.id,
			name: set.name,
			selected: draft.extraModularSetIds.includes(set.id),
			recommended: false,
			cardCount: cardCountForSet(set.id, cardsById) || 1,
			descriptor: null,
			groupId: EXTRAS_GROUP_ID,
			groupLabel: firstExtra ? "Extras" : null,
			disabledReason: modularExclusionReason(scenarioId, set.id, exclusions)
		});
		firstExtra = false;
	}
	sets.push(...candidates.slice(split).map((c, i) => asOption(c, split + i)));
	return sets;
}
/**
* The grid's sections, in draw order: the required sets (no label) when there are any, then one section per run of
* options sharing a group, labeled with the group's name and its tile count ("Wave 1 · 12"). Both the wide grid and
* the phone list read their structure from here. A group's tiles are contiguous in `options` by construction.
*/
function modularSectionsFor(requiredCount, options) {
	const sections = [];
	if (requiredCount > 0) sections.push({
		id: "required",
		label: null,
		itemCount: requiredCount
	});
	for (const option of options) {
		const last = sections[sections.length - 1];
		if (last && last.id === option.groupId) {
			last.itemCount += 1;
			last.label ??= option.groupLabel;
		} else sections.push({
			id: option.groupId,
			label: option.groupLabel,
			itemCount: 1
		});
	}
	return sections.map((s) => s.label === null ? s : {
		...s,
		label: `${s.label} · ${s.itemCount}`
	});
}
/** The labeled groups of `options`, in order, with their tile and chosen counts (an unlabeled group has no row). */
function modularGroupsOf(options) {
	const groups = /* @__PURE__ */ new Map();
	for (const option of options) {
		const group = groups.get(option.groupId) ?? {
			label: null,
			count: 0,
			selectedCount: 0
		};
		group.label ??= option.groupLabel;
		group.count += 1;
		if (option.selected) group.selectedCount += 1;
		groups.set(option.groupId, group);
	}
	return [...groups].filter(([, g]) => g.label !== null).map(([id, g]) => ({
		id,
		label: g.label,
		count: g.count,
		selectedCount: g.selectedCount
	}));
}
/** Whether a group starts open on the phone: the recommended and extra groups always, any group holding a chosen set; the rest start folded so the page does not run to hundreds of rows. */
function groupStartsOpen(group) {
	return group.id === "recommended" || group.id === "extras" || group.selectedCount > 0;
}
/** The sets (not the Random or extra chips) among `options` that are chosen. */
var pickedSetCount = (options) => options.filter((o) => o.kind === "set" && o.selected && o.house !== true).length;
/** The sets among `options` chosen beyond the scenario's count (the house rule, #761). */
var houseSetCount = (options) => options.filter((o) => o.kind === "set" && o.house === true).length;
/** The uppercase label line a modular-set card draws under its name (D05: "REQUIRED BY KLAW · 8 CARDS", "CHOSEN · 7 CARDS · SIDE SCHEMES", "7 CARDS · MINION-HEAVY"). Plain text formatting over already-derived real data, not a rule — belongs beside the data it formats so a test can hold the exact wording once. */
function requiredCardLabel(villainName, cardCount) {
	return `Required by ${villainName} · ${cardCount} card${cardCount === 1 ? "" : "s"}`;
}
function modularCardLabel(option) {
	if (option.disabledReason) return option.disabledReason;
	if (option.kind === "random") return option.selected ? "Chosen · drawn when the game is dealt" : "Clears your picks";
	if (option.kind === "extra") return option.selected ? "Chosen · not counted" : "Optional · not counted";
	const base = option.selected ? `${option.house ? "Chosen · extra" : "Chosen"} · ${option.cardCount} card${option.cardCount === 1 ? "" : "s"}` : `${option.cardCount} card${option.cardCount === 1 ? "" : "s"}`;
	return option.descriptor ? `${base} · ${option.descriptor}` : base;
}
/**
* Toggles one set in or out of the draft's choice, capped at
* `scenario.modularSetCount` (absent = 1). A scenario that calls for zero
* modular sets (Breakout) never gains one from this — every toggle is a no-op.
*/
function toggleModularSet(draft, scenario, setId, playerCount = draft.seats.length, allowMore = false) {
	const write = modularPicksAreSetAside(scenario) ? setSetAsideModularSetIds : setModularSetIds;
	if (setId === "random") return scenario.modularSetPool ? write(draft, null) : draft;
	if (POOL_ENCOUNTER_SETS.some((set) => set.extraModular && set.id === setId)) {
		if (!draft.extraModularSetIds.includes(setId) && modularExclusionReason(scenario.id, setId) !== null) return draft;
		return toggleExtraModularSet(draft, setId);
	}
	const range = modularPickRangeFor(scenario, playerCount);
	const cap = range.max;
	const current = [...effectiveModularSetIds(draft, scenario)];
	const more = allowMore && houseModularAllowed(scenario);
	const house = houseModularSetIdsOf(draft);
	if (house.includes(setId)) return toggleHouseModularSet(draft, setId);
	if (!current.includes(setId)) {
		if (modularCandidatesFor(scenario).find((c) => c.id === setId)?.disabledReason !== void 0) return draft;
		if (range.min !== range.max && current.length >= cap) return draft;
	}
	if (!current.includes(setId) && modularExclusionReason(scenario.id, setId) !== null) return draft;
	if (current.includes(setId)) {
		const rest = current.filter((id) => id !== setId);
		if (more && house.length > 0) return write(withHouseModularSetIds(draft, house.slice(1)), [...rest, house[0]]);
		return write(draft, scenario.modularSetPool && rest.length === 0 ? null : rest);
	}
	if (more && current.length >= cap) return toggleHouseModularSet(draft, setId);
	if (cap <= 0) return draft;
	return write(draft, current.length >= cap ? [...current.slice(current.length - cap + 1), setId] : [...current, setId]);
}
// src/view/pack-set-aside.ts
/** The scenario's fixed set-aside count, for a pack scenario that sets modular sets aside; 0 otherwise. */
function packSetAsideCountOf(scenario, isPack) {
	const count = scenario?.setAsideModularSetCount;
	return isPack && typeof count === "number" && count > 0 ? count : 0;
}
/** The sets shuffled in this game: the draft's modular picks (or the recommendation) and any house sets. */
function shuffledInOf(draft, scenario) {
	return /* @__PURE__ */ new Set([...effectiveModularSetIds(draft, scenario), ...houseModularSetIdsOf(draft)]);
}
/** A whole pick of `count` distinct sets, none of them shuffled in. */
var usable = (ids, count, shuffled) => !!ids && ids.length === count && new Set(ids).size === count && !ids.some((id) => shuffled.has(id));
/** The set-aside sets in effect: the draft's, else the authors' recommendation, else null (the builder decides). */
function effectivePackSetAside(draft, scenario, count) {
	if (count === 0) return null;
	const shuffled = shuffledInOf(draft, scenario);
	const known = new Set(currentEncounterSets().map((set) => set.id));
	const own = draft.setAsideModularSetIds;
	if (usable(own, count, shuffled) && own.every((id) => known.has(id))) return own;
	const recommended = scenario.recommendedSetAsideModularSetIds ?? [];
	return usable(recommended, count, shuffled) ? recommended : null;
}
/**
* Every set a set-aside slot may step through, in order: the recommendation, then the modular picker's own candidates
* (none it lists disabled), leaving out the sets shuffled in.
*/
function packSetAsideCandidates(draft, scenario, scope = ALL_OPEN) {
	const shuffled = shuffledInOf(draft, scenario);
	const ids = [...scenario.recommendedSetAsideModularSetIds ?? [], ...modularCandidatesFor(scenario.modularSetCount === 0 ? {
		...scenario,
		modularSetCount: 1
	} : scenario, scope).filter((candidate) => candidate.disabledReason === void 0).map((candidate) => candidate.id)];
	return [...new Set(ids)].filter((id) => !shuffled.has(id));
}
/**
* The draft with slot `slot` stepped to the next (or previous) candidate that no other slot holds. With no pick in
* effect yet, the slots start from the first candidates.
*/
function stepPackSetAside(draft, scenario, count, slot, direction, scope = ALL_OPEN) {
	if (count === 0 || !Number.isInteger(slot) || slot < 0 || slot >= count) return draft;
	const candidates = packSetAsideCandidates(draft, scenario, scope);
	if (candidates.length < count) return draft;
	const effective = effectivePackSetAside(draft, scenario, count);
	const picks = [...effective ?? candidates.slice(0, count)];
	const step = direction === "next" ? 1 : candidates.length - 1;
	let at = effective ? candidates.indexOf(picks[slot]) : direction === "next" ? -1 : 0;
	if (at < 0 && effective) at = 0;
	for (let tries = 0; tries < candidates.length; tries++) {
		at = (at + step) % candidates.length;
		if (!picks.some((id, other) => other !== slot && id === candidates[at])) break;
	}
	picks[slot] = candidates[at];
	return {
		...draft,
		setAsideModularSetIds: picks
	};
}
// src/view/setup-options.ts
/**
* The optional setup choices Table setup offers for the scenario in the draft (docs/phase7-wave8.md section 4.1 Q1,
* Q9, Q10, Q12): which Standard and Expert encounter set to use, threat on Gene Pool, a side per Horseman, and the
* easier Apocalypse start, and each player's Protection Racket main scheme.
*
* **The client never decides what is offered.** `playableScenarioOffer` (`@mc/cards`) does, and is asked again after
* every change that can alter the answer (`offerOf`): the difficulty, the modular picks. This module turns the offer
* and the draft into plain rows a scene draws (`setupOptionRowsOf`) and applies one control's action to the draft
* (`applySetupOption`), refusing an action the offer does not list. `reconcileWithOffer` drops a stored choice that no
* longer applies, which is how a changed difficulty or modular pick clears a Gene Pool amount or an Expert set.
*
* The Standard and Expert set rows are folded into the difficulty row (`splitOptionRows`, owner decision 2026-10-08);
* their actions and focus order are unchanged.
*
* Every control is an action string (`standardSet:standard_iii`, `genePool:up`, `horseman:2:B`, `easierStart:toggle`):
* the scene hands the string back and never interprets it, and the focus order lists the same strings.
*/
/** What every scenario offers when it is not in the playable pool (a draft naming it never builds). */
var NO_OFFER = {
	difficultySets: {
		standard: [],
		expert: []
	},
	horsemanSides: null,
	skirmish: null,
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
/**
* The full mode set of a draft, or null when it says nothing `difficulty` does not (`SessionConfig.modes`: absent then,
* so a plain game's config is the same as it has always been).
*/
function draftModes(draft) {
	const added = modesOfChoice(draft);
	if (Object.keys(added).length === 0) return null;
	return {
		...draft.difficulty === "expert" ? { expert: true } : {},
		...added
	};
}
/** The offer for the draft's scenario under its difficulty, modes and modular picks; nothing is offered for an unknown id. */
function offerOf(draft) {
	const modes = draftModes(draft);
	try {
		return playableScenarioOffer(draft.scenarioId, {
			difficulty: draft.difficulty,
			...modes ? { modes } : {},
			...draft.modularSetIds ? { modularSetIds: draft.modularSetIds.filter((id) => !isPackEncounterSet(id)) } : {},
			...draft.houseModularSetIds?.length ? { houseModularSetIds: draft.houseModularSetIds.filter((id) => !isPackEncounterSet(id)) } : {},
			...draft.civilWar && draft.civilWar.stageIds.length > 0 ? { mainSchemeStageIds: draft.civilWar.stageIds } : {},
			...draft.villainId ? { villainSetId: draft.villainId } : {}
		});
	} catch {
		const pack = isPackScenario(draft.scenarioId) ? currentScenarios().find((scenario) => scenario.id === draft.scenarioId) : void 0;
		return pack ? packScenarioOffer(pack, {
			difficulty: draft.difficulty,
			...modes ? { modes } : {}
		}) : NO_OFFER;
	}
}
/** The Expert set only matters when the game is played on expert. */
var expertSetApplies = (draft) => draft.difficulty === "expert";
/** The sides the four Horsemen play: the player's own, else the difficulty's default. */
function effectiveHorsemanSides(draft, offer) {
	return draft.horsemanSides ?? offer.horsemanSides?.defaultSides ?? [];
}
/**
* `draft` with every setup choice the offer no longer lists put back to its default: a Standard or Expert set outside
* the alternatives, an Expert set off expert, a Gene Pool amount without the Infinites set, Horseman sides away from
* the Four Horsemen, the easier start off standard.
*/
function reconcileWithOffer(draft, offer = offerOf(draft)) {
	const chosen = draft.difficultySets;
	let difficultySets = null;
	if (chosen) {
		const standard = chosen.standard !== void 0 && offer.difficultySets.standard.includes(chosen.standard) ? chosen.standard : void 0;
		const expert = chosen.expert !== void 0 && expertSetApplies(draft) && offer.difficultySets.expert.includes(chosen.expert) ? chosen.expert : void 0;
		if (standard !== void 0 || expert !== void 0) difficultySets = {
			...standard !== void 0 ? { standard } : {},
			...expert !== void 0 ? { expert } : {}
		};
	}
	const genePool = offer.genePoolThreat;
	const civil = reconcileCivilWar(draft, offer);
	return {
		...draft,
		modularSetIds: civil.modularSetIds,
		civilWar: civil.civilWar,
		difficultySets,
		genePoolThreatPerPlayer: genePool ? Math.min(Math.max(0, draft.genePoolThreatPerPlayer), genePool.max) : 0,
		horsemanSides: offer.horsemanSides ? draft.horsemanSides : null,
		villainId: offer.villains && villainStepIds(offer.villains).includes(draft.villainId ?? "") ? draft.villainId : null,
		easierStart: offer.easierStart ? draft.easierStart : false,
		...draft.skirmish ? { skirmish: reconcileSkirmish(draft.skirmish, offer.skirmish) } : {},
		...draft.mainSchemePicks !== void 0 ? { mainSchemePicks: offer.mainSchemePicks ? draft.mainSchemePicks : null } : {}
	};
}
/**
* The Civil War half of `reconcileWithOffer`: a draft off a Civil War leader holds no picks; otherwise each stage pick the
* offer does not list for its stage number (the other side's stage) goes back to the recommended one, and a modular set
* the offer marks unusable for this leader (the other side's) is dropped, leaving `null` (the recommendation) when none
* is left. A count outside 3 to 4 is not dropped: it is the builder's work in progress, and the offer states the problem.
*/
function reconcileCivilWar(draft, offer) {
	const stages = offer.mainSchemeStages;
	if (!stages) return {
		civilWar: null,
		modularSetIds: draft.modularSetIds
	};
	const stageIds = stages.stages.map((stage, index) => {
		const picked = draft.civilWar?.stageIds[index];
		return stage.options.some((option) => option.printedCardId === picked) ? picked : stages.recommended[index];
	});
	let modularSetIds = draft.modularSetIds;
	if (modularSetIds && offer.modularSets) {
		const refused = new Set(offer.modularSets.filter((set) => !set.ok).map((set) => set.id));
		const kept = modularSetIds.filter((id) => !refused.has(id));
		if (kept.length !== modularSetIds.length) modularSetIds = kept.length > 0 ? kept : null;
	}
	return {
		civilWar: {
			stageIds,
			blind: draft.civilWar?.blind ?? false,
			...draft.civilWar?.random ? { random: true } : {}
		},
		modularSetIds
	};
}
/**
* The offer's own words for every Civil War pick it refuses in `draft` (the stage pair, and each chosen set that is the
* other side's), for the builder to show beside a pick `reconcileWithOffer` is about to drop. Empty when all are fine.
*/
function civilWarPickProblems(draft, offer = offerOf(draft)) {
	const problems = [];
	if (offer.mainSchemeStages?.problem) problems.push(offer.mainSchemeStages.problem);
	for (const set of offer.modularSets ?? []) if (!set.ok && set.problem && draft.modularSetIds?.includes(set.id)) problems.push(set.problem);
	return problems;
}
/** The label of a Standard or Expert alternative on a chip: the numeral after the classification ("Standard II" is "II"). */
function setChipLabel(setName) {
	const numeral = setName.replace(/^(standard|expert)\s*/i, "").trim();
	return numeral.length > 0 ? numeral : "I";
}
var DEFAULT_SET = "default";
/** Whether the draft has house rule `id` on. */
var houseRuleOn = (draft, id) => draft.houseRules?.includes(id) ?? false;
/**
* Every option card the draft's scenario offers, in the order they are drawn. `setNames` maps an encounter set id to
* its printed name (the pool's `POOL_ENCOUNTER_SETS`). `houseRules` are the installed house rules: one toggle each,
* after the scenario's own options, whatever the scenario.
*/
function setupOptionRowsOf(draft, setNames, offer = offerOf(draft), houseRules = [], scope = ALL_OPEN) {
	const rows = [];
	const setRow = (kind, alternatives, chosen) => {
		const chip = (id, label) => ({
			action: `${kind}Set:${id}`,
			label,
			selected: id === DEFAULT_SET ? chosen === void 0 : chosen === id,
			enabled: true
		});
		return {
			id: kind === "standard" ? "standardSet" : "expertSet",
			name: kind === "standard" ? "Standard set" : "Expert set",
			meta: "",
			span: 1,
			active: chosen !== void 0,
			help: kind === "standard" ? "Standard II or III may replace the Standard encounter set (The Hood insert, Alternative Sets)." : "Expert II may replace the Expert encounter set (The Hood insert, Alternative Sets).",
			control: {
				kind: "groups",
				groups: [{
					label: null,
					chips: [chip(DEFAULT_SET, "I"), ...alternatives.map((id) => chip(id, setChipLabel(setNames.get(id) ?? id)))]
				}]
			}
		};
	};
	if (offer.difficultySets.standard.length > 0) rows.push(setRow("standard", offer.difficultySets.standard, draft.difficultySets?.standard));
	if (expertSetApplies(draft) && offer.difficultySets.expert.length > 0) rows.push(setRow("expert", offer.difficultySets.expert, draft.difficultySets?.expert));
	rows.push(...playModeRows(draft, offer.skirmish));
	const genePool = offer.genePoolThreat;
	if (genePool) {
		const value = draft.genePoolThreatPerPlayer;
		rows.push({
			id: "genePool",
			name: "Gene Pool threat",
			meta: value > 0 ? `${value} per player` : "Off",
			span: 1,
			active: value > 0,
			help: `Infinites, Modular Difficulty: place 0 to ${genePool.max} threat per player on Gene Pool. The rulebook suggests ${genePool.recommended} for this difficulty.`,
			control: {
				kind: "stepper",
				down: {
					action: "genePool:down",
					label: "−",
					selected: false,
					enabled: value > 0
				},
				up: {
					action: "genePool:up",
					label: "+",
					selected: false,
					enabled: value < genePool.max
				},
				valueLabel: value > 0 ? String(value) : "Off"
			}
		});
	}
	if (offer.horsemanSides) {
		const sides = effectiveHorsemanSides(draft, offer);
		rows.push({
			id: "horsemanSides",
			name: "Horsemen's sides",
			meta: "",
			span: 2,
			active: draft.horsemanSides !== null,
			help: "Each Horseman plays side A (standard) or side B (expert). The sides follow the difficulty until you change one.",
			control: {
				kind: "groups",
				groups: offer.horsemanSides.villainNames.map((name, index) => ({
					label: name,
					chips: ["A", "B"].map((side) => ({
						action: `horseman:${index}:${side}`,
						label: side,
						selected: sides[index] === side,
						enabled: true
					}))
				}))
			}
		});
	}
	const villains = offer.villains;
	if (villains && villains.options.length > 1) {
		const chosen = villainChosenOf(draft, villains);
		const random = chosen === RANDOM_VILLAIN;
		const index = villains.options.findIndex((option) => option.id === chosen);
		const count = villains.options.length;
		const poolName = setNames.get(villains.options[0]?.villainSetId ?? "");
		const hidden = villains.chosenVillain === "setAside";
		const pickedName = villains.options[index]?.name ?? "";
		rows.push({
			id: "villain",
			name: "Villain",
			meta: random ? `${count} villains` : villains.keyedBy === "card" ? `House pick · ${index + 1} of ${count}` : `${index + 1} of ${count}`,
			span: 2,
			active: chosen !== villains.defaultId,
			help: villainHelp(villains),
			control: {
				kind: "stepper",
				down: {
					action: "villain:prev",
					label: "‹",
					selected: false,
					enabled: true
				},
				up: {
					action: "villain:next",
					label: "›",
					selected: false,
					enabled: true
				},
				valueLabel: random ? hidden ? "Random, kept set aside" : poolName ? `Random (${poolName})` : "Random" : hidden ? `${pickedName} (set aside)` : pickedName,
				wide: true
			}
		});
	}
	const schemes = offer.mainSchemePicks;
	if (schemes) {
		const seats = Math.max(1, draft.seats.length);
		effectiveMainSchemePicks(draft, schemes, seats).forEach((cardId, seat) => {
			const index = schemes.options.findIndex((option) => option.cardId === cardId);
			rows.push({
				id: `mainScheme:${seat}`,
				name: seats === 1 ? "Main scheme" : `Player ${seat + 1}'s main scheme`,
				meta: `${index + 1} of ${schemes.options.length}`,
				span: 2,
				active: cardId !== schemes.options[seat]?.cardId,
				help: "Protection Racket: each player chooses one of the five main schemes for their play area (MC60 p. 13). In expert mode each is drawn at random instead. Two players cannot choose the same one.",
				control: {
					kind: "stepper",
					down: {
						action: `mainScheme:${seat}:prev`,
						label: "‹",
						selected: false,
						enabled: seats < schemes.options.length
					},
					up: {
						action: `mainScheme:${seat}:next`,
						label: "›",
						selected: false,
						enabled: seats < schemes.options.length
					},
					valueLabel: schemes.options[index]?.name ?? cardId,
					wide: true
				}
			});
		});
	}
	rows.push(...packSetAsideRows(draft, setNames, scope));
	if (offer.easierStart) rows.push({
		id: "easierStart",
		name: "Easier start: begin at Apocalypse (I)",
		meta: draft.easierStart ? "On · begins at stage I" : "Off · begins at stage II",
		span: 1,
		active: draft.easierStart,
		help: "Apocalypse begins at stage I instead of II: more hit points to start, a gentler first turn (standard mode only).",
		control: {
			kind: "toggle",
			action: "easierStart:toggle"
		}
	});
	for (const rule of houseRules) {
		const on = houseRuleOn(draft, rule.id);
		rows.push({
			id: `houseRule:${rule.id}`,
			name: `House rule: ${rule.name}`,
			meta: on ? "On · changes official cards this game" : "Off · cards as printed",
			span: 1,
			active: on,
			help: rule.description,
			control: {
				kind: "toggle",
				action: `houseRule:${rule.id}`
			}
		});
	}
	return rows;
}
/** The draft's scenario when it is a pack scenario that sets modular sets aside, with how many (#943). */
function packSetAsideOf(draft) {
	if (!isPackScenario(draft.scenarioId)) return null;
	const scenario = currentScenarios().find((candidate) => candidate.id === draft.scenarioId);
	const count = packSetAsideCountOf(scenario, true);
	return scenario && count > 0 ? {
		scenario,
		count
	} : null;
}
/**
* What a game of the draft sends as `setAsideModularSetIds` at a pack scenario that sets sets aside (#943): the pick in
* effect, or null to leave it to the builder (the recommendation, else seeded random). Undefined for any other
* scenario, whose own rule applies (`toSessionConfig`).
*/
function packSetAsideSessionIds(draft) {
	const found = packSetAsideOf(draft);
	return found ? effectivePackSetAside(draft, found.scenario, found.count) : void 0;
}
/**
* One stepper per modular set a pack scenario sets aside (#943): ‹ the set › over the modular picker's candidates,
* the authors' recommendation first. With no pick in effect (no recommendation) the slot reads Random.
*/
function packSetAsideRows(draft, setNames, scope) {
	const found = packSetAsideOf(draft);
	if (!found) return [];
	const { scenario, count } = found;
	const picks = effectivePackSetAside(draft, scenario, count);
	const candidates = packSetAsideCandidates(draft, scenario, scope);
	const recommended = scenario.recommendedSetAsideModularSetIds ?? [];
	const canStep = candidates.length > count;
	return Array.from({ length: count }, (_, slot) => {
		const id = picks?.[slot];
		const name = id ? setNames.get(id) ?? currentEncounterSets().find((set) => set.id === id)?.name ?? id : "Random";
		return {
			id: `setAside:${slot}`,
			name: count === 1 ? "Set-aside modular set" : `Set-aside modular set ${slot + 1}`,
			meta: !id ? "Chosen at random" : recommended.includes(id) ? "Recommended" : "Your pick",
			span: 2,
			active: id !== void 0 && !recommended.includes(id),
			help: `${scenario.name} sets this modular set aside at setup, out of the encounter deck, for its own cards to bring in later.`,
			control: {
				kind: "stepper",
				down: {
					action: `setAside:${slot}:prev`,
					label: "‹",
					selected: false,
					enabled: canStep
				},
				up: {
					action: `setAside:${slot}:next`,
					label: "›",
					selected: false,
					enabled: canStep
				},
				valueLabel: name,
				wide: true
			}
		};
	});
}
/**
* The draft with house rule `id` switched on or off. The rule's id order follows the order switched on; only a rule in
* `installed` can be switched on (a stale tap after a rule was removed changes nothing), and one no longer installed
* can always be switched off.
*/
function toggleHouseRule(draft, id, installed) {
	const current = draft.houseRules ?? [];
	if (current.includes(id)) {
		const rest = current.filter((one) => one !== id);
		if (rest.length > 0) return {
			...draft,
			houseRules: rest
		};
		const { houseRules: _gone, ...without } = draft;
		return without;
	}
	return installed.some((rule) => rule.id === id) ? {
		...draft,
		houseRules: [...current, id]
	} : draft;
}
/**
* Each seat's main scheme at a scenario with a main scheme per player: the draft's pick where it is one of the options
* and no earlier seat holds it, else the first option no other seat holds (seat N starts on the Nth). Always `seats`
* distinct card ids (the scenario offers one per player at most).
*/
function effectiveMainSchemePicks(draft, offer, seats) {
	const ids = offer.options.map((option) => option.cardId);
	const picks = [];
	for (let seat = 0; seat < Math.min(seats, ids.length); seat++) {
		const wanted = draft.mainSchemePicks?.[seat];
		picks.push(wanted && ids.includes(wanted) && !picks.includes(wanted) ? wanted : "");
	}
	for (let seat = 0; seat < picks.length; seat++) {
		if (picks[seat]) continue;
		const preferred = ids[seat];
		picks[seat] = !picks.includes(preferred) ? preferred : ids.find((id) => !picks.includes(id));
	}
	return picks;
}
/** The ids the villain stepper walks, in order: "random" first when the setup draws the villain, then each option. */
function villainStepIds(villains) {
	return [...villains.random ? [RANDOM_VILLAIN] : [], ...villains.options.map((option) => option.id)];
}
/** The villain the draft plays against: its pick, else the offer's default (the scenario's own, or the random draw). */
function villainChosenOf(draft, villains) {
	return draft.villainId ?? villains.defaultId;
}
/** The villain row's help line, in the words of the choice it is (Fear No Evil's five, Shadowland's six). */
function villainHelp(villains) {
	if (villains.keyedBy === "set") return "Fear No Evil: every scenario can be played against any of its five villains. The villain brings its own encounter set and stages.";
	return villains.chosenVillain === "setAside" ? "A Dark Protégé villain is drawn at random and kept set aside, face down, until a card puts it into play; its name stays hidden until then. Step to a villain to pick one yourself instead (a house option)." : "The villain is drawn at random from the Dark Protégé villains when the game is set up. Step to a villain to pick one yourself instead (a house option).";
}
/**
* The session fields a villain pick sets: `villainSetId` at a set-keyed choice (Fear No Evil), `villainCardId` at a
* card-keyed one (Shadowland). Nothing for the default, so the builder draws or defaults as it always has.
*/
function villainSessionFields(villainId, villains) {
	if (!villainId || !villains) return {};
	return villains.keyedBy === "card" ? { villainCardId: villainId } : { villainSetId: villainId };
}
/**
* The scenario record as this draft plays it: a Fear No Evil scenario with the chosen villain's card, stages and encounter
* set in place of the default's (`scenarioWithVillain`), the record itself for every other draft. A card-keyed choice
* (Shadowland) is resolved by the engine at setup, so only what the screens read is rewritten: a villain the player
* picked for play (`chosenVillain` `"inPlay"`) is shown as the villain, no longer "random". A pick that stays set aside
* leaves the scenario's own villain as it is.
*/
function scenarioOfDraft(draft, record) {
	const choice = record.villainOptions;
	if (!draft.villainId) return record;
	if (choice?.keyedBy === "card") {
		const option = choice.options.find((candidate) => candidate.villainCardId === draft.villainId);
		if (!option || choice.chosenVillain === "setAside") return record;
		return {
			...record,
			villainCardId: option.villainCardId,
			villainStages: option.villainStages,
			villainOptions: {
				...choice,
				selection: "player"
			}
		};
	}
	try {
		return scenarioWithVillain(record, draft.villainId);
	} catch {
		return record;
	}
}
/** The Standard and Expert set rows: a few chips each, drawn inside the difficulty row (not as option cards of their own). */
var isSetChoiceRow = (row) => row.id === "standardSet" || row.id === "expertSet";
/** The rows split by where they are drawn: the set choices folded into the difficulty row, and the option cards under it. */
function splitOptionRows(rows) {
	return {
		setChoices: rows.filter(isSetChoiceRow),
		cards: rows.filter((row) => !isSetChoiceRow(row))
	};
}
/**
* Applies one control's action to the draft. An action the offer does not list (a stale tap after the difficulty
* changed) leaves the draft as it was.
*/
function applySetupOption(draft, action, offer = offerOf(draft), houseRules = [], scope = ALL_OPEN) {
	const [kind, first, second] = action.split(":");
	if (kind === "houseRule") return first ? toggleHouseRule(draft, first, houseRules) : draft;
	if (kind === "standardSet" || kind === "expertSet") {
		const which = kind === "standardSet" ? "standard" : "expert";
		const listed = offer.difficultySets[which];
		if (first !== DEFAULT_SET && !listed.includes(first ?? "")) return draft;
		if (which === "expert" && !expertSetApplies(draft)) return draft;
		const next = { ...draft.difficultySets };
		if (first === DEFAULT_SET) delete next[which];
		else next[which] = encounterSetId(first);
		return {
			...draft,
			difficultySets: next.standard || next.expert ? next : null
		};
	}
	if (kind === "genePool") {
		const offered = offer.genePoolThreat;
		if (!offered) return draft;
		const value = draft.genePoolThreatPerPlayer;
		const next = first === "up" ? value === 0 ? Math.max(1, offered.recommended) : value + 1 : value - 1;
		return {
			...draft,
			genePoolThreatPerPlayer: Math.min(Math.max(0, next), offered.max)
		};
	}
	if (kind === "horseman") {
		if (!offer.horsemanSides) return draft;
		const index = Number(first);
		if (second !== "A" && second !== "B" || !Number.isInteger(index)) return draft;
		const sides = [...effectiveHorsemanSides(draft, offer)];
		if (index < 0 || index >= sides.length) return draft;
		sides[index] = second;
		return {
			...draft,
			horsemanSides: sides
		};
	}
	if (kind === "villain") {
		const villains = offer.villains;
		if (!villains || first !== "next" && first !== "prev") return draft;
		const ids = villainStepIds(villains);
		const next = ids[(ids.indexOf(villainChosenOf(draft, villains)) + (first === "next" ? 1 : ids.length - 1)) % ids.length];
		const moved = {
			...draft,
			villainId: next === villains.defaultId ? null : next
		};
		return moved.skirmish ? {
			...moved,
			skirmish: reconcileSkirmish(moved.skirmish, offerOf(moved).skirmish)
		} : moved;
	}
	if (kind === "mainScheme") {
		const schemes = offer.mainSchemePicks;
		const seat = Number(first);
		const seats = Math.max(1, draft.seats.length);
		if (!schemes || second !== "next" && second !== "prev" || !Number.isInteger(seat) || seat < 0 || seat >= seats) return draft;
		const picks = [...effectiveMainSchemePicks(draft, schemes, seats)];
		const ids = schemes.options.map((option) => option.cardId);
		const step = second === "next" ? 1 : ids.length - 1;
		let at = ids.indexOf(picks[seat]);
		for (let tries = 0; tries < ids.length; tries++) {
			at = (at + step) % ids.length;
			if (!picks.some((id, other) => other !== seat && id === ids[at])) break;
		}
		picks[seat] = ids[at];
		return {
			...draft,
			mainSchemePicks: picks
		};
	}
	if (kind === "setAside") {
		const found = packSetAsideOf(draft);
		if (!found || second !== "next" && second !== "prev") return draft;
		return stepPackSetAside(draft, found.scenario, found.count, Number(first), second, scope);
	}
	if (kind === "easierStart") return offer.easierStart ? {
		...draft,
		easierStart: !draft.easierStart
	} : draft;
	if (kind === "heroic" || kind === "skirmish") return {
		...draft,
		...applyPlayModeOption(draft, action, offer.skirmish)
	};
	return draft;
}
/** A fresh draft — Title's own defaults on first load: standard difficulty, one seat, no filter, a rolled seed. */
function initialSetupDraft(options) {
	return {
		scenarioId: options.scenarioId,
		difficulty: "standard",
		modularSetIds: null,
		seats: options.seatDeckId === null ? [] : [options.seatDeckId],
		...options.scenarioPicked === false ? { scenarioPicked: false } : {},
		firstPlayerIndex: null,
		seed: options.seed,
		scenarioFilter: EMPTY_ROSTER_FILTER,
		heroFilter: EMPTY_ROSTER_FILTER,
		heroSortMode: "wave",
		activeSeatIndex: 0,
		difficultySets: null,
		genePoolThreatPerPlayer: 0,
		horsemanSides: null,
		easierStart: false,
		villainId: null,
		mainSchemePicks: null,
		setAsideModularSetIds: null,
		extraModularSetIds: [],
		towerDefenseSetupDamage: false,
		deckSwaps: [],
		keptConflicts: [],
		civilWar: defaultCivilWar(options.scenarioId, false)
	};
}
/** The recommended pair for a Civil War leader, or `null` for a scenario whose stages are not a choice. */
function defaultCivilWar(scenarioId, blind) {
	const stages = offerOf({
		scenarioId,
		difficulty: "standard",
		modularSetIds: null,
		civilWar: null
	}).mainSchemeStages;
	return stages ? {
		stageIds: stages.recommended,
		blind
	} : null;
}
/**
* `draft` with a new seat list. The answers to same-name conflicts (`deckSwaps`, `keptConflicts`) survive a seat
* being ADDED, which cannot undo them, and are dropped when any seated deck leaves or is replaced, since a swap made
* for a hero who is gone would otherwise quietly stay in the deck.
*/
function withSeats(draft, patch) {
	const everyoneStays = draft.seats.every((id) => patch.seats.includes(id));
	return {
		...draft,
		...patch,
		...everyoneStays ? {} : {
			deckSwaps: [],
			keptConflicts: []
		}
	};
}
/**
* Standard/expert everywhere; Breakout's own multi-villain challenge (docs/phase7-wave1.md §4.6) adds "extreme" (A in
* play with B underneath). The Four Horsemen are multi-villain too but have no "Extreme": each Horseman's side is its
* own choice (docs/phase7-wave8.md section 4.1 Q9 = B), so a scenario that offers per-villain sides gets none.
*/
function difficultyOptionsFor(scenario) {
	return scenario?.multipleVillains && horsemanSidesOffer(scenario) === null ? [
		"standard",
		"expert",
		"extreme"
	] : ["standard", "expert"];
}
/**
* Picking a new scenario. Resets the difficulty when the new scenario doesn't offer the current one (e.g. leaving
* Breakout drops "extreme"), and resets every scenario-specific setup choice (the Standard/Expert sets, Gene Pool
* threat, the Horsemen's sides, the easier start, The Hood's own modular set choice): carrying one into an unrelated
* scenario would silently misapply it.
*/
function setScenario(draft, scenario, scenarioId) {
	const difficulty = difficultyOptionsFor(scenario).includes(draft.difficulty) ? draft.difficulty : "standard";
	const { scenarioPicked: _unpicked, skirmish: _skirmish, houseModularSetIds: houseSets, ...rest } = draft;
	return {
		...rest,
		scenarioId,
		difficulty,
		modularSetIds: scenarioId === draft.scenarioId ? draft.modularSetIds : null,
		...scenarioId === draft.scenarioId && houseSets ? { houseModularSetIds: houseSets } : {},
		difficultySets: null,
		genePoolThreatPerPlayer: 0,
		horsemanSides: null,
		easierStart: false,
		villainId: null,
		mainSchemePicks: null,
		setAsideModularSetIds: null,
		towerDefenseSetupDamage: false,
		civilWar: scenarioId === draft.scenarioId ? draft.civilWar : defaultCivilWar(scenarioId, draft.civilWar?.blind ?? false)
	};
}
/** Picks one stage of a Civil War scenario by stage number (1 or 2); anything the offer does not list is dropped by `reconcileWithOffer`. */
function setMainSchemeStage(draft, stageNumber, printedCardId) {
	if (!draft.civilWar) return draft;
	const stageIds = [...draft.civilWar.stageIds];
	stageIds[stageNumber - 1] = printedCardId;
	return reconcileKeepingEasierStart({
		...draft,
		civilWar: {
			...draft.civilWar,
			stageIds
		}
	});
}
/** The builder's blind option. */
function setCivilWarBlind(draft, blind) {
	return draft.civilWar ? {
		...draft,
		civilWar: {
			...draft.civilWar,
			blind
		}
	} : draft;
}
/**
* Picking a difficulty for the current scenario; a choice the new difficulty does not offer (an Expert set) is dropped.
* The easier start is kept while the scenario offers it on standard: it is not sent on expert (`toSessionConfig`
* reconciles), and switching back to standard finds the player's choice still on.
*/
function setDifficulty(draft, difficulty) {
	return reconcileKeepingEasierStart({
		...draft,
		difficulty
	});
}
function reconcileKeepingEasierStart(next) {
	const reconciled = reconcileWithOffer(next, offerOf(next));
	return next.easierStart && !reconciled.easierStart && offerOf({
		...next,
		difficulty: "standard"
	}).easierStart ? {
		...reconciled,
		easierStart: true
	} : reconciled;
}
/** Picking modular sets; a Gene Pool amount stops applying when Infinites leaves the game. */
function setModularSetIds(draft, modularSetIds) {
	return reconcileKeepingEasierStart({
		...draft,
		modularSetIds
	});
}
/** Tower Defense's own setup-damage toggle (docs/phase7-wave4.md §4 Q4): a plain on/off, off by default. */
function toggleTowerDefenseSetupDamage(draft) {
	return {
		...draft,
		towerDefenseSetupDamage: !draft.towerDefenseSetupDamage
	};
}
/**
* Whether the setup screen should offer Tower Defense's own damage toggle at all (docs/phase7-wave4.md §4 Q4):
* only Tower Defense itself prints the recommendation (`checkScenarioSetupOptions`, `@mc/cards`), and only outside
* skirmish mode (`towerDefenseSetupDamage` in `@mc/cards`' `mts/tower-defense.ts` refuses `modes.skirmish`). Tower
* Defense's two villains offer no skirmish mode (`skirmishOffer`), so no caller passes `skirmish` today.
*/
function hasTowerDefenseSetupDamageOption(scenario, skirmish = false) {
	return scenario?.id === "tower-defense" && !skirmish;
}
/**
* MC21 p. 11's printed recommendation for the mode being played — 1/2/3 damage per hero for standard/expert/
* heroic, any heroic level (the builder's own reading, `mts/tower-defense.ts`).
*/
function towerDefenseSetupDamagePerHero(difficulty, heroicLevel = 0) {
	if (heroicLevel > 0) return 3;
	switch (difficulty) {
		case "expert": return 2;
		default: return 1;
	}
}
/** `null` to go back to the scenario builder's own default (The Hood's own first seven, docs/phase7-wave4.md §2.3). */
function setSetAsideModularSetIds(draft, setAsideModularSetIds) {
	return {
		...draft,
		setAsideModularSetIds
	};
}
/** Adds `setId` to the extra modular sets, or takes it out when it is there. */
function toggleExtraModularSet(draft, setId) {
	return {
		...draft,
		extraModularSetIds: draft.extraModularSetIds.includes(setId) ? draft.extraModularSetIds.filter((id) => id !== setId) : [...draft.extraModularSetIds, setId]
	};
}
function setFirstPlayerIndex(draft, firstPlayerIndex) {
	return {
		...draft,
		firstPlayerIndex
	};
}
function setSeed(draft, seed) {
	return {
		...draft,
		seed
	};
}
function rerollSeed(draft) {
	return {
		...draft,
		seed: rollSeed()
	};
}
function setScenarioFilter(draft, filter) {
	return {
		...draft,
		scenarioFilter: filter
	};
}
function clearScenarioFilter(draft) {
	return {
		...draft,
		scenarioFilter: EMPTY_ROSTER_FILTER
	};
}
function setHeroFilter(draft, filter) {
	return {
		...draft,
		heroFilter: filter
	};
}
function clearHeroFilter(draft) {
	return {
		...draft,
		heroFilter: EMPTY_ROSTER_FILTER
	};
}
function setHeroSortMode(draft, mode) {
	return {
		...draft,
		heroSortMode: mode
	};
}
/**
* Drops any seated deck id that no longer resolves to a real option (a saved
* deck deleted on a trip to the Decks screen), falling back to `fallbackDeckId`
* if that empties the table — the same fix-up `TitleScene#rebuild` runs today.
*/
function pruneSeats(draft, availableDeckIds, fallbackDeckId) {
	if (draft.seats.length === 0) return draft;
	const seats = draft.seats.filter((id) => availableDeckIds.has(id));
	const kept = seats.length > 0 ? seats : [fallbackDeckId];
	return withSeats(draft, {
		seats: kept,
		activeSeatIndex: Math.min(draft.activeSeatIndex, kept.length)
	});
}
/** Seats `deckId`, up to `maxSeats` (RRG: 1–4 players). A no-op if it's already seated or the table is full — legality (is this deck blocked?) is the caller's job (`view/seats.ts`), checked before this is called. */
function addSeat(draft, deckId, maxSeats = 4) {
	if (draft.seats.includes(deckId) || draft.seats.length >= maxSeats) return draft;
	return withSeats(draft, { seats: [...draft.seats, deckId] });
}
/**
* Whether seat `index` can become the active seat (docs/phase4-screen-gaps.md §3, second W2b pass, item 3): a
* filled seat, or the *one* empty seat past the last filled one — never an empty seat further out. `seats` can't
* hold a gap, so clicking a later empty seat card (seat 4, say, with only seat 1 filled) would silently redirect
* `setActiveSeat`'s own clamp to `nextEmptySeat` (seat 2) instead — a pick then lands somewhere other than the
* card the player clicked. Marking every seat past `nextEmptySeat` as unselectable (dimmed, "Fill seat N first" —
* `scenes/seats.ts`) is the chosen fix over "keep it clickable and visibly redirect": it can't happen at all,
* rather than relying on a player to notice which card actually lit up.
*/
function seatIsSelectable(draft, index) {
	return index <= draft.seats.length;
}
/**
* Makes `index` the active seat — a seat card being clicked, tapped, or given focus and activated. Clamped to a
* seat that actually exists, or to the one empty seat past the end (`nextEmptySeat`): a click on an empty seat
* card further out than that (there is no such card today — the seat row is fixed at `maxSeats` cards — but a
* future layout could offer one) still lands on the seat that would actually be filled next, since `seats` cannot
* hold a gap.
*/
function setActiveSeat(draft, index, maxSeats = 4) {
	const activeSeatIndex = Math.max(0, Math.min(index, Math.min(draft.seats.length, maxSeats - 1)));
	return {
		...draft,
		activeSeatIndex
	};
}
/**
* Assigns `deckId` to the active seat — replacing whatever was there if the active seat is already filled, or
* filling the one empty seat past the end if it is that. Then the active seat advances to the next empty seat, if
* there is one (per the brief, this happens whether the pick replaced an occupied seat or filled an empty one —
* either way the natural next step is "pick for the next open chair"). A no-op if the active seat is somehow past
* `maxSeats` with the table already full. Legality (is this deck blocked here — already seated elsewhere, a
* duplicate identity, an illegal deck) is the caller's job, exactly as `addSeat` already documents: `view/seats.ts`
* computes `blockedBy` and the scene checks it before calling this.
*/
function assignToActiveSeat(draft, deckId, maxSeats = 4) {
	const index = Math.min(draft.activeSeatIndex, maxSeats - 1);
	let seats;
	if (index < draft.seats.length) seats = draft.seats.map((id, i) => i === index ? deckId : id);
	else if (draft.seats.length < maxSeats) seats = [...draft.seats, deckId];
	else return draft;
	const activeSeatIndex = seats.length < maxSeats ? seats.length : index;
	return withSeats(draft, {
		seats,
		activeSeatIndex
	});
}
/**
* What the Take-your-seats detail panel shows. Normally the active seat's own hero. Once a pick has advanced the
* active seat to the next empty chair (`assignToActiveSeat`), that chair has nothing to describe, so the panel keeps
* describing the hero just seated (the last filled seat) and says which seat is being chosen, instead of dropping to
* a bare "select a hero" line with no detail at all.
*/
function seatDetailSubject(draft) {
	const active = draft.seats[draft.activeSeatIndex];
	if (active !== void 0) return {
		deckId: active,
		seatIndex: draft.activeSeatIndex,
		pickingSeatIndex: null
	};
	const lastIndex = draft.seats.length - 1;
	if (lastIndex < 0) return {
		deckId: null,
		seatIndex: null,
		pickingSeatIndex: draft.activeSeatIndex
	};
	return {
		deckId: draft.seats[lastIndex],
		seatIndex: lastIndex,
		pickingSeatIndex: draft.activeSeatIndex
	};
}
/**
* Clears the seat at `index` (a small ✕ on the seat card, or Backspace/Delete on a focused seat) — never below one
* seat. Later seats shift down to fill the gap: `seats` is the compact list the engine consumes as player order
* (seat *position*, not a fixed seat number, is what a deck id occupies), the same compacting `removeSeat` already
* does by deck id, generalized here to "by position" so an empty seat can be cleared too (`removeSeat` only knows
* how to remove a deck it can name).
*/
function clearSeat(draft, index, maxSeats = 4) {
	if (draft.seats.length <= 1 || index < 0 || index >= draft.seats.length) return draft;
	const seats = draft.seats.filter((_, i) => i !== index);
	const shifted = draft.activeSeatIndex > index ? draft.activeSeatIndex - 1 : draft.activeSeatIndex;
	return withSeats(draft, {
		seats,
		activeSeatIndex: Math.max(0, Math.min(shifted, Math.min(seats.length, maxSeats - 1)))
	});
}
/**
* "Play this deck ▸" (W9, docs/phase4-screen-gaps.md §3): seats `deckId` in seat 1, dropping every other seat —
* the same "one seat to start" shape `initialSetupDraft` itself gives a fresh visit. This is the whole hook a
* caller outside the setup flow needs to preselect a deck: build (or take) a draft, call this, hand the result to
* whatever reads `SetupDraft` next. Deliberately not "insert at seat 1, keep the rest" — a deck picked from the
* Decks screen is a fresh "play this" intent, not an addition to whatever seats happened to be there before.
*/
function withSeatOne(draft, deckId) {
	return withSeats(draft, {
		seats: [deckId],
		activeSeatIndex: 0
	});
}
/**
* Which deck "Deck check ▸" should open (docs/phase4-screen-gaps.md §3, second W2b pass, item 1 — the owner's bug
* report that the button silently jumped to Table setup): the active seat's own deck when it's filled, or — since
* the active seat auto-advances to the next empty slot right after a pick — the most recently filled seat
* otherwise. "Most recently filled" isn't a timestamp this module tracks; it's simply the last entry in `seats`,
* which is exactly right for the common flow (fill seat 1, active advances to 2, fill 2, active advances to 3,
* …) and is never wrong in the sense that matters: it always names a real, currently-seated deck, never Table
* setup. Null only when the table has no seats at all, which `pruneSeats`'s own fallback never actually allows —
* kept for honesty rather than assumed away, so a caller can still draw "Pick a hero first" instead of a crash.
* "Play N heroes ▸" is the only control that ever goes to Table setup without checking a deck first.
*/
function deckCheckDeckId(draft) {
	if (draft.seats.length === 0) return null;
	const index = draft.activeSeatIndex < draft.seats.length ? draft.activeSeatIndex : draft.seats.length - 1;
	return draft.seats[index] ?? null;
}
/**
* "Use preconstructed for all seats" (docs/phase4-screen-gaps.md §3 W2, D03):
* swaps every seated custom/imported deck for its own identity's precon, when
* one exists in `deckOptions`. A seat whose identity has no precon (or that's
* already a precon) is left as it is — this never drops a seat or changes
* *who* is seated, only *which deck* each identity plays.
*/
function usePreconstructedForAllSeats(draft, deckOptions) {
	const byDeckId = new Map(deckOptions.map((option) => [option.deck.id, option]));
	const precons = deckOptions.filter((option) => option.deck.source.kind === "precon");
	return withSeats(draft, { seats: draft.seats.map((deckId) => {
		const seated = byDeckId.get(deckId);
		if (!seated) return deckId;
		const precon = precons.find((option) => option.deck.identityCardId === seated.deck.identityCardId);
		return precon ? precon.deck.id : deckId;
	}) });
}
/**
* The draft as the `SessionConfig` `EngineSessionCore.start`/`resume` take —
* the same shape, and the same optional-field omissions, `TitleScene#start`
* builds by hand today: no `modularSetIds`/`firstPlayerIndex` unless set.
* `players` is resolved by the caller (`view/deck-seat.ts`'s
* `corePlayerFromDeck`, or a precon's own `{ starterDeckId }`), since that
* resolution needs the deck pool this module doesn't hold.
*
* Never sends `villainVersions` (Breakout's per-villain A/B override,
* `SessionConfig`'s own doc comment): Title's difficulty buttons alone drive
* it now (standard = every villain version A, expert = every villain B,
* extreme = A in play with B underneath — the Wrecking Crew insert's own
* "Adjustable Difficulty"), and the engine already defaults every villain to
* `difficulty`'s uniform version when `villainVersions` is omitted
* (`packages/cards/src/wave1/setup.ts` `buildMultiVillain`'s own
* `defaultVersion`), so there is nothing this field needs to say. The field
* itself stays on `SessionConfig` and in the engine for a future "advanced"
* option to use.
*/
function toSessionConfig(draft, players, scenario, tableRules) {
	const modularSetIds = draft.modularSetIds && scenario?.modularSetPool && draft.modularSetIds.length !== (scenario.modularSetCount ?? 1) ? null : draft.modularSetIds;
	const packSetAside = packSetAsideSessionIds(draft);
	const setAsideModularSetIds = packSetAside !== void 0 ? packSetAside : draft.setAsideModularSetIds && scenario?.modularSetPool && draft.setAsideModularSetIds.length !== setAsideModularSetCountFor(scenario, players.length) ? null : draft.setAsideModularSetIds;
	const options = reconcileWithOffer(draft);
	const schemes = offerOf(draft).mainSchemePicks;
	const mainSchemePicks = schemes ? effectiveMainSchemePicks(options, schemes, players.length) : void 0;
	const modes = draftModes(options);
	return {
		scenarioId: draft.scenarioId,
		difficulty: draft.difficulty,
		...modes ? { modes } : {},
		players,
		seed: draft.seed,
		...modularSetIds ? { modularSetIds } : {},
		...draft.firstPlayerIndex !== null ? { firstPlayerIndex: draft.firstPlayerIndex } : {},
		...options.difficultySets ? { difficultySets: options.difficultySets } : {},
		...options.genePoolThreatPerPlayer > 0 ? { genePoolThreatPerPlayer: options.genePoolThreatPerPlayer } : {},
		...options.horsemanSides && options.horsemanSides.length === 4 ? { horsemanSides: options.horsemanSides } : {},
		...options.easierStart ? { easierStart: true } : {},
		...villainSessionFields(options.villainId, offerOf(draft).villains),
		...mainSchemePicks ? { mainSchemePicks } : {},
		...options.civilWar ? {
			...options.civilWar.stageIds.length > 0 ? { mainSchemeStageIds: options.civilWar.stageIds } : {},
			gameMode: "cooperative",
			...options.civilWar.blind ? { blind: true } : {},
			...options.civilWar.random ? { randomScenario: true } : {}
		} : {},
		...setAsideModularSetIds ? { setAsideModularSetIds } : {},
		...draft.extraModularSetIds.length > 0 ? { extraModularSetIds: draft.extraModularSetIds } : {},
		...draft.houseModularSetIds && draft.houseModularSetIds.length > 0 ? { houseModularSetIds: draft.houseModularSetIds } : {},
		...draft.towerDefenseSetupDamage ? { setupOptions: { towerDefenseSetupDamage: true } } : {},
		...draft.houseRules && draft.houseRules.length > 0 ? { houseRules: draft.houseRules } : {},
		...tableRules ? { tableRules } : {}
	};
}
export { toggleModularSet as $, withSeatOne as A, effectiveModularSetIds as B, setScenarioFilter as C, toggleTowerDefenseSetupDamage as D, toSessionConfig as E, scenarioOfDraft as F, modularDealBlockOf as G, houseSetCount as H, setupOptionRowsOf as I, modularSectionsFor as J, modularGroupsOf as K, splitOptionRows as L, civilWarPickProblems as M, draftModes as N, towerDefenseSetupDamagePerHero as O, offerOf as P, requiredEncounterSetsFor as Q, cardCountForSet as R, setScenario as S, setSetAsideModularSetIds as T, modularAtMaxReason as U, groupStartsOpen as V, modularCardLabel as W, pickedSetCount as X, modularSetOptionsFor as Y, requiredCardLabel as Z, setFirstPlayerIndex as _, clearSeat as a, pooledModularShortSummary as at, setMainSchemeStage as b, hasTowerDefenseSetupDamageOption as c, modesOfChoice as ct, rerollSeed as d, houseModularAllowed as et, seatDetailSubject as f, setDifficulty as g, setCivilWarBlind as h, clearScenarioFilter as i, modularHeaderRightLabel as it, applySetupOption as j, usePreconstructedForAllSeats as k, initialSetupDraft as l, playModeRows as lt, setActiveSeat as m, assignToActiveSeat as n, withHouseModularSetIds as nt, deckCheckDeckId as o, pooledModularSummary as ot, seatIsSelectable as p, modularPickRangeFor as q, clearHeroFilter as r, encounterDeckSizeText as rt, difficultyOptionsFor as s, applyPlayModeOption as st, addSeat as t, houseModularSetIdsOf as tt, pruneSeats as u, reconcileSkirmish as ut, setHeroFilter as v, setSeed as w, setModularSetIds as x, setHeroSortMode as y, descriptorForSet as z };
