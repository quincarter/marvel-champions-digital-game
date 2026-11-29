import { describe, expect, test } from "vitest";
import { sameSyncChip, syncChipInputOf } from "./sync-chip-model.js";
import { syncStatusDisplay } from "./sync-model.js";

const NOW = 1_000_000_000;

describe("the sync chip", () => {
  test("an unsynced device shows no chip", () => {
    expect(syncChipInputOf(false, { state: "off", lastSyncedAt: null }, NOW)).toBeNull();
  });

  test("says Save data's own status words, with Sync now", () => {
    const status = { state: "synced", lastSyncedAt: NOW - 120_000 } as const;
    const chip = syncChipInputOf(true, status, NOW)!;
    expect(chip.status).toBe(syncStatusDisplay(true, status, NOW));
    expect(chip.label).toBe("Sync now");
    expect(chip.busy).toBe(false);
    expect(chip.attention).toBe(false);
  });

  test("is busy while a sync runs, and asks for a look when offline or failing", () => {
    expect(syncChipInputOf(true, { state: "syncing", lastSyncedAt: null }, NOW)!.busy).toBe(true);
    expect(syncChipInputOf(true, { state: "offline", lastSyncedAt: null }, NOW)!.attention).toBe(true);
    expect(syncChipInputOf(true, { state: "pending", lastSyncedAt: NOW }, NOW)!.attention).toBe(false);
  });

  test("two chips are the same only when every word and state is", () => {
    const a = syncChipInputOf(true, { state: "synced", lastSyncedAt: NOW }, NOW);
    expect(sameSyncChip(a, syncChipInputOf(true, { state: "synced", lastSyncedAt: NOW }, NOW))).toBe(true);
    expect(sameSyncChip(a, syncChipInputOf(true, { state: "syncing", lastSyncedAt: NOW }, NOW))).toBe(false);
    expect(sameSyncChip(a, null)).toBe(false);
    expect(sameSyncChip(null, null)).toBe(true);
  });
});
