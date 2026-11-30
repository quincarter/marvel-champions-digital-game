import { i as t } from "./translate-7QrPtBxA.js";
import { D as syncStatusDisplay, O as syncStatusNeedsAttention } from "./sync-model-BOIMIeob.js";
// src/view/sync-chip-model.ts
/** How long Sync now stays unavailable after a sync or a press. */
var SYNC_NOW_COOLDOWN_MS = 12e4;
/** When Sync now is next available: two minutes after the later of the last sync that went through and the last press. */
function syncNowAvailableAt(status, lastPressAt) {
	return Math.max(status.lastSyncedAt ?? Number.NEGATIVE_INFINITY, lastPressAt ?? Number.NEGATIVE_INFINITY) + SYNC_NOW_COOLDOWN_MS;
}
/** The chip for a device that is `linked` (has a recovery code), or null: an unsynced device shows no chip. */
function syncChipInputOf(linked, status, now, lastPressAt = null) {
	if (!linked) return null;
	return {
		status: syncStatusDisplay(linked, status, now),
		attention: syncStatusNeedsAttention(status),
		label: t("sync.now"),
		busy: status.state === "syncing",
		cooldown: now < syncNowAvailableAt(status, lastPressAt)
	};
}
/** Whether two chips say the same (a screen redraws only when the words or the button's state change). */
function sameSyncChip(a, b) {
	if (a === null || b === null) return a === b;
	return a.status === b.status && a.attention === b.attention && a.label === b.label && a.busy === b.busy && (a.cooldown ?? false) === (b.cooldown ?? false);
}
export { syncNowAvailableAt as i, sameSyncChip as n, syncChipInputOf as r, SYNC_NOW_COOLDOWN_MS as t };
