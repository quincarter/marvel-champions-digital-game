/**
 * Keeps a screen's sync chip (`components/sync/mc-sync-chip`) current: it reads device sync's status, words it
 * (`view/sync-chip-model.ts`), and says when the words change: a status change, a device linked or unlinked, or the
 * minutes in "Synced 2 min ago" moving on. `syncNow` is the chip's press.
 *
 * Sync is loaded lazily (`main.ts` imports `sync-wiring.ts` after boot), so this imports it too: a screen that shows the
 * chip does not pull device sync into its own chunk. Until it has loaded, and on a device that is not synced, the chip
 * is null.
 */
import type { SyncChipInput } from "../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import { sameSyncChip, syncChipInputOf } from "../view/sync-chip-model.js";
import type { SyncStatus } from "./sync-status.js";

/** How often the "… ago" words are worked out again while a screen shows them. */
export const SYNC_CHIP_TICK_MS = 30_000;

/** What the watch needs of the sync service, so a test can stand in for it. */
export interface SyncChipSource {
  isOn(): boolean;
  readonly status: { get(): SyncStatus; subscribe(listener: (status: SyncStatus) => void): () => void };
  syncNow(): Promise<unknown>;
}

export interface SyncChipWatch {
  /** The chip as last worded (null: no chip). */
  chip(): SyncChipInput | null;
  /** The chip's press: a sync now (it waits for one already running). */
  syncNow(): void;
  stop(): void;
}

const loadService = async (): Promise<SyncChipSource> => (await import("./sync-wiring.js")).syncService();

export function watchSyncChip(
  onChange: (chip: SyncChipInput | null) => void,
  source: Promise<SyncChipSource> = loadService(),
  now: () => number = Date.now,
): SyncChipWatch {
  let service: SyncChipSource | null = null;
  let current: SyncChipInput | null = null;
  let stopped = false;
  let unsubscribe: (() => void) | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const reword = (): void => {
    if (stopped || !service) return;
    const next = syncChipInputOf(service.isOn(), service.status.get(), now());
    if (sameSyncChip(current, next)) return;
    current = next;
    onChange(next);
  };

  void source
    .then((loaded) => {
      if (stopped) return;
      service = loaded;
      unsubscribe = loaded.status.subscribe(reword);
      timer = setInterval(reword, SYNC_CHIP_TICK_MS);
    })
    .catch(() => {});

  return {
    chip: () => current,
    syncNow: () => {
      if (!service || current?.busy) return;
      void service.syncNow().catch(() => {});
      // Linking or unlinking happens on another screen; a press is a good moment to notice either.
      reword();
    },
    stop: () => {
      stopped = true;
      unsubscribe?.();
      unsubscribe = null;
      if (timer !== null) clearInterval(timer);
      timer = null;
    },
  };
}
