import { i as t } from "./translate-7QrPtBxA.js";
import { t as LOSS_LABELS } from "./player-stats-model-BG1toRls.js";
// src/global-stats/global-stats-model.ts
var plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
var percent = (part, whole) => whole > 0 ? `${Math.round(part / whole * 100)}%` : "–";
/** A row's losses in the order Your stats draws them. */
function lossesOf(row) {
	const losses = Object.keys(LOSS_LABELS).filter((cause) => (row.causes[cause] ?? 0) > 0).map((cause) => ({
		cause,
		label: LOSS_LABELS[cause],
		count: row.causes[cause]
	}));
	return losses.length > 0 ? { losses } : {};
}
function sectionOf(id, title, noun, many, rows, nameOf, rowId, keyIsCard = false) {
	const named = rows.flatMap((row) => {
		const name = nameOf(row.key);
		return name === void 0 ? [] : [{
			row,
			name
		}];
	}).sort((a, b) => b.row.games - a.row.games || a.name.localeCompare(b.name));
	if (named.length === 0) return null;
	const stats = named.map(({ row, name }) => ({
		kind: "stat",
		id: `${rowId}:${row.key}`,
		label: name,
		value: percent(row.wins, row.games),
		detail: plural(row.games, "game"),
		...keyIsCard ? { cardId: row.key } : {},
		...lossesOf(row)
	}));
	return {
		id,
		title,
		count: plural(stats.length, noun, many),
		rows: stats
	};
}
/** A villain name this build knows, each part of a " & " join checked; with no lookup nothing is kept. */
var knownVillain = (names) => (name) => names.isVillain && name.split(" & ").every((part) => names.isVillain(part)) ? name : void 0;
function globalSectionsOf(stats, names) {
	return [
		sectionOf("global:heroes", "Heroes", "hero", "heroes", stats.heroes, (id) => names.cardName(id), "global:hero", true),
		sectionOf("global:villains", "Villains", "villain", "villains", stats.villains, knownVillain(names), "global:villain"),
		sectionOf("global:encounter", "Encounter", "modular set", "modular sets", stats.modulars, (id) => names.setName?.(id), "global:set")
	].filter((section) => section !== null);
}
/** One villain's decks, so `againstVillainOf` reads the world's numbers the way it reads yours. */
var globalVillainDecksOf = (cards) => ({
	wins: cards.wins,
	losses: cards.losses,
	inWins: cards.inWins,
	inLosses: cards.inLosses
});
// src/view/global-stats-ui.ts
/**
* The words and small decisions behind the global win rates on screen: the one-time ask, the Settings row, the "You /
* Everyone" source on Your stats and the deck builder, and the notes each state of a load gets. Pure: no Phaser, no
* storage and no network (`global-stats/` holds those).
*/
/** Settings, spelled with the on-screen labels (tab "More", row "Save data", this row). */
var globalRowTitle = () => t("global.globalRowTitle");
/** The Settings row's one line of detail: the state first, then what it does. */
var globalRowDetail = (consent) => t(consent === "on" ? "global.detailOn" : "global.detailOff");
var globalRowButton = (consent) => consent === "on" ? t("global.turnOff") : t("global.turnOn");
var globalRowFailed = () => t("global.globalRowFailed");
/** The Your stats tabs that can show everyone's numbers, and the global section each reads. */
var GLOBAL_SECTION_OF = {
	heroes: "global:heroes",
	villains: "global:villains",
	encounter: "global:encounter"
};
var hasGlobalSource = (tab) => GLOBAL_SECTION_OF[tab] !== void 0;
/** The tabs Everyone has, always, whatever games the player has of their own. */
var GLOBAL_TABS = [
	{
		id: "heroes",
		label: "Heroes"
	},
	{
		id: "villains",
		label: "Villains"
	},
	{
		id: "encounter",
		label: "Encounter"
	}
];
/** The tab row for `source`: Everyone's three, or the player's own tabs (`statsTabsOf`). */
var statsTabsFor = (source, own) => source === "everyone" ? GLOBAL_TABS : own;
/**
* Chooses `to`. Everyone from a tab it lacks goes to Villains and remembers where it came from; You goes back to that
* tab if the player still has it, else Overview.
*/
function switchSource(state, to, ownTabs) {
	if (to === state.source) return settleSource(state);
	if (to === "everyone") return settleSource({
		source: "everyone",
		tab: state.tab,
		cameFrom: state.tab
	});
	return {
		source: "you",
		tab: state.cameFrom !== null && ownTabs.includes(state.cameFrom) ? state.cameFrom : "overview",
		cameFrom: null
	};
}
/** Everyone on a tab it has no data for (kept from an earlier visit) moves to Villains. */
function settleSource(state) {
	if (state.source === "everyone" && !hasGlobalSource(state.tab)) return {
		source: "everyone",
		tab: "villains",
		cameFrom: state.cameFrom ?? state.tab
	};
	return state;
}
var shareLabel = () => t("global.shareLabel");
var shareLine = () => t("global.shareLine");
var sharingOnLabel = () => t("global.sharingOnLabel");
var NOTE_READING = "Reading everyone's games…";
var NOTE_UNAVAILABLE = "Everyone's numbers aren't available right now.";
var NOTE_STALE = "From earlier: everyone's numbers can't be refreshed right now.";
var NOTE_EMPTY = "Rows appear once a villain, hero or set has 20 shared games.";
/** `NOTE_EMPTY` with how many games are shared so far, when that is known (`null`: it is not). */
var emptyNoteOf = (games) => games === null ? NOTE_EMPTY : `${NOTE_EMPTY} ${games} ${games === 1 ? "game" : "games"} shared so far.`;
var NOTE_FILTERS = "Your filters apply to You only. Everyone is not filtered.";
/** What Everyone shows on `tab` for this load state. `filtered`: the You filters are set (they do not apply here). */
function globalTabViewOf(state, tab, names, filtered) {
	const lead = filtered ? [NOTE_FILTERS] : [];
	switch (state.kind) {
		case "idle":
		case "reading": return {
			notes: [...lead, NOTE_READING],
			section: null
		};
		case "unavailable": return {
			notes: [...lead, NOTE_UNAVAILABLE],
			section: null
		};
		case "none": return {
			notes: [...lead, emptyNoteOf(null)],
			section: null
		};
		case "ready": {
			const id = GLOBAL_SECTION_OF[tab];
			const section = globalSectionsOf(state.data, names).find((s) => s.id === id) ?? null;
			return {
				notes: [
					...lead,
					...state.stale ? [NOTE_STALE] : [],
					...section ? [] : [emptyNoteOf(state.data.games)]
				],
				section
			};
		}
	}
}
var AGAINST_LABELS = {
	yours: "Your decks",
	everyone: "Everyone"
};
var AGAINST_NOTE_READING = "Reading everyone's decks…";
var AGAINST_NOTE_NONE = "Rows appear once this villain has 20 shared games.";
/** Where sharing is turned on when the deck builder's block has no room for the button. */
var AGAINST_NOTE_SHARE_IN_SETTINGS = "Sharing is off. Turn it on in Settings > More > Save data.";
/** Your decks has no villain faced yet. */
var AGAINST_NOTE_FINISH = "Finish a game to see your decks here. Everyone works now.";
var AGAINST_NOTE_UNAVAILABLE = "Everyone's numbers aren't available right now.";
var AGAINST_NOTE_STALE = "From earlier: can't be refreshed right now.";
export { statsTabsFor as _, AGAINST_NOTE_SHARE_IN_SETTINGS as a, globalRowButton as c, globalRowTitle as d, globalTabViewOf as f, sharingOnLabel as g, shareLine as h, AGAINST_NOTE_READING as i, globalRowDetail as l, shareLabel as m, AGAINST_NOTE_FINISH as n, AGAINST_NOTE_STALE as o, settleSource as p, AGAINST_NOTE_NONE as r, AGAINST_NOTE_UNAVAILABLE as s, AGAINST_LABELS as t, globalRowFailed as u, switchSource as v, globalVillainDecksOf as y };
