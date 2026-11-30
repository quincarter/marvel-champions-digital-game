import { d as hit } from "./tokens-73oS1jOt.js";
import { t as CLIENT_VERSION } from "./version-CV8y2rRT.js";
import { s as artLanguageNow } from "./art-source-BkYxbMUr.js";
import { i as t } from "./translate-7QrPtBxA.js";
import { E as isPlayPlatform } from "./log-lines-BpMwm75_.js";
import { p as writtenByNewerApp } from "./game-storage-DtGzLCd2.js";
import { n as gameLabelOf } from "./continue-label-Wy4wmbIM.js";
// src/view/play-platform-mark.ts
var ICONS = {
	web: [
		{
			kind: "ring",
			cx: 12,
			cy: 12,
			r: 10,
			w: 2
		},
		{
			kind: "ellipse",
			cx: 12,
			cy: 12,
			rx: 4.5,
			ry: 10,
			w: 1.6
		},
		{
			kind: "line",
			x1: 2,
			y1: 12,
			x2: 22,
			y2: 12,
			w: 1.6
		},
		{
			kind: "line",
			x1: 4,
			y1: 7,
			x2: 20,
			y2: 7,
			w: 1.4
		},
		{
			kind: "line",
			x1: 4,
			y1: 17,
			x2: 20,
			y2: 17,
			w: 1.4
		}
	],
	windows: [
		{
			kind: "fillBox",
			x: 2.5,
			y: 3.5,
			width: 8.5,
			height: 8
		},
		{
			kind: "fillBox",
			x: 13,
			y: 3.5,
			width: 8.5,
			height: 8
		},
		{
			kind: "fillBox",
			x: 2.5,
			y: 13,
			width: 8.5,
			height: 8
		},
		{
			kind: "fillBox",
			x: 13,
			y: 13,
			width: 8.5,
			height: 8
		}
	],
	macos: [
		{
			kind: "box",
			x: 4,
			y: 3.5,
			width: 16,
			height: 12,
			w: 2
		},
		{
			kind: "fillBox",
			x: 1.5,
			y: 18,
			width: 21,
			height: 2.5
		},
		{
			kind: "box",
			x: 9.5,
			y: 7,
			width: 5,
			height: 5,
			w: 1.4
		},
		{
			kind: "dot",
			cx: 8.7,
			cy: 6.2,
			r: 1.2
		},
		{
			kind: "dot",
			cx: 15.3,
			cy: 6.2,
			r: 1.2
		},
		{
			kind: "dot",
			cx: 8.7,
			cy: 12.8,
			r: 1.2
		},
		{
			kind: "dot",
			cx: 15.3,
			cy: 12.8,
			r: 1.2
		}
	],
	linux: [
		{
			kind: "box",
			x: 2,
			y: 4,
			width: 20,
			height: 16,
			w: 2
		},
		{
			kind: "line",
			x1: 6,
			y1: 9,
			x2: 10,
			y2: 12,
			w: 2
		},
		{
			kind: "line",
			x1: 10,
			y1: 12,
			x2: 6,
			y2: 15,
			w: 2
		},
		{
			kind: "line",
			x1: 12.5,
			y1: 15.5,
			x2: 18,
			y2: 15.5,
			w: 2
		}
	],
	android: [
		{
			kind: "box",
			x: 6.5,
			y: 1.5,
			width: 11,
			height: 21,
			w: 2
		},
		{
			kind: "dot",
			cx: 12,
			cy: 5,
			r: 1.2
		},
		{
			kind: "line",
			x1: 10,
			y1: 19,
			x2: 14,
			y2: 19,
			w: 1.6
		}
	],
	ios: [
		{
			kind: "box",
			x: 6.5,
			y: 1.5,
			width: 11,
			height: 21,
			w: 2
		},
		{
			kind: "line",
			x1: 9.5,
			y1: 4.5,
			x2: 14.5,
			y2: 4.5,
			w: 2.4
		},
		{
			kind: "dot",
			cx: 12,
			cy: 19,
			r: 1.3
		}
	]
};
var NAMES = {
	web: "a browser",
	windows: "Windows",
	macos: "macOS",
	linux: "Linux",
	android: "Android",
	ios: "iOS"
};
/** The mark for a save's `lastPlayedOn`, or null for a save with none (older saves): no icon, no label. */
function playPlatformMarkOf(lastPlayedOn) {
	const platform = lastPlayedOn?.platform;
	if (!lastPlayedOn || !isPlayPlatform(platform)) return null;
	const shapes = ICONS[platform];
	const device = typeof lastPlayedOn.device === "string" ? lastPlayedOn.device.trim() : "";
	const base = `${platform === "web" ? "Played in" : "Played on"} ${NAMES[platform]}`;
	return {
		platform,
		label: device ? `${base} (${device})` : base,
		shapes
	};
}
/** Space around the icon, and the largest it is drawn. */
var EDGE = 14;
var GAP = 8;
var MAX_SIZE = 28;
/** Where a mark sits inside a control's `rect`: at its left edge, centered vertically, never past the control's height. */
function playPlatformSlotIn(rect) {
	const size = Math.max(16, Math.min(MAX_SIZE, rect.height - 28 + 8));
	return {
		box: {
			x: rect.x + EDGE,
			y: rect.y + (rect.height - size) / 2,
			width: size,
			height: size
		},
		labelInset: EDGE + size + GAP
	};
}
// src/view/games-list-model.ts
/**
* The "In-progress games" list (device sync, #276): several games can be in progress at once, so the Title offers
* Continue for the newest and a list for the rest. Plain data and geometry here; `ui/games-list.ts` draws it.
*
* A row says which game it is (`gameLabelOf`), where it was last played (the platform mark), its round and when it
* was last played. Guided lesson saves never reach this list (`EngineSessionCore.activeSaves`).
*/
/**
* Whether the title offers the list: when some game in progress is not the one Continue already offers. With one game,
* Continue is that game; but with Continue on a tutorial (not in the list) and a Rhino game in progress, the list is
* the only way to Rhino, so it shows even for a single row.
*/
function shouldShowGamesList(gameIds, continueId) {
	return gameIds.some((id) => id !== continueId);
}
var MINUTE = 6e4;
var HOUR = 60 * MINUTE;
var DAY = 24 * HOUR;
/** Midnight at the start of `at`'s local day. */
var dayStart = (at) => {
	const d = new Date(at);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
/**
* "just now", "5 min. ago", "3 hr. ago", "yesterday", "3 days ago", "2 wk. ago", then a short date, in the app's
* language: the words come from `Intl.RelativeTimeFormat` (short style, `numeric: "auto"` for "yesterday").
*/
function relativeTimeOf(then, now, lang = artLanguageNow()) {
	const elapsed = now - then;
	if (elapsed < MINUTE) return t("games.justNow", void 0, lang);
	const format = new Intl.RelativeTimeFormat(lang, {
		numeric: "auto",
		style: "short"
	});
	if (elapsed < HOUR) return format.format(-Math.floor(elapsed / MINUTE), "minute");
	const days = Math.round((dayStart(now) - dayStart(then)) / DAY);
	if (days <= 0) return format.format(-Math.floor(elapsed / HOUR), "hour");
	if (days < 7) return format.format(-days, "day");
	if (days < 35) return format.format(-Math.floor(days / 7), "week");
	return new Date(then).toLocaleDateString(lang, {
		day: "numeric",
		month: "short",
		year: "numeric"
	});
}
/** One row per save, most recently played first. `appVersion` is this build's (default `CLIENT_VERSION`). */
function gameRowsOf(saves, names, now, appVersion = CLIENT_VERSION) {
	return [...saves].sort((a, b) => b.updatedAt - a.updatedAt).map((save) => ({
		id: save.id,
		title: gameLabelOf(save.config, names),
		kicker: save.campaignId === null ? null : t("games.campaign", { name: names.campaignName(save.campaignId) ?? save.campaignId }),
		detail: `${t("games.round", { n: save.round })} · ${relativeTimeOf(save.updatedAt, now)}`,
		needsUpdate: writtenByNewerApp(save, appVersion),
		save
	}));
}
var ROW_PAD = 12;
var REMOVE_WIDTH = 96;
var NARROW_BUTTON_WIDTH = 76;
/** Where the parts of the row at `row` sit. */
function gameRowParts(row) {
	const bottom = row.y + row.height - 8;
	const small = row.width < 420 ? NARROW_BUTTON_WIDTH : REMOVE_WIDTH;
	const remove = {
		x: row.x + row.width - ROW_PAD - small,
		y: bottom - hit.primary + (hit.primary - hit.target) / 2,
		width: small,
		height: hit.target
	};
	const watch = {
		...remove,
		x: remove.x - 12 - small
	};
	const resume = {
		x: row.x + ROW_PAD,
		y: bottom - hit.primary,
		width: watch.x - 12 - (row.x + ROW_PAD),
		height: hit.primary
	};
	const iconInset = 50;
	return {
		iconInset,
		text: {
			x: row.x + iconInset,
			y: row.y + 8,
			width: row.x + row.width - ROW_PAD - (row.x + iconInset),
			height: resume.y - 4 - (row.y + 8)
		},
		resume,
		remove,
		watch
	};
}
/** The list's rows laid down the viewport at scroll offset 0, and the content height they need. */
function gameRowRects(viewport, count) {
	return {
		rows: Array.from({ length: count }, (_, i) => ({
			x: viewport.x,
			y: viewport.y + i * 132,
			width: viewport.width - 10,
			height: 124
		})),
		height: Math.max(0, count * 132 - 8)
	};
}
/** The in-page "Remove this game?" question inside `area`: the words above, "Keep it" and "Remove" side by side. */
function removeConfirmParts(area) {
	const buttonY = area.y + area.height - hit.primary;
	const half = (area.width - 12) / 2;
	return {
		message: {
			x: area.x,
			y: area.y,
			width: area.width,
			height: Math.max(0, buttonY - 12 - area.y)
		},
		keep: {
			x: area.x,
			y: buttonY,
			width: half,
			height: hit.primary
		},
		remove: {
			x: area.x + half + 12,
			y: buttonY,
			width: half,
			height: hit.primary
		}
	};
}
export { shouldShowGamesList as a, removeConfirmParts as i, gameRowRects as n, playPlatformMarkOf as o, gameRowsOf as r, playPlatformSlotIn as s, gameRowParts as t };
