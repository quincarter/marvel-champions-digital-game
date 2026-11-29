/**
 * Keeps a screen's sync chip (`components/sync/mc-sync-chip`) current: it reads device sync's status, words it
 * (`view/sync-chip-model.ts`), and says when the words change: a status change, a device linked or unlinked, the
 * minutes in "Synced 2 min ago" moving on, or the Sync now cooldown ending. `syncNow` is the chip's press.
 *
 * The cooldown's last press is kept here for the whole app run, so the Title, Your stats and Save data share it: a press
 * on one screen holds Sync now back on the others too (`pressSyncNow`).
 *
 * Sync is loaded lazily (`main.ts` imports `sync-wiring.ts` after boot), so this imports it too: a screen that shows the
 * chip does not pull device sync into its own chunk. Until it has loaded, and on a device that is not synced, the chip
 * is null.
 */
import type { SyncChipInput } from "../components/sync/mc-sync-chip/mc-sync-chip.types.js";
import { sameSyncChip, syncChipInputOf, syncNowAvailableAt } from "../view/sync-chip-model.js";
import type { SyncStatus } from "./sync-status.js";

/** How often the "… ago" words are worked out again while a screen shows them. */
export const SYNC_CHIP_TICK_MS = 30_000;

/** What the watch needs of the sync service, so a test can stand in for it. */
export interface SyncChipSource {
  isOn(): boolean;
  readonly status: { get(): SyncStatus; subscribe(listener: (status: SyncStatus) => void): () => void };
  syncNow(): Promise<unknown>;
}

/** The last time the player pressed Sync now, on any screen, this run (null: not yet). */
let lastPressAt: number | null = null;

/** The last Sync now press (for the chip's words and Save data's button). */
export const lastSyncNowPress = (): number | null => lastPressAt;

/** Forgets the last press (tests). */
export function resetSyncNowPress(): void {
  lastPressAt = null;
}

/**
 * The player's Sync now, from any screen: runs a sync unless one is running or the cooldown holds it back. Returns
 * whether a sync was asked for.
 */
export function pressSyncNow(service: SyncChipSource, now: number = Date.now()): boolean {
  const status = service.status.get();
  if (status.state === "syncing" || now < syncNowAvailableAt(status, lastPressAt)) return false;
  lastPressAt = now;
  void service.syncNow().catch(() => {});
  return true;
}

export interface SyncChipWatch {
  /** The chip as last worded (null: no chip). */
  chip(): SyncChipInput | null;
  /** The chip's press: a sync now, unless one is running or the cooldown holds it back. */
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
  /** Rewords the chip the moment its cooldown ends, so the button comes back without waiting for the next tick. */
  let release: ReturnType<typeof setTimeout> | null = null;

  const reword = (): void => {
    if (stopped || !service) return;
    const at = now();
    const status = service.status.get();
    const next = syncChipInputOf(service.isOn(), status, at, lastPressAt);
    if (release !== null) clearTimeout(release);
    release = null;
    if (next?.cooldown) release = setTimeout(reword, Math.max(0, syncNowAvailableAt(status, lastPressAt) - at) + 50);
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
      if (!service) return;
      pressSyncNow(service, now());
      // The press starts the cooldown (and linking or unlinking happens on another screen): word the chip again.
      reword();
    },
    stop: () => {
      stopped = true;
      unsubscribe?.();
      unsubscribe = null;
      if (timer !== null) clearInterval(timer);
      timer = null;
      if (release !== null) clearTimeout(release);
      release = null;
    },
  };
}
