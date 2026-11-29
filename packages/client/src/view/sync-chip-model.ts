/**
 * The sync chip's words (`components/sync/mc-sync-chip`): device sync's status and a Sync now button, on the screens a
 * player opens to check their progress. Shown only while this device is synced; the status words are Save data's own
 * (`view/sync-model.ts`), so both screens say the same thing.
 *
 * Sync now has a cooldown (the owner, 2026-11-29): no more than one sync in about two minutes. It is unavailable for
 * `SYNC_NOW_COOLDOWN_MS` after the last sync that went through (whatever started it: the app opening, a round's push,
 * another press) and after the last press (so a sync that keeps failing is not pressed again and again). Sync's own
 * triggers (`sync/sync-scheduler.ts`) are not held back by it: a finished round still pushes.
 */
import type { SyncChipInput } from "../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import { t } from "../i18n/translate.js";
import type { SyncStatus } from "../sync/sync-status.js";
import { syncStatusDisplay, syncStatusNeedsAttention } from "./sync-model.js";

/** How long Sync now stays unavailable after a sync or a press. */
export const SYNC_NOW_COOLDOWN_MS = 120_000;

/** When Sync now is next available: two minutes after the later of the last sync that went through and the last press. */
export function syncNowAvailableAt(status: SyncStatus, lastPressAt: number | null): number {
  const last = Math.max(status.lastSyncedAt ?? Number.NEGATIVE_INFINITY, lastPressAt ?? Number.NEGATIVE_INFINITY);
  return last + SYNC_NOW_COOLDOWN_MS;
}

/** The chip for a device that is `linked` (has a recovery code), or null: an unsynced device shows no chip. */
export function syncChipInputOf(
  linked: boolean,
  status: SyncStatus,
  now: number,
  lastPressAt: number | null = null,
): SyncChipInput | null {
  if (!linked) return null;
  return {
    status: syncStatusDisplay(linked, status, now),
    attention: syncStatusNeedsAttention(status),
    label: t("sync.now"),
    busy: status.state === "syncing",
    cooldown: now < syncNowAvailableAt(status, lastPressAt),
  };
}

/** Whether two chips say the same (a screen redraws only when the words or the button's state change). */
export function sameSyncChip(a: SyncChipInput | null, b: SyncChipInput | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    a.status === b.status &&
    a.attention === b.attention &&
    a.label === b.label &&
    a.busy === b.busy &&
    (a.cooldown ?? false) === (b.cooldown ?? false)
  );
}
