import { t as notifySaveDataChanged } from "./save-data-changed-uh6zJI-g.js";
var PREFS_KEY = "mc-guide";
var SILENCED_WARNING_KEYS = [
	"schemeFinish",
	"lethal",
	"schemeClose",
	"flipDanger",
	"wastedPay"
];
var DEFAULT_TUTORIAL_PROGRESS = {
	lessonsDone: [],
	finished: false,
	skipped: false
};
var defaultGuidePrefs = {
	level: "full",
	chooserSeen: false,
	tutorial: DEFAULT_TUTORIAL_PROGRESS,
	aspectLessonsDone: [],
	silencedWarnings: [],
	seenTips: []
};
function isGuideLevel(value) {
	return value === "full" || value === "hints" || value === "off";
}
function stringArray(value) {
	return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
}
function parseTutorialProgress(value) {
	if (typeof value !== "object" || value === null) return DEFAULT_TUTORIAL_PROGRESS;
	const record = value;
	return {
		lessonsDone: stringArray(record.lessonsDone),
		finished: typeof record.finished === "boolean" ? record.finished : DEFAULT_TUTORIAL_PROGRESS.finished,
		skipped: typeof record.skipped === "boolean" ? record.skipped : DEFAULT_TUTORIAL_PROGRESS.skipped
	};
}
function parseSilencedWarnings(value) {
	const strings = stringArray(value);
	return SILENCED_WARNING_KEYS.filter((key) => strings.includes(key));
}
/** Tolerant of anything: a missing key, bad JSON or a wrong field type falls back to that field's default. */
function parseGuidePrefs(raw) {
	if (!raw) return defaultGuidePrefs;
	let data;
	try {
		data = JSON.parse(raw);
	} catch {
		return defaultGuidePrefs;
	}
	if (typeof data !== "object" || data === null) return defaultGuidePrefs;
	const record = data;
	return {
		level: isGuideLevel(record.level) ? record.level : defaultGuidePrefs.level,
		chooserSeen: typeof record.chooserSeen === "boolean" ? record.chooserSeen : defaultGuidePrefs.chooserSeen,
		tutorial: parseTutorialProgress(record.tutorial),
		aspectLessonsDone: stringArray(record.aspectLessonsDone),
		silencedWarnings: parseSilencedWarnings(record.silencedWarnings),
		seenTips: stringArray(record.seenTips)
	};
}
/** Reads `mc-guide` from `localStorage`, falling back to `defaultGuidePrefs` when it's missing, throws or is junk. */
function loadGuidePrefs() {
	try {
		return parseGuidePrefs(globalThis.localStorage?.getItem(PREFS_KEY) ?? null);
	} catch {
		return defaultGuidePrefs;
	}
}
/** Writes `prefs` to `localStorage`. Swallows private-mode/quota errors: the choice still holds for this session. */
function saveGuidePrefs(prefs) {
	try {
		globalThis.localStorage?.setItem(PREFS_KEY, JSON.stringify({
			version: 1,
			...prefs
		}));
		notifySaveDataChanged("progress");
	} catch {}
}
/** True before the first-run chooser has shown (no `mc-guide` record, or one that never marked it seen). */
function isFirstLaunch(prefs) {
	return !prefs.chooserSeen;
}
/**
* Sets the guide level. Switching from `off` back to `full` resets `seenTips`, so opportunistic tips (§5.3) fire
* again the way they would for a player turning the guide on for the first time (adapted from the parked
* prototype's `resetSeenTips`, cf134edf `teaching/teaching-prefs.ts`).
*/
function withLevel(prefs, level) {
	const resetTips = prefs.level === "off" && level === "full";
	return {
		...prefs,
		level,
		chooserSeen: true,
		seenTips: resetTips ? [] : prefs.seenTips
	};
}
/** Adds `lessonId` to the tutorial's completed lessons, if it isn't there already. */
function markLessonDone(prefs, lessonId) {
	if (prefs.tutorial.lessonsDone.includes(lessonId)) return prefs;
	return {
		...prefs,
		tutorial: {
			...prefs.tutorial,
			lessonsDone: [...prefs.tutorial.lessonsDone, lessonId]
		}
	};
}
/** Marks the scripted tutorial finished (all five lessons done in order). */
function markTutorialFinished(prefs) {
	return {
		...prefs,
		tutorial: {
			...prefs.tutorial,
			finished: true
		}
	};
}
/** Marks the scripted tutorial skipped (§3.10: "Skip lesson" ends scripted lessons for this game). */
function markTutorialSkipped(prefs) {
	return {
		...prefs,
		tutorial: {
			...prefs.tutorial,
			skipped: true
		}
	};
}
/** Adds `aspectId` to the completed aspect lessons, if it isn't there already. */
function markAspectLessonDone(prefs, aspectId) {
	if (prefs.aspectLessonsDone.includes(aspectId)) return prefs;
	return {
		...prefs,
		aspectLessonsDone: [...prefs.aspectLessonsDone, aspectId]
	};
}
/** Turns off a hint warning ("Don't warn me about this again"). */
function silenceWarning(prefs, key) {
	if (prefs.silencedWarnings.includes(key)) return prefs;
	return {
		...prefs,
		silencedWarnings: [...prefs.silencedWarnings, key]
	};
}
/** Turns a silenced warning back on (Settings lists the silenced ones, per docs/guided-mode.md §3.5). */
function unsilenceWarning(prefs, key) {
	if (!prefs.silencedWarnings.includes(key)) return prefs;
	return {
		...prefs,
		silencedWarnings: prefs.silencedWarnings.filter((k) => k !== key)
	};
}
/** Adds `tipId` to the seen opportunistic tips, if it isn't there already. */
function markTipSeen(prefs, tipId) {
	if (prefs.seenTips.includes(tipId)) return prefs;
	return {
		...prefs,
		seenTips: [...prefs.seenTips, tipId]
	};
}
export { markAspectLessonDone as a, markTutorialFinished as c, saveGuidePrefs as d, silenceWarning as f, loadGuidePrefs as i, markTutorialSkipped as l, withLevel as m, defaultGuidePrefs as n, markLessonDone as o, unsilenceWarning as p, isFirstLaunch as r, markTipSeen as s, SILENCED_WARNING_KEYS as t, parseGuidePrefs as u };
