import { E as DEFAULT_POOL_SORT } from "./session-DZB5jeGQ.js";
import { n as DEFAULT_DECK_LIST_SORT, t as DECK_LIST_SORTS } from "./deck-stats-DrA9y1mD.js";
// src/platform/deck-builder-view.ts
var DECK_BUILDER_VIEW_KEY = "mc-deck-builder-view";
var DEFAULT_DECK_BUILDER_VIEW = {
	sort: DEFAULT_POOL_SORT,
	filter: {},
	poolView: "grid",
	deckSort: DEFAULT_DECK_LIST_SORT
};
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
var SORT_KEYS = [
	"match",
	"name",
	"cost",
	"type",
	"aspect",
	"pack"
];
var CARD_TYPES = [
	"ally",
	"event",
	"upgrade",
	"support",
	"resource",
	"player_side_scheme"
];
var ICONS = [
	"physical",
	"mental",
	"energy",
	"wild"
];
var sortKeyOf = (value) => SORT_KEYS.find((key) => key === value) ?? null;
var stringOf = (value) => typeof value === "string" && value !== "" ? value : null;
/** A kept list of ids, or the single id an older view kept (`packCode` / `cycleId`, before issue #977). */
var stringsOf = (list, single) => {
	const ids = Array.isArray(list) ? list.map(stringOf).filter((id) => id !== null) : [];
	const one = stringOf(single);
	const all = ids.length ? [...new Set(ids)] : one ? [one] : [];
	return all.length ? all : null;
};
/** The kept part of `filter`, as stored. */
function keptFilterOf(filter) {
	const kept = {};
	if (filter.type) kept.type = filter.type;
	if (typeof filter.cost === "number") kept.cost = filter.cost;
	if (filter.resource) kept.resource = filter.resource;
	if (filter.trait) kept.trait = filter.trait;
	if (filter.packCodes?.length) kept.packCodes = filter.packCodes;
	if (filter.cycleIds?.length) kept.cycleIds = filter.cycleIds;
	if (filter.hideHero) kept.hideHero = true;
	if (filter.hideBasic) kept.hideBasic = true;
	return kept;
}
function deckBuilderView(storage = browserStorage()) {
	try {
		const raw = storage?.getItem(DECK_BUILDER_VIEW_KEY);
		if (!raw) return DEFAULT_DECK_BUILDER_VIEW;
		const parsed = JSON.parse(raw);
		const primary = sortKeyOf(parsed.sort?.primary) ?? DEFAULT_POOL_SORT.primary;
		const secondary = sortKeyOf(parsed.sort?.secondary);
		const f = parsed.filter ?? {};
		const filter = keptFilterOf({
			type: CARD_TYPES.find((type) => type === f["type"]) ?? null,
			cost: typeof f["cost"] === "number" && Number.isInteger(f["cost"]) && f["cost"] >= 0 ? Math.min(f["cost"], 5) : null,
			resource: ICONS.find((icon) => icon === f["resource"]) ?? null,
			trait: stringOf(f["trait"]),
			packCodes: stringsOf(f["packCodes"], f["packCode"]),
			cycleIds: stringsOf(f["cycleIds"], f["cycleId"]),
			hideHero: f["hideHero"] === true,
			hideBasic: f["hideBasic"] === true
		});
		return {
			sort: {
				primary,
				secondary: secondary === primary || secondary === "match" ? null : secondary
			},
			filter,
			poolView: parsed.poolView === "list" ? "list" : "grid",
			deckSort: DECK_LIST_SORTS.find((sort) => sort === parsed.deckSort) ?? "aspect"
		};
	} catch {
		return DEFAULT_DECK_BUILDER_VIEW;
	}
}
function rememberDeckBuilderView(view, storage = browserStorage()) {
	try {
		storage?.setItem(DECK_BUILDER_VIEW_KEY, JSON.stringify({
			sort: view.sort,
			filter: keptFilterOf(view.filter),
			poolView: view.poolView,
			deckSort: view.deckSort
		}));
	} catch {}
}
/** Keeps a deck list's sort without touching the rest of the view: Deck check, which holds none of it, sets this too. */
function rememberDeckListSort(deckSort, storage = browserStorage()) {
	rememberDeckBuilderView({
		...deckBuilderView(storage),
		deckSort
	}, storage);
}
export { rememberDeckBuilderView as n, rememberDeckListSort as r, deckBuilderView as t };
