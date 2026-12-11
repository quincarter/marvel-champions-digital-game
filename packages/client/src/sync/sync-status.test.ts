import { describe, expect, test } from "vitest";
import { SyncStatusStore, agoText, statusLine } from "./sync-status.js";

describe("statusLine", () => {
  const now = 1_000_000_000;
  test("says each state in plain words", () => {
    expect(statusLine({ state: "off", lastSyncedAt: null }, now)).toBe("Off");
    expect(statusLine({ state: "syncing", lastSyncedAt: null }, now)).toBe("Syncing…");
    expect(statusLine({ state: "synced", lastSyncedAt: now - 5_000 }, now)).toBe("Synced just now");
    expect(statusLine({ state: "synced", lastSyncedAt: now - 120_000 }, now)).toBe("Synced 2 min ago");
    expect(statusLine({ state: "pending", lastSyncedAt: now }, now)).toBe("Changes waiting to sync");
    expect(statusLine({ state: "offline", lastSyncedAt: now }, now)).toBe("Offline, changes waiting");
    expect(statusLine({ state: "error", lastSyncedAt: null, failure: { kind: "space-full" } }, now)).toBe(
      "Cloud space is full",
    );
    expect(statusLine({ state: "error", lastSyncedAt: null, failure: { kind: "not-found" } }, now)).toBe(
      "Cloud data not found",
    );
  });

  test("names a recovery code that couldn't be linked again, grouped, in every state", () => {
    const code = "ABCDEFGHJKMNPQRSTUVWXYZ23";
    const line =
      "Your earlier recovery code couldn't be linked again. Note it down to join with it: ABCDE-FGHJK-MNPQR-STUVW-XYZ23";
    expect(statusLine({ state: "error", lastSyncedAt: null, unrestoredCode: code }, now)).toBe(line);
    expect(statusLine({ state: "off", lastSyncedAt: null, unrestoredCode: code }, now)).toBe(line);
    expect(statusLine({ state: "synced", lastSyncedAt: now - 5_000, unrestoredCode: code }, now)).toBe(
      `Synced just now · ${line}`,
    );
  });

  test("ago text rounds up through minutes, hours and days", () => {
    expect(agoText(0, 44_000)).toBe("just now");
    expect(agoText(0, 50_000)).toBe("1 min ago");
    expect(agoText(0, 3 * 3_600_000)).toBe("3 h ago");
    expect(agoText(0, 24 * 3_600_000)).toBe("1 day ago");
    expect(agoText(0, 5 * 24 * 3_600_000)).toBe("5 days ago");
    expect(agoText(10, 0)).toBe("just now");
  });
});

describe("SyncStatusStore", () => {
  test("keeps an unrestored code on every later status until it is let go", () => {
    const store = new SyncStatusStore();
    store.keepUnrestoredCode("ABCDEFGHJKMNPQRSTUVWXYZ23");
    store.set({ state: "error", lastSyncedAt: null });
    store.set({ state: "off", lastSyncedAt: null });
    expect(store.get().unrestoredCode).toBe("ABCDEFGHJKMNPQRSTUVWXYZ23");
    store.keepUnrestoredCode(null);
    expect(store.get().unrestoredCode).toBeUndefined();
    store.set({ state: "synced", lastSyncedAt: 5 });
    expect(store.get().unrestoredCode).toBeUndefined();
  });

  test("tells subscribers at once and on change only", () => {
    const store = new SyncStatusStore();
    const seen: string[] = [];
    const stop = store.subscribe((s) => seen.push(s.state));
    store.set({ state: "syncing" });
    store.set({ state: "syncing" });
    store.set({ state: "synced", lastSyncedAt: 5 });
    stop();
    store.set({ state: "pending" });
    expect(seen).toEqual(["off", "syncing", "synced"]);
    expect(store.get().state).toBe("pending");
    expect(store.get().lastSyncedAt).toBe(5);
  });
});

describe("another device is newer", () => {
  const now = 1_000_000_000;
  test("a synced or pending status with the flag says so in words; the flag is part of what changes", () => {
    const text = "Another device has a newer version of the game";
    expect(statusLine({ state: "synced", lastSyncedAt: now - 120_000, newerElsewhere: true }, now)).toBe(
      `Synced 2 min ago · ${text}`,
    );
    expect(statusLine({ state: "pending", lastSyncedAt: now, newerElsewhere: true }, now)).toBe(
      `Changes waiting to sync · ${text}`,
    );
    expect(statusLine({ state: "synced", lastSyncedAt: now, newerElsewhere: false }, now)).toBe("Synced just now");
    const store = new SyncStatusStore();
    const seen: (boolean | undefined)[] = [];
    store.subscribe((s) => seen.push(s.newerElsewhere));
    store.set({ state: "synced", lastSyncedAt: 5 });
    store.set({ state: "synced", lastSyncedAt: 5, newerElsewhere: true });
    expect(seen).toEqual([undefined, undefined, true]);
  });
});
