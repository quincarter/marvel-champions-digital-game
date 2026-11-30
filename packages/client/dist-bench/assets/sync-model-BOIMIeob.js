import { i as t } from "./translate-7QrPtBxA.js";
import { _ as formatRecoveryCode, i as statusLine, o as linkFragmentOf, r as agoText, v as parseRecoveryCode } from "./sync-status-C3nU6mIV.js";
import "./save-data-model-VtjobiSa.js";
// src/view/sync-model.ts
/**
* Device sync's screens, as plain decisions (issue #276, step 2): which step Save data ▸ Sync across devices is on, the
* wording of every outcome and failure, the recovery code as shown, the link a QR code carries, and the conflict
* prompt's text and buttons. `scenes/sync-data.ts` and `scenes/sync-conflict.ts` draw these; `sync/sync-service.ts`
* does the work.
*/
/** Emitted on the game's event bus when the conflict prompt closes, so the watcher can open the next game's. */
var CONFLICT_CLOSED = "mc-sync-conflict-closed";
var syncRowTitle = () => t("sync.syncRowTitle");
var syncRowDetail = () => t("sync.syncRowDetail");
/** A step that is waiting on the network: nothing can be pressed until it answers. */
function syncStepWorking(step) {
	switch (step.kind) {
		case "setup": return step.phase === "creating";
		case "join": return step.phase === "working";
		case "link": return step.phase === "uploading";
		case "join-link":
		case "delete": return step.phase === "working";
		default: return false;
	}
}
/**
* A step Escape or the ✕ may not leave: the recovery code was shown once and the player has neither said they saved it
* nor copied it. `setupLockNotice()` says so on the screen.
*/
function syncStepMustAcknowledge(step) {
	return step.kind === "setup" && typeof step.phase === "object" && step.phase.copied !== true;
}
/** "ABCDE-FGHJK-MNPQR-STUVW-XYZ23"; a code that isn't a code is returned as it is. */
function recoveryCodeText(code) {
	const parsed = parseRecoveryCode(code);
	return parsed ? formatRecoveryCode(parsed) : code;
}
var RECOVERY_PLACEHOLDER = "ABCDE-FGHJK-MNPQR-STUVW-XYZ23";
/** The link a QR code carries; the fragment never reaches a server. */
function syncLinkUrlOf(link, location) {
	return `${location.origin}${location.pathname}#${linkFragmentOf(link)}`;
}
var unavailableText = () => t("sync.unavailableText");
var syncOffIntro = () => t("sync.syncOffIntro");
var syncOnIntro = () => t("sync.syncOnIntro");
var setupHelp = () => t("sync.setupHelp");
/** Under the new recovery code while the ✕ is locked, so the screen doesn't read as one that can't be closed. */
var setupLockNotice = () => t("sync.setupLockNotice");
var showCodeHelp = () => t("sync.showCodeHelp");
var linkHelp = () => t("sync.linkHelp");
var linkTypeHelp = () => t("sync.linkTypeHelp");
var joinHelp = () => t("sync.joinHelp");
var joinLinkTitle = () => t("sync.joinLinkTitle");
var joinLinkBody = () => t("sync.joinLinkBody");
var joinLinkSwitchBody = () => t("sync.joinLinkSwitchBody");
var unlinkTitle = () => t("sync.unlinkTitle");
var unlinkBody = () => t("sync.unlinkBody");
/** The status line as shown on both Save data and the sync screen: a linked device is starting, not off, before its first run. */
function syncStatusDisplay(linked, status, now) {
	return linked && status.state === "off" ? t("sync.starting") : syncStatusText(status, now);
}
var deleteTitle = () => t("sync.deleteTitle");
var deleteBody = () => t("sync.deleteBody");
/** The status line under the section title: "Synced 2 min ago", "Offline, changes waiting", "Off". */
function syncStatusText(status, now) {
	return statusLine(status, now);
}
/** A caution mark in words, never color alone: states a player should look at are prefixed. */
function syncStatusNeedsAttention(status) {
	return status.state === "error" || status.state === "offline";
}
function linkFailureText(failure) {
	switch (failure.kind) {
		case "not-found": return t("sync.link.notFound");
		case "unavailable": return unavailableText();
		case "unsupported": return t("sync.unsupported");
		case "rate-limited": return t("sync.rateLimited");
		case "blocked": return t("sync.link.blocked");
		case "too-large": return t("sync.link.tooLarge");
		case "damaged": return t("sync.link.damaged", { detail: failure.detail });
	}
}
/** The sentence for a failed sync action; always read with the word "Problem:" in front by the scene. */
function syncFailureStatusOf(failure) {
	const error = (text) => ({
		tone: "error",
		text
	});
	switch (failure.kind) {
		case "unavailable": return error(unavailableText());
		case "unsupported": return error(t("sync.unsupported"));
		case "wrong-code":
		case "not-found": return error(t("sync.wrongCode"));
		case "invalid-code": return error(t("sync.invalidCode"));
		case "rate-limited": return error(t("sync.rateLimited"));
		case "blocked": return error(t("sync.blocked"));
		case "space-full": return error(t("sync.spaceFull"));
		case "too-large": return error(t("sync.tooLarge"));
		case "storage": return error(t("sync.storage"));
		case "link": return error(linkFailureText(failure.failure));
		case "not-on": return error(t("sync.notOn"));
		case "error":
			console.warn("device sync:", failure.message);
			return error(t("sync.error"));
	}
}
var COPIED_STATUS = {
	tone: "ok",
	get text() {
		return t("sync.copied");
	}
};
var COPY_FAILED_STATUS = {
	tone: "error",
	get text() {
		return t("sync.copyFailed");
	}
};
var JOINED_STATUS = {
	tone: "ok",
	get text() {
		return t("sync.joined");
	}
};
var UNLINKED_STATUS = {
	tone: "ok",
	get text() {
		return t("sync.unlinked");
	}
};
var DELETED_STATUS = {
	tone: "ok",
	get text() {
		return t("sync.deleted");
	}
};
function sideOf(heading, side, newer, now) {
	const played = side.updatedAt > 0 ? t("sync.conflict.played", { ago: agoText(side.updatedAt, now) }) : t("sync.conflict.unknown");
	return {
		heading,
		line: t("sync.conflict.line", {
			round: side.round,
			played
		}),
		newer
	};
}
/** What the prompt for one conflicted game says and offers. */
function conflictPromptOf(conflict, now) {
	const localNewer = conflict.local.updatedAt > conflict.remote.updatedAt;
	const remoteNewer = conflict.remote.updatedAt > conflict.local.updatedAt;
	const buttons = [{
		choice: "keep-local",
		label: t("sync.conflict.keepLocal"),
		detail: t("sync.conflict.keepLocalDetail")
	}, {
		choice: "keep-remote",
		label: t("sync.conflict.keepRemote"),
		detail: t("sync.conflict.keepRemoteDetail")
	}];
	if (!conflict.campaign) buttons.push({
		choice: "keep-both",
		label: t("sync.conflict.keepBoth"),
		detail: t("sync.conflict.keepBothDetail")
	});
	return {
		title: t("sync.conflict.title"),
		body: t("sync.conflict.body", { label: conflict.label }),
		local: sideOf(t("sync.conflict.thisDevice"), conflict.local, localNewer, now),
		remote: sideOf(t("sync.conflict.otherDevice"), conflict.remote, remoteNewer, now),
		buttons,
		defaultChoice: conflict.campaign ? "keep-local" : "keep-both",
		campaignNote: conflict.campaign ? t("sync.conflict.campaignNote") : null
	};
}
export { syncStepWorking as A, syncOffIntro as C, syncStatusDisplay as D, syncRowTitle as E, unlinkTitle as M, syncStatusNeedsAttention as O, syncLinkUrlOf as S, syncRowDetail as T, recoveryCodeText as _, JOINED_STATUS as a, showCodeHelp as b, conflictPromptOf as c, joinHelp as d, joinLinkBody as f, linkTypeHelp as g, linkHelp as h, DELETED_STATUS as i, unlinkBody as j, syncStepMustAcknowledge as k, deleteBody as l, joinLinkTitle as m, COPIED_STATUS as n, RECOVERY_PLACEHOLDER as o, joinLinkSwitchBody as p, COPY_FAILED_STATUS as r, UNLINKED_STATUS as s, CONFLICT_CLOSED as t, deleteTitle as u, setupHelp as v, syncOnIntro as w, syncFailureStatusOf as x, setupLockNotice as y };
