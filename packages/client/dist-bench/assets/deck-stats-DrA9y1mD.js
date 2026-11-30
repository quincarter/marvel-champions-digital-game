import "./src-Bd5ah3Vu.js";
import { Mi as isPermanentCard } from "./setup-DwgtlrGq.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { f as currentCardsById, g as currentPool } from "./pool-H7vPnMc2.js";
import { S as localizedLabelOf } from "./log-lines-BpMwm75_.js";
import { a as tPlural, i as t } from "./translate-7QrPtBxA.js";
import { t as aspectName } from "./aspect-stamp-CfxuPBrd.js";
// src/view/deck-stats.ts
var cardsOf = (pool) => Array.isArray(pool) ? pool : Object.values(pool);
/**
* The id index of `pool`. The app's own pool (`currentPool()`, which the deck list asks about for every deck row on
* every draw) is indexed once by `content/pool.ts` (`currentCardsById`, replaced with the pool when a pack loads), so
* that index is reused. Any other pool (an array a test or a campaign built, or a record shaped like game state) is
* indexed on the spot and never cached: nothing here assumes such a pool is left unchanged between two calls.
*/
function poolIndexOf(pool) {
	if (pool === currentPool()) return currentCardsById();
	return new Map(cardsOf(pool).map((card) => [card.id, card]));
}
var PLAYER_CARD_TYPES = /* @__PURE__ */ new Set([
	"ally",
	"event",
	"support",
	"upgrade",
	"resource",
	"player_side_scheme"
]);
var emptyAspectCounts = () => ({
	aggression: 0,
	justice: 0,
	leadership: 0,
	protection: 0,
	basic: 0,
	pool: 0,
	hero: 0
});
var CORE_ASPECTS = /* @__PURE__ */ new Set([
	"aggression",
	"justice",
	"leadership",
	"protection",
	"basic",
	"pool"
]);
/** `deck`'s stats against `pool` — a real card pool (a list, or `GameState.cardPool`-shaped record). */
function deckStatsOf(deck, pool) {
	const byId = poolIndexOf(pool);
	let totalCards = 0;
	let permanentCards = 0;
	const missingCardIds = [];
	const costCounts = /* @__PURE__ */ new Map();
	let costWeightedSum = 0;
	let costWeightedCount = 0;
	const typeCounts = /* @__PURE__ */ new Map();
	const aspectCounts = emptyAspectCounts();
	for (const entry of deck.cards) {
		totalCards += entry.quantity;
		const card = byId.get(entry.cardId);
		if (card && isPermanentCard(card)) permanentCards += entry.quantity;
		if (!card || !PLAYER_CARD_TYPES.has(card.type)) {
			missingCardIds.push(entry.cardId);
			continue;
		}
		const type = card.type;
		typeCounts.set(type, (typeCounts.get(type) ?? 0) + entry.quantity);
		if ("aspect" in card) {
			const aspect = card.aspect;
			if (aspect.startsWith("hero:")) aspectCounts.hero += entry.quantity;
			else if (CORE_ASPECTS.has(aspect)) aspectCounts[aspect] += entry.quantity;
		}
		if ("cost" in card) {
			const cost = card.cost;
			costCounts.set(cost, (costCounts.get(cost) ?? 0) + entry.quantity);
			costWeightedSum += cost * entry.quantity;
			costWeightedCount += entry.quantity;
		}
	}
	const costCurve = [...costCounts.entries()].map(([cost, count]) => ({
		cost,
		count
	})).sort((a, b) => a.cost - b.cost);
	return {
		totalCards,
		permanentCards,
		countedCards: totalCards - permanentCards,
		missingCardIds,
		costCurve,
		averageCost: costWeightedCount > 0 ? costWeightedSum / costWeightedCount : null,
		countsByType: Object.fromEntries(typeCounts),
		countsByAspect: aspectCounts
	};
}
/** "40 cards", or "40 cards + 2 permanent" where the deck lists permanent cards the count leaves out. */
function deckCountText(stats, lang = "en") {
	const base = tPlural("deck.cards", stats.countedCards, void 0, lang);
	return stats.permanentCards > 0 ? tPlural("deck.permanent", stats.permanentCards, { base }, lang) : base;
}
/**
* `stats.costCurve` bucketed for a fixed-width bar chart (P04/D04's five-to-six-bar curve): one bar per cost from 0
* to `capAt - 1`, then one final "`capAt`+" bar summing everything at or above it. Always returns exactly
* `capAt + 1` bars, including zero-count ones, so a chart's bar count (and so its width per bar) never depends on
* what happens to be in the deck — a deck with nothing at cost 0 still gets a "0" bar at zero height, the same as
* every design canvas draws it.
*/
function costCurveBars(stats, capAt = 4) {
	const bars = Array.from({ length: capAt }, (_unused, cost) => ({
		label: String(cost),
		count: 0
	}));
	let overflow = 0;
	for (const bucket of stats.costCurve) if (bucket.cost < capAt) bars[bucket.cost].count += bucket.count;
	else overflow += bucket.count;
	return [...bars, {
		label: `${capAt}+`,
		count: overflow
	}];
}
/** A player-facing label for each `PlayerCardType`'s composition tile ("Events", "Allies" …) — shared by every screen that shows composition-by-type (W1's Deck check and builder panel, W9's Decks & Collection stats pane), so the wording can't drift between them. */
var TYPE_TILE_KEYS = {
	resource: "deckTypes.resource",
	ally: "deckTypes.ally",
	event: "deckTypes.event",
	upgrade: "deckTypes.upgrade",
	support: "deckTypes.support",
	player_side_scheme: "deckTypes.scheme"
};
var typeTileLabel = (type, lang) => t(TYPE_TILE_KEYS[type], void 0, lang);
/** `stats.countsByType`, worded and ordered for a composition tile row — every non-empty type, in `TYPE_TILE_KEYS`' own order. */
function compositionTilesOf(stats, lang = "en") {
	return Object.keys(TYPE_TILE_KEYS).filter((type) => (stats.countsByType[type] ?? 0) > 0).map((type) => ({
		id: type,
		label: typeTileLabel(type, lang),
		count: stats.countsByType[type]
	}));
}
/** Display order and label for each group — hero first (a player's own signature cards read as "theirs" before the aspect they chose), then the aspects in the picker's own order, `basic` and `pool` last. Empty groups are omitted by `deckListGroupsOf`, so this is a superset of what any one deck shows. */
var GROUP_ORDER = [
	{
		key: "hero",
		label: (lang) => t("aspect.hero", void 0, lang)
	},
	{
		key: "aggression",
		label: (lang) => aspectName("aggression", lang)
	},
	{
		key: "justice",
		label: (lang) => aspectName("justice", lang)
	},
	{
		key: "leadership",
		label: (lang) => aspectName("leadership", lang)
	},
	{
		key: "protection",
		label: (lang) => aspectName("protection", lang)
	},
	{
		key: "basic",
		label: (lang) => t("deckList.basicCards", void 0, lang)
	},
	{
		key: "pool",
		label: (lang) => aspectName("pool", lang)
	}
];
var DECK_LIST_SORTS = [
	"aspect",
	"type",
	"cost",
	"name"
];
var DEFAULT_DECK_LIST_SORT = "aspect";
var DECK_LIST_SORT_LABELS = {
	aspect: "deckSort.aspect",
	type: "deckSort.type",
	cost: "deckSort.cost",
	name: "deckSort.name"
};
/** The sort control's words. */
var deckListSortLabel = (sort, lang = "en") => t("deckSort.label", { by: t(DECK_LIST_SORT_LABELS[sort], void 0, lang) }, lang);
/** The sort a press of the control moves to. */
var nextDeckListSort = (sort) => DECK_LIST_SORTS[(DECK_LIST_SORTS.indexOf(sort) + 1) % DECK_LIST_SORTS.length];
var TYPE_GROUPS = [
	"ally",
	"event",
	"support",
	"upgrade",
	"resource",
	"player_side_scheme"
].map((key) => ({
	key,
	label: (lang) => typeTileLabel(key, lang)
}));
/** A cost group's number, for its order: X after every printed cost, then the cards with no number to read (a resource, a printed dash or star). */
var COST_X = Number.MAX_SAFE_INTEGER - 1;
var NO_COST = Number.MAX_SAFE_INTEGER;
var costGroupLabel = (rank, lang) => rank === NO_COST ? t("deckList.noCost", void 0, lang) : t("deckList.cost", { cost: rank === COST_X ? "X" : rank }, lang);
/** The lines of an identity's two faces that start the game: "Setup: ..." clauses (both faces, printed text as errata'd). */
function identitySetupLines(identity) {
	if (!identity || identity.type !== "hero_identity") return [];
	return [identity.hero.text, identity.alterEgo.text].flatMap((text) => (text?.current ?? "").split("\n")).filter((line) => /\bSetup:/.test(line) && /\b(aside|into play)\b/i.test(line));
}
/** `loose` with punctuation as spaces, words single-spaced: "Wolverine's Claws." reads "wolverine s claws". */
var words = (text) => loose(text).replace(/[^a-z0-9]+/g, " ").trim();
/** Lowercase, with dashes as spaces: "Death-Glow" reads as Valkyrie's "Death Glow". */
var loose = (text) => text.toLowerCase().replace(/[-‐-―]/g, " ").replace(/\s+/g, " ");
/**
* A card that starts the game outside the deck (BluefireF5ran, 2026-11-19; #890 item 19), shown in the deck list's own
* Setup group like the identity is: a Permanent card (Wolverine's Claws, the form upgrades), a card with the Setup
* keyword (begins the game in play), or a card the identity's own Setup sets aside or puts into play by name
* (Valkyrie's Death-Glow, Rogue's Touched). Display only: what counts toward deck size is `isPermanentCard`'s call.
* RRG v1.8 Appendix I (p. 50) + "Permanent" (p. 32): only the identity and permanent cards are left out of deck size;
* Death-Glow and Touched count (FFG rulings, RRG 1.0-1.4 expansion questions part 6; June 2023 Q3).
*/
function isSetupCard(card, identity) {
	if (!("keywords" in card) || !PLAYER_CARD_TYPES.has(card.type)) return false;
	if (card.keywords.some((k) => k.name === "permanent" || k.name === "setup")) return true;
	const name = ` ${words(card.name)} `;
	return identitySetupLines(identity).some((line) => ` ${words(line)} `.includes(name));
}
var groupOf = (key, label, entries) => {
	const sorted = entries.slice().sort((a, b) => a.name.localeCompare(b.name));
	return {
		key,
		label,
		count: sorted.reduce((sum, e) => sum + e.quantity, 0),
		entries: sorted
	};
};
/**
* `deck`'s cards as the builder's "YOUR DECK" panel and Deck check's card list show them, cards sorted by name inside
* each group. By aspect (the default) the groups are the signature set, then each aspect; by type or cost, a group for
* each; by name, one group of everything. A card missing from `pool` is skipped, exactly as `deckStatsOf` skips it from
* every count — there is nothing to name or group it by.
*/
function deckListGroupsOf(deck, pool, sort = DEFAULT_DECK_LIST_SORT, groupSetupCards = true, lang = "en") {
	const byId = poolIndexOf(pool);
	const buckets = /* @__PURE__ */ new Map();
	const costRanks = /* @__PURE__ */ new Map();
	const identity = deck.identityCardId === void 0 ? void 0 : byId.get(deck.identityCardId);
	const setup = [];
	for (const entry of deck.cards) {
		const card = byId.get(entry.cardId);
		if (!card || !PLAYER_CARD_TYPES.has(card.type) || !("aspect" in card)) continue;
		const aspect = card.aspect;
		const aspectKey = aspect.startsWith("hero:") ? "hero" : CORE_ASPECTS.has(aspect) ? aspect : null;
		if (!aspectKey) continue;
		const costRank = "specialCost" in card && card.specialCost ? card.specialCost === "X" ? COST_X : NO_COST : "cost" in card ? card.cost : NO_COST;
		const listed = {
			cardId: card.id,
			name: localizedLabelOf(card, artLanguageNow()),
			type: card.type,
			cost: "cost" in card ? card.cost : null,
			quantity: entry.quantity
		};
		if (groupSetupCards && isSetupCard(card, identity)) {
			setup.push(listed);
			continue;
		}
		const key = sort === "aspect" ? aspectKey : sort === "type" ? card.type : sort === "cost" ? String(costRank) : "all";
		costRanks.set(key, costRank);
		const list = buckets.get(key) ?? [];
		list.push(listed);
		buckets.set(key, list);
	}
	const setupGroup = setup.length > 0 ? [groupOf(SETUP_GROUP_KEY, t("deckList.setup", void 0, lang), setup)] : [];
	if (sort === "name") return [...setupGroup, ...buckets.size > 0 ? [groupOf("all", "All cards", buckets.get("all"))] : []];
	if (sort === "cost") return [...setupGroup, ...[...buckets.keys()].sort((a, b) => costRanks.get(a) - costRanks.get(b)).map((key) => groupOf(key, costGroupLabel(costRanks.get(key), lang), buckets.get(key)))];
	const order = sort === "type" ? TYPE_GROUPS : GROUP_ORDER;
	return [...setupGroup, ...order.filter(({ key }) => buckets.has(key)).map(({ key, label }) => groupOf(key, label(lang), buckets.get(key)))];
}
/** `deckListGroupsOf`'s group of cards that start the game outside the deck (`isSetupCard`), always first. */
var SETUP_GROUP_KEY = "setup";
/**
* The cards the identity brings besides its player deck (#960), for Deck check to show under the deck's own groups:
* each of its separate decks (Doctor Strange's Invocation deck, Hercules' Gift and Labor decks;
* `HeroIdentityCard.separateDecks`), then its obligation and its nemesis set (RRG 1.8 Appendix II, setup steps 4 and
* 5). Display only: none of them is a deck entry, so none counts toward deck size (`deckStatsOf` reads `deck.cards`
* alone). A card missing from `pool` is skipped, and a group left with no cards is dropped.
*/
function outsideDeckGroupsOf(identityCardId, pool, lang = "en") {
	const all = cardsOf(pool);
	const byId = poolIndexOf(pool);
	const identity = byId.get(identityCardId);
	if (identity?.type !== "hero_identity") return [];
	const entryOf = (card, quantity) => ({
		cardId: card.id,
		name: localizedLabelOf(card, artLanguageNow()),
		type: card.type,
		cost: "cost" in card && typeof card.cost === "number" ? card.cost : null,
		quantity
	});
	const listed = (entries) => entries.flatMap(({ cardId, quantity }) => {
		const card = byId.get(cardId);
		return card ? [entryOf(card, quantity)] : [];
	});
	const groups = (identity.separateDecks ?? []).map((deck) => groupOf(`separate:${deck.name}`, t("deckList.separateDeck", { name: deck.name }, lang), listed(deck.cards)));
	const obligation = byId.get(identity.obligationCardId);
	if (obligation) groups.push(groupOf("obligation", t("seats.obligation", void 0, lang), [entryOf(obligation, Math.max(1, obligation.quantityInSet))]));
	const nemesisSetId = identity.nemesisEncounterSetId;
	const nemesis = all.filter((card) => card.id !== identity.obligationCardId && "encounterSetIds" in card && card.encounterSetIds.includes(nemesisSetId));
	groups.push(groupOf("nemesis", t("seats.nemesisSet", void 0, lang), nemesis.map((card) => entryOf(card, card.quantityInSet))));
	return groups.filter((group) => group.entries.length > 0);
}
/**
* `groups` (`deckListGroupsOf`'s own output) narrowed to one `PlayerCardType` — Deck check's own left-rail type
* filter chips (D04's "ALL/ALLY/EVENT/UPGRADE/SUPPORT/RESOURCE"), which filter what the card *grid* shows without
* touching the deck itself. `null` returns `groups` unchanged ("All"). A group left with no entries after filtering
* is dropped entirely (an all-Aggression deck's "Basic" group has no allies to show under the Ally filter), and each
* kept group's own `count` is recomputed from the entries actually kept, so a group header never claims a quantity
* the filtered grid doesn't back up.
*/
function filterDeckListGroups(groups, type) {
	if (type === null) return groups;
	return groups.map((group) => ({
		...group,
		entries: group.entries.filter((entry) => entry.type === type)
	})).filter((group) => group.entries.length > 0).map((group) => ({
		...group,
		count: group.entries.reduce((sum, entry) => sum + entry.quantity, 0)
	}));
}
export { deckCountText as a, deckStatsOf as c, outsideDeckGroupsOf as d, costCurveBars as i, filterDeckListGroups as l, DEFAULT_DECK_LIST_SORT as n, deckListGroupsOf as o, compositionTilesOf as r, deckListSortLabel as s, DECK_LIST_SORTS as t, nextDeckListSort as u };
