import { i as t } from "./translate-7QrPtBxA.js";
import { E as syncRowTitle } from "./sync-model-BOIMIeob.js";
// src/view/sync-setup-prompt.ts
/**
* The one-time "Set up cross-device sync?" prompt (issue #276, step 2), as plain decisions: whether it shows, what it
* says, and the two `localStorage` markers it keeps. `scenes/sync-setup-prompt.ts` draws it and
* `scenes/sync-setup-prompt-launch.ts` gathers the inputs and launches it.
*
* The markers deliberately do not start with `mc-`: every `mc-*` key travels in a save export and is synced, and
* "this device was asked" is about the device, like the recovery code's own `mcsync.code`.
*/
/** Set once the player has answered (Set up, Join or Not now); the prompt is never shown again after it. */
var SYNC_PROMPTED_KEY = "mcsync.prompted";
/** Set once a launch has looked at this device, so "the first launch after this update" is only ever one launch. */
var SYNC_SEEN_KEY = "mcsync.seen";
var syncSetupTitle = () => t("syncPrompt.title");
var syncSetupBody = () => t("syncPrompt.body");
/** Where the settings live, spelled with the on-screen labels (Settings tab "More", row "Save data", the sync row). */
var syncSetupPath = () => t("syncPrompt.path", { row: syncRowTitle() });
var syncSetupLater = () => t("syncPrompt.later", { path: syncSetupPath() });
var syncSetupButtons = {
	get setUp() {
		return t("syncPrompt.setUp");
	},
	get join() {
		return t("syncPrompt.join");
	},
	get notNow() {
		return t("syncPrompt.notNow");
	}
};
/**
* Where a button sits in a popup's content box (`left` and `width`): centred, at most `max` wide. The sync popups (this
* prompt and the conflict prompt) share it.
*/
function syncSetupButtonSpan(left, width, max = 400) {
	const span = Math.min(width, max);
	return {
		x: Math.round(left + (width - span) / 2),
		width: span
	};
}
/** The notice that follows "Not now": the same pointer, short enough for a few seconds on screen. */
var syncNoticeHeading = () => t("syncPrompt.noticeHeading");
var syncNoticeBody = () => syncSetupLater();
/** How long the notice stays up. */
var SYNC_NOTICE_HOLD_MS = 6e3;
/**
* Whether the prompt is worth showing: never when sync is on or the player answered; otherwise a player with a saved
* game, or an existing player (some save data) on the first launch since the update. A brand-new player with nothing
* saved is not asked; they are asked once they have a game worth keeping.
*/
function shouldShowSyncSetupPrompt(inputs) {
	if (inputs.syncOn || inputs.answered) return false;
	if (inputs.hasSavedGames) return true;
	return inputs.firstLaunchSinceUpdate && inputs.hasOtherSaveData;
}
function readMarker(storage, key) {
	try {
		const value = storage?.getItem(key);
		return value !== null && value !== void 0;
	} catch {
		return false;
	}
}
function writeMarker(storage, key) {
	try {
		storage?.setItem(key, "1");
	} catch {}
}
var syncPromptAnswered = (storage) => readMarker(storage, SYNC_PROMPTED_KEY);
var markSyncPromptAnswered = (storage) => writeMarker(storage, SYNC_PROMPTED_KEY);
var syncPromptSeen = (storage) => readMarker(storage, SYNC_SEEN_KEY);
var markSyncPromptSeen = (storage) => writeMarker(storage, SYNC_SEEN_KEY);
/** What the player's answer does: Not now closes with a notice; the other two hand over to the sync screen. */
function syncSetupAnswerOutcome(answer) {
	switch (answer) {
		case "set-up": return {
			notice: false,
			openSyncScreen: "setup"
		};
		case "join": return {
			notice: false,
			openSyncScreen: "join"
		};
		case "not-now": return {
			notice: true,
			openSyncScreen: null
		};
	}
}
/**
* `localStorage` keys that are real progress or a real choice by the player. An allowlist, on purpose: the game and its
* chrome write bookkeeping on any first launch (`mc-rank-seen`, `mc-achievements-seen`, guide preferences), and that
* must never make a brand-new player look like an existing one.
*/
var PROGRESS_KEYS = /* @__PURE__ */ new Set([
	"mc-unlocks",
	"mc-unlocked-everything",
	"mc-deck-feats",
	"mc-mod-installs"
]);
var PROGRESS_KEY_PREFIXES = ["mc-deck-freeze-optin:"];
/** Whether any of these `localStorage` keys is real progress (see `PROGRESS_KEYS`). */
function hasProgressKeys(keys) {
	for (const key of keys) if (PROGRESS_KEYS.has(key) || PROGRESS_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) return true;
	return false;
}
/**
* Whether the prompt may launch now: every running scene other than Title is chrome that is always up (the music
* controller, the Report and music buttons, the notices, the sync watcher). Anything else over Title (the games list,
* Settings, a confirm, a link's join question) means the moment has passed, and the chance is not spent.
*/
function titleIsTopScene(runningKeys, titleKey, alwaysUp) {
	return runningKeys.every((key) => key === titleKey || alwaysUp.has(key));
}
export { shouldShowSyncSetupPrompt as a, syncPromptAnswered as c, syncSetupBody as d, syncSetupButtonSpan as f, titleIsTopScene as g, syncSetupTitle as h, markSyncPromptSeen as i, syncPromptSeen as l, syncSetupLater as m, hasProgressKeys as n, syncNoticeBody as o, syncSetupButtons as p, markSyncPromptAnswered as r, syncNoticeHeading as s, SYNC_NOTICE_HOLD_MS as t, syncSetupAnswerOutcome as u };
