import { x as __webpack_exports__default } from "./phaser.esm-BDwlYpnm.js";
import { t as appSession } from "./session-DZB5jeGQ.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { c as queryScoreOf } from "./deck-search-BIRMHXTh.js";
import { o as matchesSearch, s as normalizeSearch } from "./roster-filter-f09bs0Cg.js";
import { i as localHeroName } from "./deck-names-D_XtwO2N.js";
import { i as onInputDeviceChange, m as padModeFor, o as padInputTracked } from "./input-device-Dd1CTaHi.js";
// src/view/roster-shelves.ts
/**
* The pack-shelf roster (docs/phase4-screen-gaps.md §3 W2b, the owner's decision
* 2026-09-18 superseding this workstream's own earlier flat-grid brief):
* Scenario select and Take your seats both group their roster into one
* horizontally-scrolling shelf per pack, in release order, with search
* matching the items *nested inside* every shelf rather than the shelf
* itself.
*
* Deliberately generic over the item type `T` (a `Scenario` or a `DeckOption`)
* so this one pure function, and its one set of tests, covers both rosters —
* the same reasoning `view/roster-filter.ts`'s own doc comment gives for
* having one `heroRosterMatches`/`scenarioRosterMatches` pair instead of two
* near-duplicate copies. The caller does the per-kind work this module can't
* (which fields to search, which pack an item belongs to, whether the quick-
* filter chips already exclude it) and hands in one `ShelfCandidate` per item;
* this module only decides the shelf *structure*: which shelf an item lands
* in, whether a query keeps it there, and which shelves survive at all.
*/
/** The synthetic shelf id for decks with no pack (saved and imported decks) — always first, and only shown when non-empty. */
var YOUR_DECKS_SHELF_ID = "your-decks";
/**
* Groups `candidates` into shelves and applies `query` to what's nested
* inside each one:
* - A chip-excluded candidate (`passesChips === false`) never appears, on any shelf.
* - An empty query keeps every remaining candidate.
* - A non-empty query keeps a candidate whose own `searchHaystacks` match it
*   (`matchesSearch`, accent/case-insensitive) — **or every candidate on a
*   shelf whose own pack name matches**, so typing "wrecking" surfaces every
*   deck in The Wrecking Crew even if no single deck's own name mentions it.
* - A shelf with nothing left (chip-excluded, or filtered out by the query)
*   is dropped rather than shown empty.
* - With `soloShelf`, every pack holding exactly one candidate is gathered onto
*   that one shelf (in pack order) instead of getting a shelf of its own; a
*   search for such a pack's name still finds its item there.
* - Shelves are ordered "Your decks" first (only when it survives filtering
*   with at least one item), then `packOrder`'s own order (release order,
*   `POOL_PACKS`) — never the order `candidates` happened to arrive in, so
*   shuffling the input produces byte-identical shelves.
*/
function shelvesOf(candidates, packOrder, packName, query, soloShelf) {
	const q = normalizeSearch(query.trim());
	const packSize = /* @__PURE__ */ new Map();
	for (const candidate of candidates) if (candidate.packCode !== null) packSize.set(candidate.packCode, (packSize.get(candidate.packCode) ?? 0) + 1);
	const isSolo = (packCode) => soloShelf !== void 0 && (packSize.get(packCode) ?? 0) === 1;
	const byPack = /* @__PURE__ */ new Map();
	for (const candidate of candidates) {
		if (!candidate.passesChips) continue;
		const key = candidate.packCode ?? "your-decks";
		const bucket = byPack.get(key);
		if (bucket) bucket.push(candidate);
		else byPack.set(key, [candidate]);
	}
	/** What survives the query from one pack: all of it when the pack's own name matches, else its matching items. */
	const survivors = (packCode, title) => {
		const bucket = byPack.get(packCode) ?? [];
		return (q !== "" && title !== null && queryScoreOf(query, { primary: [title] }) !== null ? bucket : bucket.filter((c) => matchesSearch(c.searchHaystacks, query))).map((c) => c.item);
	};
	const shelves = [];
	const yours = survivors(YOUR_DECKS_SHELF_ID, null);
	if (yours.length > 0) shelves.push({
		id: YOUR_DECKS_SHELF_ID,
		title: "Your decks",
		items: yours
	});
	let solo = null;
	for (const packCode of packOrder) {
		const items = survivors(packCode, packName(packCode));
		if (items.length === 0) continue;
		if (!isSolo(packCode)) {
			shelves.push({
				id: packCode,
				title: packName(packCode),
				items
			});
			continue;
		}
		solo ??= {
			at: shelves.length,
			items: []
		};
		solo.items.push(...items);
	}
	if (solo && soloShelf) shelves.splice(solo.at, 0, {
		id: soloShelf.id,
		title: soloShelf.title,
		items: solo.items
	});
	return shelves;
}
/** Every item across every shelf, in shelf order then item order — what a caller needs for focus stops and for a flat count ("N decks" across every shelf combined). */
function flattenShelves(shelves) {
	return shelves.flatMap((shelf) => shelf.items);
}
/**
* `shelvesOf`, grouped by release wave/cycle instead of by physical product (the maintainer's call: FFG releases
* heroes in waves — a campaign box plus the hero packs that ship alongside it — and a shelf per one-hero pack
* scattered that grouping across a "Hero packs" catch-all). Purely a function of each pack's own `cycleId` and
* `Cycle.order`/`releaseDate` — no pack or hero name is special-cased, so a later wave falls in the right shelf
* the moment its packs carry the right cycle.
*
* - One shelf per distinct `cycleId` among `packs`, titled with that cycle's own name, ordered by `cycleOrder`.
* - Inside a shelf, packs sort by `releaseDate` (a campaign box general-releases before the hero packs FFG ships
*   alongside it, so it naturally sorts first — nothing here treats a box specially); inside one pack, an item
*   keeps the order the caller's own `candidates` array already gave it (a stable sort only reorders *between*
*   packs, never within one).
* - A candidate whose `packCode` isn't `null` but isn't in `packs` is dropped, same as `shelvesOf` drops a pack
*   `packOrder` never named — never guessed into a position.
* - `null` `packCode`s (no pack of their own) are untouched by any of this and still land on "Your decks", first.
* - A query still matches a shelf's own title (now the cycle's name, e.g. "galaxy" for The Galaxy's Most Wanted)
*   to keep the whole shelf, via `shelvesOf`'s own pack-name matching.
*/
function cycleShelvesOf(candidates, packs, query) {
	const packByCode = new Map(packs.map((p) => [p.code, p]));
	const byCycle = [...candidates].sort((a, b) => {
		const pa = a.packCode !== null ? packByCode.get(a.packCode) : void 0;
		const pb = b.packCode !== null ? packByCode.get(b.packCode) : void 0;
		if (!pa || !pb) return 0;
		if (pa.cycleOrder !== pb.cycleOrder) return pa.cycleOrder - pb.cycleOrder;
		return (pa.releaseDate ?? "").localeCompare(pb.releaseDate ?? "");
	}).map((c) => {
		const pack = c.packCode !== null ? packByCode.get(c.packCode) : void 0;
		return pack ? {
			...c,
			packCode: pack.cycleId
		} : c;
	});
	const cycleOrder = [...packs].sort((a, b) => a.cycleOrder - b.cycleOrder).map((p) => p.cycleId).filter((id, i, ids) => ids.indexOf(id) === i);
	const cycleName = (cycleId) => packs.find((p) => p.cycleId === cycleId)?.cycleName ?? cycleId;
	return shelvesOf(byCycle, cycleOrder, cycleName, query);
}
/** `azShelvesOf`'s shelf id for a run of names with no alphabetic first character — never expected for a hero's own name (or its deck name), but kept total rather than assumed unreachable. */
var AZ_OTHER_LETTER = "#";
/** The (uppercase, accent-stripped) letter `azShelvesOf` groups `name` under. */
function firstLetterOf(name) {
	const match = /[a-z]/.exec(normalizeSearch(name));
	return match ? match[0].toUpperCase() : AZ_OTHER_LETTER;
}
/**
* `shelvesOf`'s flat A–Z alternative (Take your seats' "By wave"/"A–Z" sort toggle): every surviving candidate
* across one letter-headed run of shelves ("A", "B", …) instead of one shelf per release wave, for a player who
* wants to find a hero by name rather than browse by expansion. Chosen over a single long shelf (poor at 30+
* heroes) or a plain wrapping grid (loses the shelf-header drill-in and the "N identities" count every other
* roster shelf already gives for free): letter shelves reuse `Shelf<T>` unchanged, so `McShelfRoster`, drill-in,
* and card sizing all work exactly as they do for `cycleShelvesOf` — the card is the same card, only the grouping
* changed.
*
* - `packCode: null` candidates still land on "Your decks", first — same special case `shelvesOf` makes, so "Your
*   decks" stays first in both sort modes.
* - Every other surviving candidate is grouped by `firstLetterOf(nameOf(item))` into a shelf titled with that one
*   letter, shelves ordered A–Z.
* - Within a shelf (and within "Your decks"), items sort by `nameOf` then `tieBreakOf` to break a tie (e.g. two
*   Core Captain Marvel decks sharing a hero name), both compared case- and accent-insensitively
*   (`normalizeSearch`) — never the order `candidates` arrived in.
* - `passesChips` and the query behave exactly as they do in `shelvesOf`, with one deliberate difference: a query
*   never keeps a whole shelf because its own title matches — a single letter like "a" would trivially match
*   almost any query, defeating the filter. Only a candidate's own `searchHaystacks` decide survival here.
*/
function azShelvesOf(candidates, query, nameOf, tieBreakOf = () => "") {
	const yours = [];
	const byLetter = /* @__PURE__ */ new Map();
	const lang = artLanguageNow();
	const collator = new Intl.Collator(lang, { sensitivity: "base" });
	const shownName = (item) => {
		const name = nameOf(item);
		const id = item.deck?.identityCardId;
		return typeof id === "string" ? localHeroName(id, name, lang) : name;
	};
	for (const candidate of candidates) {
		if (!candidate.passesChips) continue;
		if (!matchesSearch(candidate.searchHaystacks, query)) continue;
		if (candidate.packCode === null) {
			yours.push(candidate.item);
			continue;
		}
		const letter = firstLetterOf(shownName(candidate.item));
		const bucket = byLetter.get(letter);
		if (bucket) bucket.push(candidate.item);
		else byLetter.set(letter, [candidate.item]);
	}
	const cmp = (a, b) => {
		const byName = collator.compare(shownName(a), shownName(b));
		return byName !== 0 ? byName : collator.compare(tieBreakOf(a), tieBreakOf(b));
	};
	const shelves = [];
	if (yours.length > 0) shelves.push({
		id: YOUR_DECKS_SHELF_ID,
		title: "Your decks",
		items: [...yours].sort(cmp)
	});
	for (const letter of [...byLetter.keys()].sort()) shelves.push({
		id: `az:${letter}`,
		title: letter,
		items: [...byLetter.get(letter)].sort(cmp)
	});
	return shelves;
}
/** Id of the shelf the tested community decks sit on. */
var TESTED_DECKS_SHELF_ID = "tested-decks";
/**
* "Your decks" holds every deck with no pack of its own, which now includes the community decks the player never made.
* Moves those onto a shelf of their own at the very end, so a shelf's title never claims a deck is the player's when it
* is a MarvelCDB author's, and the 60-odd community decks do not push the precons off the first screen.
*/
function withTestedShelf(shelves, isTested) {
	const out = [];
	const tested = [];
	for (const shelf of shelves) {
		if (shelf.id !== "your-decks") {
			out.push(shelf);
			continue;
		}
		const mine = shelf.items.filter((item) => !isTested(item));
		tested.push(...shelf.items.filter(isTested));
		if (mine.length > 0) out.push({
			...shelf,
			items: mine
		});
	}
	if (tested.length > 0) out.push({
		id: TESTED_DECKS_SHELF_ID,
		title: "Tested community decks",
		items: tested
	});
	return out;
}
// src/view/shelf-drill.ts
var ALL_PACKS = { packId: null };
/** Opens `packId` as a full grid — the shelf header or its "SEE ALL N ▸" chip. */
function drillIntoPack(packId) {
	return { packId };
}
/** "◂ ALL PACKS" — back to every shelf. */
function drillOut() {
	return ALL_PACKS;
}
// src/view/filters-layout.ts
/**
* Game width under which the chips go behind the Filters button, for every input. 1000 sits between the 768 phone
* break (`formFactorFor`) and the 1024 tablet reference viewport: a tablet held landscape keeps its chips, a
* narrowed window or a couch-scaled game (which shrinks the effective game width) folds them away.
*/
var FILTERS_BREAKPOINT = 1e3;
/**
* Choose a scenario's own breakpoint: its 21+ pack chips wrap to about six rows at a 1024 tablet and leave the shelves a
* cropped strip, so a tablet folds them behind the Filters button too (the owner's tablet check, 2026-11-27).
*/
var SCENARIO_FILTERS_BREAKPOINT = 1100;
/** Whether the chips are behind the Filters button at this size: always in pad mode, else below the breakpoint. */
function filtersBehindButton(gameWidth, padMode, breakpoint = FILTERS_BREAKPOINT) {
	return padMode || gameWidth < breakpoint;
}
/**
* The button's text: "Filters", or "Filters (2)" with filters set, then ▸ shut or ▾ open. In English unless a
* translated screen asks for its language (#390: Choose a scenario and Take your seats do).
*/
function filtersLabel(activeCount, open, lang = "en") {
	return t("filters.label", {
		active: activeCount > 0 ? ` (${activeCount})` : "",
		arrow: open ? "▾" : "▸"
	}, lang);
}
// src/scenes/pad-filters.ts
/**
* The filter chips' fold on Scenario select and Take your seats (`view/filters-layout.ts` has the rules): behind a
* Filters button while a controller is in use or below the width breakpoint, opened and closed with Y (pad) or the
* button. One per scene.
*/
var PadFilters = class {
	breakpoint;
	#opened = false;
	#lastBehind = null;
	/** `onChange`: pad mode began or ended, so the scene redraws with or without the chips. */
	constructor(scene, onChange, breakpoint) {
		this.breakpoint = breakpoint;
		let lastPad = this.padMode;
		const off = onInputDeviceChange(() => {
			const now = this.padMode;
			if (now === lastPad) return;
			lastPad = now;
			this.#opened = false;
			if (scene.sys.isActive()) onChange();
		});
		scene.events.once(__webpack_exports__default.Scenes.Events.SHUTDOWN, off);
	}
	/** A controller is the input in use (the "Show hints for" setting can pin it). */
	get padMode() {
		return padModeFor(padInputTracked(), appSession().settings.glyphSource);
	}
	/** Whether the chips are behind the Filters button at this game width. Crossing the breakpoint shuts them again. */
	behindButton(gameWidth) {
		const behind = filtersBehindButton(gameWidth, this.padMode, this.breakpoint);
		if (behind !== this.#lastBehind) {
			this.#lastBehind = behind;
			this.#opened = false;
		}
		return behind;
	}
	/** Whether the chips are folded away right now: behind the button and not opened. */
	folded(gameWidth) {
		return this.behindButton(gameWidth) && !this.#opened;
	}
	/** Opens the chips if folded, folds them if open. */
	toggle() {
		this.#opened = !this.#opened;
	}
	open() {
		this.#opened = true;
	}
	/** Back to folded (a new visit to the screen). */
	reset() {
		this.#opened = false;
		this.#lastBehind = null;
	}
};
// src/view/shelf-folds.ts
var SHELF_FOLDS_KEY_PREFIX = "mc-shelf-folds-";
var browserStorage = () => {
	try {
		return typeof localStorage === "undefined" ? null : localStorage;
	} catch {
		return null;
	}
};
var shelfFoldsKey = (list) => `${SHELF_FOLDS_KEY_PREFIX}${list}`;
/** The shelf ids folded in `list`; empty when nothing was ever folded or the stored value is not a list of strings. */
function loadShelfFolds(list, storage = browserStorage()) {
	try {
		const raw = storage?.getItem(shelfFoldsKey(list));
		if (!raw) return /* @__PURE__ */ new Set();
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? new Set(parsed.filter((id) => typeof id === "string")) : /* @__PURE__ */ new Set();
	} catch {
		return /* @__PURE__ */ new Set();
	}
}
function saveShelfFolds(list, folded, storage = browserStorage()) {
	try {
		storage?.setItem(shelfFoldsKey(list), JSON.stringify([...folded].sort()));
	} catch {}
}
/** `folded` with `shelfId` folded if it was open, opened if it was folded. */
function toggleShelfFold(folded, shelfId) {
	const next = new Set(folded);
	if (!next.delete(shelfId)) next.add(shelfId);
	return next;
}
/** `folded` with `shelfId` open (a Random landing there must be seen). */
function unfoldShelf(folded, shelfId) {
	if (!folded.has(shelfId)) return folded;
	const next = new Set(folded);
	next.delete(shelfId);
	return next;
}
/**
* The shelves with the folded ones marked `collapsed`. A search or a chip is the player asking to see matches, so
* while `filtering` nothing is folded away (the folds come back when the filter clears).
*/
function foldShelves(shelves, folded, filtering) {
	if (filtering || folded.size === 0) return shelves;
	return shelves.map((shelf) => folded.has(shelf.id) ? {
		...shelf,
		collapsed: true
	} : shelf);
}
/** The items on the shelves that are open, in reading order: the ones that have focus stops. */
function openShelfItems(shelves) {
	return shelves.flatMap((shelf) => shelf.collapsed ? [] : shelf.items);
}
/**
* The list's focus keys in reading order: each shelf's header stop (`<headerPrefix>:<shelfId>`), then its cards'
* stops (`<cardPrefix>:<itemId>`) unless it is folded, which skips them. `headerExtras` names a shelf's other header
* stops (its "See all"), which come right after the header's own.
*/
function shelfFocusKeys(shelves, headerPrefix, cardPrefix, idOf, headerExtras = () => []) {
	return shelves.flatMap((shelf) => [
		`${headerPrefix}:${shelf.id}`,
		...headerExtras(shelf),
		...shelf.collapsed ? [] : shelf.items.map((item) => `${cardPrefix}:${idOf(item)}`)
	]);
}
// src/view/focus-areas.ts
function areaOf(key, areas) {
	if (key === null) return null;
	if (areas.filters.includes(key)) return "filters";
	if (areas.list.includes(key)) return "list";
	return null;
}
/** Remembers the list stop focus left, so a jump back to the list returns to it. */
var AreaJump = class {
	#left = null;
	/**
	* Y: from the filters, to the list item left (or the list's first stop); from anywhere else, to the filters, noting
	* the list stop it came from. Null when there is nowhere to go.
	*/
	toggle(focus, areas) {
		if (areaOf(focus, areas) === "filters") return this.#listTarget(areas);
		return this.toFilters(focus, areas);
	}
	/** B inside the list (or Y from outside the filters): to the first filter chip. Null when the screen has none. */
	toFilters(focus, areas) {
		if (areas.entry === null) return null;
		if (areaOf(focus, areas) === "list") this.#left = focus;
		return areas.entry;
	}
	/** The list stop focus left (or the list's first stop): where a collapse of the filters returns focus to. */
	toList(areas) {
		return this.#listTarget(areas);
	}
	#listTarget(areas) {
		if (this.#left !== null && areas.list.includes(this.#left)) return this.#left;
		return areas.list[0] ?? null;
	}
};
export { cycleShelvesOf as _, openShelfItems as a, withTestedShelf as b, toggleShelfFold as c, SCENARIO_FILTERS_BREAKPOINT as d, filtersLabel as f, azShelvesOf as g, drillOut as h, loadShelfFolds as i, unfoldShelf as l, drillIntoPack as m, areaOf as n, saveShelfFolds as o, ALL_PACKS as p, foldShelves as r, shelfFocusKeys as s, AreaJump as t, PadFilters as u, flattenShelves as v, shelvesOf as y };
