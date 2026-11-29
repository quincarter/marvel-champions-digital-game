import { describe, expect, test } from "vitest";
import { SYNC_NOW_COOLDOWN_MS, sameSyncChip, syncChipInputOf, syncNowAvailableAt } from "./sync-chip-model.js";
import { syncStatusDisplay } from "./sync-model.js";

const NOW = 1_000_000_000;

describe("the sync chip", () => {
  test("an unsynced device shows no chip", () => {
    expect(syncChipInputOf(false, { state: "off", lastSyncedAt: null }, NOW)).toBeNull();
  });

  test("says Save data's own status words, with Sync now", () => {
    const status = { state: "synced", lastSyncedAt: NOW - 180_000 } as const;
    const chip = syncChipInputOf(true, status, NOW)!;
    expect(chip.status).toBe(syncStatusDisplay(true, status, NOW));
    expect(chip.label).toBe("Sync now");
    expect(chip.busy).toBe(false);
    expect(chip.attention).toBe(false);
    expect(chip.cooldown).toBe(false);
  });

  test("is busy while a sync runs, and asks for a look when offline or failing", () => {
    expect(syncChipInputOf(true, { state: "syncing", lastSyncedAt: null }, NOW)!.busy).toBe(true);
    expect(syncChipInputOf(true, { state: "offline", lastSyncedAt: null }, NOW)!.attention).toBe(true);
    expect(syncChipInputOf(true, { state: "pending", lastSyncedAt: NOW }, NOW)!.attention).toBe(false);
  });

  test("Sync now cools down for two minutes after the last sync that went through and after the last press", () => {
    const synced = { state: "synced", lastSyncedAt: NOW - 60_000 } as const;
    expect(SYNC_NOW_COOLDOWN_MS).toBe(120_000);
    expect(syncChipInputOf(true, synced, NOW)!.cooldown).toBe(true);
    expect(syncChipInputOf(true, synced, NOW + 60_000)!.cooldown).toBe(false);
    // A sync that keeps failing has an old lastSyncedAt: the press itself starts the wait.
    const failing = { state: "error", lastSyncedAt: NOW - 3_600_000 } as const;
    expect(syncChipInputOf(true, failing, NOW)!.cooldown).toBe(false);
    expect(syncChipInputOf(true, failing, NOW, NOW - 30_000)!.cooldown).toBe(true);
    expect(syncNowAvailableAt(failing, NOW - 30_000)).toBe(NOW + 90_000);
    // Never synced, never pressed: available.
    expect(syncChipInputOf(true, { state: "pending", lastSyncedAt: null }, NOW)!.cooldown).toBe(false);
  });

  test("two chips are the same only when every word and state is", () => {
    const a = syncChipInputOf(true, { state: "synced", lastSyncedAt: NOW }, NOW);
    expect(sameSyncChip(a, syncChipInputOf(true, { state: "synced", lastSyncedAt: NOW }, NOW))).toBe(true);
    expect(sameSyncChip(a, syncChipInputOf(true, { state: "syncing", lastSyncedAt: NOW }, NOW))).toBe(false);
    expect(sameSyncChip(a, null)).toBe(false);
    expect(sameSyncChip(a, a && { ...a, cooldown: !a.cooldown })).toBe(false);
    expect(sameSyncChip(null, null)).toBe(true);
  });
});
