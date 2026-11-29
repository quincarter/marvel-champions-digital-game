/**
 * The sync chip's words (`components/sync/mc-sync-chip`): device sync's status and a Sync now button, on the screens a
 * player opens to check their progress. Shown only while this device is synced; the status words are Save data's own
 * (`view/sync-model.ts`), so both screens say the same thing.
 */
import type { SyncChipInput } from "../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import { t } from "../i18n/translate.js";
import type { SyncStatus } from "../sync/sync-status.js";
import { syncStatusDisplay, syncStatusNeedsAttention } from "./sync-model.js";

/** The chip for a device that is `linked` (has a recovery code), or null: an unsynced device shows no chip. */
export function syncChipInputOf(linked: boolean, status: SyncStatus, now: number): SyncChipInput | null {
  if (!linked) return null;
  return {
    status: syncStatusDisplay(linked, status, now),
    attention: syncStatusNeedsAttention(status),
    label: t("sync.now"),
    busy: status.state === "syncing",
  };
}

/** Whether two chips say the same (a screen redraws only when the words or the button's state change). */
export function sameSyncChip(a: SyncChipInput | null, b: SyncChipInput | null): boolean {
  if (a === null || b === null) return a === b;
  return a.status === b.status && a.attention === b.attention && a.label === b.label && a.busy === b.busy;
}
