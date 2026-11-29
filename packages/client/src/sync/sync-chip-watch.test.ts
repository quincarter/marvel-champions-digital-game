import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  SYNC_CHIP_TICK_MS,
  pressSyncNow,
  resetSyncNowPress,
  watchSyncChip,
  type SyncChipSource,
} from "./sync-chip-watch.js";
import { SYNC_NOW_COOLDOWN_MS } from "../view/sync-chip-model.js";
import { SyncStatusStore } from "./sync-status.js";

const MIN = 60_000;

function fakeService(on = true) {
  const status = new SyncStatusStore({ state: "synced", lastSyncedAt: 0 });
  let linked = on;
  let syncs = 0;
  const service: SyncChipSource = {
    isOn: () => linked,
    status,
    syncNow: () => {
      syncs++;
      return Promise.resolve(null);
    },
  };
  return { service, status, link: (value: boolean) => (linked = value), syncs: () => syncs };
}

const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe("watchSyncChip", () => {
  let clock = 0;
  beforeEach(() => {
    vi.useFakeTimers();
    resetSyncNowPress();
    // Long after the fake service's last sync (at 0), so the cooldown is over unless a test says otherwise.
    clock = 10 * MIN;
  });
  afterEach(() => vi.useRealTimers());

  test("words the chip once sync has loaded, and again only when the words change", async () => {
    const fake = fakeService();
    const seen: (string | null)[] = [];
    const watch = watchSyncChip(
      (chip) => seen.push(chip?.status ?? null),
      Promise.resolve(fake.service),
      () => clock,
    );
    await flush();
    expect(seen).toHaveLength(1);
    fake.status.set({ state: "synced", lastSyncedAt: 0 }); // unchanged: nobody is told
    expect(seen).toHaveLength(1);
    fake.status.set({ state: "syncing" });
    expect(watch.chip()?.busy).toBe(true);
    expect(seen).toHaveLength(2);
    watch.stop();
  });

  test("the minutes move on while the screen stays open", async () => {
    const fake = fakeService();
    const seen: (string | null)[] = [];
    const watch = watchSyncChip(
      (chip) => seen.push(chip?.status ?? null),
      Promise.resolve(fake.service),
      () => clock,
    );
    await flush();
    clock = 5 * MIN;
    vi.advanceTimersByTime(SYNC_CHIP_TICK_MS);
    expect(seen).toHaveLength(2);
    expect(seen[1]).not.toBe(seen[0]);
    watch.stop();
    clock = 50 * MIN;
    vi.advanceTimersByTime(SYNC_CHIP_TICK_MS);
    expect(seen).toHaveLength(2);
  });

  test("an unsynced device has no chip, and unlinking takes it away", async () => {
    const off = fakeService(false);
    const watchOff = watchSyncChip(
      () => {},
      Promise.resolve(off.service),
      () => clock,
    );
    await flush();
    expect(watchOff.chip()).toBeNull();
    watchOff.stop();

    const fake = fakeService();
    const seen: unknown[] = [];
    const watch = watchSyncChip(
      (chip) => seen.push(chip),
      Promise.resolve(fake.service),
      () => clock,
    );
    await flush();
    fake.link(false);
    fake.status.set({ state: "off", lastSyncedAt: null });
    expect(seen.at(-1)).toBeNull();
    watch.stop();
  });

  test("Sync now asks the service, but not while a sync runs", async () => {
    const fake = fakeService();
    const watch = watchSyncChip(
      () => {},
      Promise.resolve(fake.service),
      () => clock,
    );
    watch.syncNow(); // not loaded yet: nothing to ask
    await flush();
    fake.status.set({ state: "syncing" });
    watch.syncNow();
    expect(fake.syncs()).toBe(0);
    fake.status.set({ state: "synced", lastSyncedAt: 0 });
    watch.syncNow();
    expect(fake.syncs()).toBe(1);
    watch.stop();
  });

  test("no second Sync now for two minutes, on any screen, and the button comes back by itself", async () => {
    const fake = fakeService();
    const seen: (boolean | undefined)[] = [];
    const watch = watchSyncChip(
      (chip) => seen.push(chip?.cooldown),
      Promise.resolve(fake.service),
      () => clock,
    );
    await flush();
    watch.syncNow();
    expect(fake.syncs()).toBe(1);
    expect(watch.chip()?.cooldown).toBe(true);
    // Another screen's press (Save data) is held back by the same cooldown.
    expect(pressSyncNow(fake.service, clock + MIN)).toBe(false);
    expect(fake.syncs()).toBe(1);
    clock += SYNC_NOW_COOLDOWN_MS;
    vi.advanceTimersByTime(SYNC_NOW_COOLDOWN_MS + 100);
    expect(watch.chip()?.cooldown).toBe(false);
    expect(seen.at(-1)).toBe(false);
    expect(pressSyncNow(fake.service, clock)).toBe(true);
    expect(fake.syncs()).toBe(2);
    watch.stop();
  });

  test("a sync that just went through (a round's push, the app opening) also holds Sync now back", async () => {
    const fake = fakeService();
    const watch = watchSyncChip(
      () => {},
      Promise.resolve(fake.service),
      () => clock,
    );
    await flush();
    fake.status.set({ state: "synced", lastSyncedAt: clock - 30_000 });
    expect(watch.chip()?.cooldown).toBe(true);
    watch.syncNow();
    expect(fake.syncs()).toBe(0);
    watch.stop();
  });

  test("a sync that fails to load leaves no chip and no error", async () => {
    const seen: unknown[] = [];
    const watch = watchSyncChip(
      (chip) => seen.push(chip),
      Promise.reject(new Error("offline chunk")),
      () => clock,
    );
    await flush();
    expect(seen).toEqual([]);
    expect(watch.chip()).toBeNull();
    watch.stop();
  });
});
