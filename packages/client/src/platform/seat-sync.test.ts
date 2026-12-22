import { beforeEach, expect, it, vi } from "vitest";

const sync = vi.hoisted(() => ({
  identity: true,
  on: true,
  status: { state: "idle", lastSyncedAt: null as number | null },
  listeners: new Set<(status: { state: string; lastSyncedAt: number | null }) => void>(),
  look: vi.fn<(gameId: string) => Promise<string>>(),
  loaded: vi.fn(),
}));
vi.mock("./seat-identity.js", () => ({ hasSyncIdentity: () => sync.identity }));
vi.mock("../sync/sync-wiring.js", () => ({
  syncService: () => {
    const subscribe = (listener: (status: typeof sync.status) => void) => {
      sync.listeners.add(listener);
      listener(sync.status);
      return () => sync.listeners.delete(listener);
    };
    sync.loaded();
    return { isOn: () => sync.on, status: { get: () => sync.status, subscribe }, syncBeforeResume: sync.look };
  },
}));

import { askSyncForSeat, SEAT_LOOK_FRESH_MS } from "./seat-sync.js";

const NOW = 1_000_000;
const ask = () => askSyncForSeat(() => NOW);

beforeEach(() => {
  sync.identity = true;
  sync.on = true;
  sync.status = { state: "idle", lastSyncedAt: null };
  sync.look.mockReset().mockResolvedValue("synced");
  sync.loaded.mockClear();
  sync.listeners.clear();
});

it("never reaches for sync on a device with no sync identity", async () => {
  sync.identity = false;
  expect(await ask()).toBe("ready");
  expect(sync.loaded).not.toHaveBeenCalled();
});

it("looks once the last sync is no longer fresh", async () => {
  sync.status.lastSyncedAt = NOW - SEAT_LOOK_FRESH_MS + 1;
  expect(await ask()).toBe("ready");
  expect(sync.look).not.toHaveBeenCalled();
  sync.status.lastSyncedAt = NOW - SEAT_LOOK_FRESH_MS;
  expect(await ask()).toBe("ready");
  expect(sync.look).toHaveBeenCalledExactlyOnceWith("");
});

it("looks however fresh the last sync, for a caller that acts on the answer", async () => {
  sync.status.lastSyncedAt = NOW - 1;
  expect(await askSyncForSeat(() => NOW, vi.fn())).toBe("ready");
  expect(sync.look).toHaveBeenCalledOnce();
});

it("joins a sync in progress, however fresh the last one", async () => {
  sync.status = { state: "syncing", lastSyncedAt: NOW };
  await ask();
  expect(sync.look).toHaveBeenCalledOnce();
});

it("is late when sync is not up yet or outlasts the wait, and says when it failed", async () => {
  for (const [result, look] of [
    ["timeout", "late"],
    ["off", "late"],
    ["failed", "failed"],
  ] as const) {
    sync.look.mockResolvedValueOnce(result);
    expect(await ask()).toBe(look);
  }
  sync.look.mockRejectedValueOnce(new Error("offline"));
  expect(await ask()).toBe("failed");
  sync.on = false;
  expect(await ask()).toBe("late");
});

it("says once when a late sync has finished, whether or not it brought anything", async () => {
  const caughtUp = vi.fn();
  const say = (state: string, lastSyncedAt: number | null) => {
    sync.status = { state, lastSyncedAt };
    for (const listener of [...sync.listeners]) listener(sync.status);
  };
  sync.status.lastSyncedAt = NOW - SEAT_LOOK_FRESH_MS;
  sync.look.mockResolvedValueOnce("timeout");
  expect(await askSyncForSeat(() => NOW, caughtUp)).toBe("late");
  say("syncing", NOW - SEAT_LOOK_FRESH_MS);
  expect(caughtUp).not.toHaveBeenCalled();
  say("idle", NOW + 5);
  say("idle", NOW + 9);
  expect(caughtUp).toHaveBeenCalledOnce();
  expect(sync.listeners.size).toBe(0);
});
