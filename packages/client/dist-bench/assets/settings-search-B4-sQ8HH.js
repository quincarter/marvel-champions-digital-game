import { a as isSubsequence, d as typoLimitOf, l as rankDocuments, n as droppedLettersOf, o as normalizeText, r as editDistance, s as prepareDocuments } from "./deck-search-BIRMHXTh.js";
import { _ as setArtLanguage } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { a as glyphSourceRowInfoOf, b as padRowsOf, c as keyboardGroupsOf, g as nintendoToggleInfoOf, l as keyboardHandRowInfoOf, n as controllerStateOf, o as hintSizeRowInfoOf, s as hintsToggleInfoOf, v as padFamilyRowInfoOf, y as padLayerSectionsOf } from "./controls-rows-CWwK1_D1.js";
import { t as progressionGuideOf } from "./progression-guide-BmmkNL3C.js";
import { c as villainPhaseOrder, r as everyGlossaryEntry } from "./rules-reference-B2qmc0io.js";
import { c as importRowTitle, i as exportRowTitle, r as exportRowDetail, s as importRowDetail } from "./save-data-model-VtjobiSa.js";
import { l as sendRowDetail, o as receiveRowDetail, s as receiveRowTitle, u as sendRowTitle } from "./save-transfer-model-C7fqJqX7.js";
import { E as syncRowTitle, T as syncRowDetail } from "./sync-model-BOIMIeob.js";
import { d as globalRowTitle, l as globalRowDetail } from "./global-stats-ui-Cuy38Dcg.js";
import { l as unlockAllRowOf, r as printAndPlayRowOf, u as unlockListRowsOf } from "./unlocks-model-OJujmMci.js";
import { c as Unlocks } from "./unlocks-CShbzcl5.js";
import { t as ASPECT_GUIDES } from "./aspects-r_ZbQDO6.js";
import { t as TUTORIAL_LESSONS } from "./tutorial-lessons-DysqgprR.js";
// src/view/settings-search.ts
/**
* Search across Settings and every page nested under it (#576): one flat list of entries, ranked by
* `view/deck-search.ts`, each saying what it is, where it lives and where a press goes. All of it runs in
* `workers/settings-search.worker.ts`, through `view/settings-search-client.ts`: the scene sends what its rows say and
* gets back results ready to draw.
*
* `matchRangesOf` says which letters to mark in a result. It follows the ranking's own tiers, so what is marked is what
* matched: the letters typed, else the word one typo away, else the letters in order across a name.
*/
/**
* Words a player might type for a setting that its title and description do not say. Searched with the description,
* never drawn, so they can be loose: "zoom" finds Card size, "rewind" finds Undo past your turn.
*/
var SETTINGS_KEYWORDS = {
	"undo-past-turn": [
		"undo",
		"rewind",
		"take back",
		"go back",
		"mistake",
		"misclick",
		"house rule",
		"cheat"
	],
	"manual-adjust": [
		"fix",
		"edit",
		"change",
		"override",
		"health",
		"threat",
		"counters",
		"bug",
		"misclick",
		"cheat",
		"creative",
		"modify"
	],
	"confirm-end-turn": [
		"end turn",
		"accidental",
		"prompt",
		"are you sure"
	],
	"card-size": [
		"zoom",
		"bigger",
		"smaller",
		"scale",
		"readable",
		"tiny"
	],
	"large-card-text": [
		"font",
		"text size",
		"readable",
		"accessibility",
		"bigger text"
	],
	"reduced-motion": [
		"animation",
		"motion sickness",
		"accessibility",
		"faster",
		"skip animation"
	],
	"sharper-text": [
		"blurry",
		"crisp",
		"fuzzy",
		"resolution",
		"font"
	],
	"live-watch": [
		"spectate",
		"share",
		"stream",
		"live",
		"link",
		"viewers",
		"discord"
	],
	"dark-mode": [
		"theme",
		"night",
		"colours",
		"colors",
		"light mode"
	],
	sound: [
		"audio",
		"mute",
		"music",
		"effects",
		"quiet"
	],
	"music-volume": [
		"audio",
		"loud",
		"quiet",
		"mute",
		"soundtrack"
	],
	"effects-volume": [
		"audio",
		"sfx",
		"sound effects",
		"loud",
		"quiet",
		"mute"
	],
	"music-shuffle": [
		"random",
		"playlist",
		"songs"
	],
	"villain-auto": [
		"villain turn",
		"automatic",
		"auto play",
		"skip",
		"wait"
	],
	"villain-speed": [
		"fast",
		"slow",
		"animation speed",
		"villain turn"
	],
	"villain-flip-speed": [
		"fast",
		"slow",
		"encounter cards",
		"reveal"
	],
	"villain-hold": [
		"pause",
		"wait",
		"encounter cards",
		"read"
	],
	"villain-flip": [
		"reveal",
		"encounter cards",
		"animation"
	],
	"villain-dock": [
		"villain turn",
		"panel",
		"window",
		"table"
	],
	"token-motion": ["first player", "animation"],
	"card-hover": [
		"mouse",
		"popover",
		"preview",
		"zoom"
	],
	"inspect-card": [
		"long press",
		"zoom",
		"preview",
		"portrait"
	],
	"hover-hero": [
		"mouse",
		"popover",
		"preview"
	],
	"hover-villain": [
		"mouse",
		"popover",
		"preview"
	],
	"deck-counts-hero": [
		"cards left",
		"deck size",
		"remaining"
	],
	"deck-counts-encounter": [
		"cards left",
		"deck size",
		"remaining"
	],
	"deck-boost-average": [
		"boost",
		"odds",
		"average"
	],
	"guide-level": [
		"tutorial",
		"hints",
		"help",
		"beginner",
		"coach"
	],
	"play-area-order": [
		"sort",
		"arrange",
		"layout"
	]
};
/** One entry per row Settings draws now, each under the tab it sits on. */
function settingsRowEntriesOf(tabs, rows) {
	return tabs.flatMap((tab) => tab.sections.flatMap((section) => section.items.flatMap((item) => {
		const row = rows.get(item);
		if (!row) return [];
		return [{
			id: `setting:${item}`,
			title: row.title,
			detail: row.detail,
			place: t("settings.searchPlace", { tab: tab.label }),
			target: {
				kind: "setting",
				item,
				tab: tab.id
			},
			...SETTINGS_KEYWORDS[item] ? { keywords: SETTINGS_KEYWORDS[item] } : {}
		}];
	})));
}
function rulesEntries() {
	return [...everyGlossaryEntry().map((entry) => ({
		id: `rules:${entry.id}`,
		title: entry.displayName,
		detail: entry.definition,
		place: "Rules reference",
		target: {
			kind: "rules",
			tab: "glossary",
			query: entry.displayName
		}
	})), ...villainPhaseOrder().map((step) => ({
		id: `rules-villain:${step.id}`,
		title: step.label,
		detail: step.detail,
		place: "Rules reference ▸ Villain phase",
		target: {
			kind: "rules",
			tab: "villainPhase"
		}
	}))];
}
function unlocksEntries(unlocks) {
	const row = (id, title, detail) => ({
		id: `unlocks:${id}`,
		title,
		detail,
		place: "Unlocks",
		target: {
			kind: "unlocks",
			row: id
		}
	});
	const all = unlockAllRowOf(unlocks);
	const printAndPlay = printAndPlayRowOf(unlocks);
	return [
		row("all", all.title, all.detail),
		row("pnp", printAndPlay.title, printAndPlay.detail),
		...unlockListRowsOf(unlocks).flatMap((item) => {
			if (item.kind === "section") return [];
			return [row(item.id, item.title, item.kind === "wave" ? item.status : item.detail)];
		}),
		...progressionGuideOf().map((section, index) => ({
			id: `unlocks-guide:${index}`,
			title: section.heading,
			detail: [...section.paragraphs, ...section.bullets].join(" "),
			place: "Unlocks ▸ How it works",
			target: {
				kind: "unlocks",
				guideSection: index
			}
		}))
	];
}
function saveDataEntries(globalConsent) {
	const row = (id, title, detail) => ({
		id: `save-data:${id}`,
		title,
		detail,
		place: "Save data",
		target: {
			kind: "saveData",
			row: id
		}
	});
	return [
		row("export", exportRowTitle(), exportRowDetail()),
		row("import", importRowTitle(), importRowDetail()),
		row("send", sendRowTitle(), sendRowDetail()),
		row("receive", receiveRowTitle(), receiveRowDetail()),
		row("sync", syncRowTitle(), syncRowDetail()),
		row("global", globalRowTitle(), globalRowDetail(globalConsent))
	];
}
function controlsEntries(settings, family, swap) {
	const entry = (id, title, detail, tab) => ({
		id: `controls:${tab}:${id}`,
		title,
		detail,
		place: `Controls ▸ ${tab === "controller" ? "Controller" : "Keyboard"}`,
		target: {
			kind: "controls",
			tab
		}
	});
	const labels = padFamilyRowInfoOf(settings);
	const nintendo = nintendoToggleInfoOf(settings, null);
	const hints = hintsToggleInfoOf(settings);
	const source = glyphSourceRowInfoOf(settings);
	const size = hintSizeRowInfoOf(settings);
	const hand = keyboardHandRowInfoOf(settings);
	return [
		entry("labels", labels.title, labels.detail, "controller"),
		entry("nintendo", nintendo.title, nintendo.detail, "controller"),
		entry("hints", hints.title, hints.detail, "controller"),
		entry("source", source.title, source.detail, "controller"),
		entry("hint-size", size.title, size.detail, "controller"),
		entry("hand", hand.title, hand.detail, "keyboard"),
		...padRowsOf(family, swap).map((row) => entry(row.id, row.action, row.note, "controller")),
		...padLayerSectionsOf(family, swap).flatMap((section) => section.rows.map((row) => entry(`${section.id}:${row.id}`, row.action, row.note, "controller"))),
		...keyboardGroupsOf(settings.keyboardHand).flatMap((group) => group.rows.map((row) => entry(`${group.id}:${row.id}`, row.action, row.note, "keyboard")))
	];
}
/** Your stats' tabs, in the words a player would look for. The numbers themselves are the player's, read off their saves. */
var STATS_TABS = [
	{
		tab: "overview",
		title: "Overview",
		detail: "Your record, games played, wins and losses, and win rate."
	},
	{
		tab: "heroes",
		title: "Heroes",
		detail: "Your record with each hero."
	},
	{
		tab: "villains",
		title: "Villains",
		detail: "Your record against each villain."
	},
	{
		tab: "aspects",
		title: "Aspects",
		detail: "How often you play each aspect, and how it goes."
	},
	{
		tab: "encounter",
		title: "Encounter",
		detail: "The encounter sets and side schemes you have met."
	},
	{
		tab: "records",
		title: "Records",
		detail: "Your best games, and the devices you have played on."
	},
	{
		tab: "all-cards",
		title: "Cards",
		detail: "The cards you play the most across every hero."
	},
	{
		tab: "cards",
		title: "Cards by hero",
		detail: "Each hero's most played, most used and rarely played cards."
	}
];
function statsEntries() {
	return STATS_TABS.map(({ tab, title, detail }) => ({
		id: `stats:${tab}`,
		title,
		detail,
		place: "Your stats",
		target: {
			kind: "stats",
			tab
		}
	}));
}
/** The "How to play" hub's lessons. It has no way in of its own here: a press goes to the Settings row that opens it. */
function howToPlayEntries() {
	const lesson = (id, title, detail, item) => ({
		id: `how-to-play:${id}`,
		title,
		detail,
		place: "Guide ▸ How to play",
		target: {
			kind: "setting",
			item,
			tab: "guide"
		}
	});
	return [...TUTORIAL_LESSONS.map((entry) => lesson(entry.id, entry.title, "A lesson in the tutorial.", "play-tutorial")), ...ASPECT_GUIDES.filter((guide) => guide.aspect !== "basic").map((guide) => lesson(guide.aspect, guide.name, guide.tagline, "aspect-lessons"))];
}
/** Every page below Settings. */
function nestedPageEntriesOf(input) {
	return [
		...rulesEntries(),
		...unlocksEntries(input.unlocks),
		...saveDataEntries(input.globalConsent),
		...input.controls ? controlsEntries(input.settings, input.family, input.swap) : [],
		...statsEntries(),
		...howToPlayEntries()
	];
}
/** Title first, then its description; the place last, so "sound" finds a row that only lives under Sound. */
function searchDocumentsOf(entries) {
	return entries.map((entry) => ({
		id: entry.id,
		primary: [entry.title],
		secondary: [entry.detail, ...entry.keywords ?? []],
		notes: [entry.place]
	}));
}
/** `text` folded as the ranking folds it, with where each folded letter came from. */
function foldedOf(text) {
	let folded = "";
	const at = [];
	for (let i = 0; i < text.length; i++) {
		const letter = normalizeText(text[i]);
		folded += letter;
		for (let n = 0; n < letter.length; n++) at.push(i);
	}
	return {
		text: folded,
		at
	};
}
function wordsWithPlaceOf(text) {
	return [...text.matchAll(/[a-z0-9]+/g)].map((m) => ({
		word: m[0],
		start: m.index,
		end: m.index + m[0].length
	}));
}
/** Where one query word matched in `folded`: the same order of preference as the ranking. */
function tokenRanges(token, folded, loose) {
	const words = wordsWithPlaceOf(folded);
	const atWordStart = words.filter(({ word }) => word.startsWith(token)).map(({ start }) => ({
		start,
		end: start + token.length
	}));
	if (atWordStart.length > 0) return atWordStart;
	const inside = [];
	for (let at = folded.indexOf(token); at >= 0; at = folded.indexOf(token, at + token.length)) inside.push({
		start: at,
		end: at + token.length
	});
	if (inside.length > 0) return inside;
	const limit = typoLimitOf(token);
	if (limit > 0) {
		const close = words.filter(({ word }) => word[0] === token[0] && (editDistance(token, word, limit) <= limit || word.length > token.length && editDistance(token, word.slice(0, token.length), limit) <= limit));
		if (close.length > 0) return close.map(({ start, end }) => ({
			start,
			end
		}));
	}
	const shorthand = words.filter(({ word }) => droppedLettersOf(token, word));
	if (shorthand.length > 0) return shorthand.map(({ start, end }) => ({
		start,
		end
	}));
	if (!loose || token.length < 5 || folded[0] !== token[0] || !isSubsequence(token, folded)) return [];
	const letters = [];
	let next = 0;
	for (let at = 0; at < folded.length && next < token.length; at++) {
		if (folded[at] !== token[next]) continue;
		letters.push({
			start: at,
			end: at + 1
		});
		next++;
	}
	return letters;
}
/**
* Which parts of `text` to mark for `query`: sorted, none overlapping, in `text`'s own positions. `loose` is for a
* title: the ranking only takes letters in order across a name.
*/
function matchRangesOf(text, query, loose = false) {
	const folded = foldedOf(text);
	const found = (normalizeText(query).match(/[a-z0-9]+/g) ?? []).flatMap((token) => tokenRanges(token, folded.text, loose)).map(({ start, end }) => ({
		start: folded.at[start],
		end: folded.at[end - 1] + 1
	})).sort((a, b) => a.start - b.start);
	const merged = [];
	for (const range of found) {
		const last = merged.at(-1);
		if (last && range.start <= last.end) last.end = Math.max(last.end, range.end);
		else merged.push({ ...range });
	}
	return merged;
}
/** Holds the index and answers queries: in the worker, or here where there is none. */
var SettingsSearchHost = class {
	#entries = /* @__PURE__ */ new Map();
	#documents = [];
	index(input) {
		const { settings, pad, globalConsent, controls } = input;
		setArtLanguage(input.language);
		const { family, swap } = controllerStateOf(settings, pad);
		const entries = [
			...settingsRowEntriesOf(input.tabs, new Map(input.rows)),
			...nestedPageEntriesOf({
				settings,
				unlocks: new Unlocks(input.unlocks),
				family,
				swap,
				globalConsent,
				controls
			}),
			...input.extra ?? []
		];
		this.#entries = new Map(entries.map((entry) => [entry.id, entry]));
		this.#documents = prepareDocuments(searchDocumentsOf(entries));
	}
	search(query) {
		if (!/[a-z0-9]/.test(normalizeText(query))) return [];
		return rankDocuments(this.#documents, query).flatMap(({ id }) => {
			const entry = this.#entries.get(id);
			if (!entry) return [];
			return [{
				entry,
				titleRanges: matchRangesOf(entry.title, query, true),
				detailRanges: matchRangesOf(entry.detail, query)
			}];
		});
	}
};
export { SettingsSearchHost };
