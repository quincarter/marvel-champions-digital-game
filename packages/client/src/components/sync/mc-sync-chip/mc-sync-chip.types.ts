/** What the sync chip says, already worded and translated (`view/sync-chip-model.ts`). */
export interface SyncChipInput {
  /** The status line: "Synced 2 min ago", "Changes waiting to sync", "Offline, changes waiting". */
  readonly status: string;
  /** The status is one to look at (an error, offline): its words say so, and it is drawn in the caution colour too. */
  readonly attention: boolean;
  /** "Sync now". */
  readonly label: string;
  /** A sync is running: the button is drawn unavailable (its mark turning) until it ends. */
  readonly busy: boolean;
  /** A sync ran a moment ago (`SYNC_NOW_COOLDOWN_MS`): Sync now is unavailable until the cooldown ends. */
  readonly cooldown?: boolean;
}

/** The focus stop of the chip's button: the same key on every screen that shows it. */
export const SYNC_NOW_STOP = "sync-now";
