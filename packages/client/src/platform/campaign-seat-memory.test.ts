import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ changed: vi.fn() }));
vi.mock("../sync/save-data-changed.js", () => ({ notifySaveDataChanged: mocks.changed }));

import { CAMPAIGN_SEATS_KEY } from "../live/campaign-seat-memory.js";
import { clearSyncCode, newRecoveryCode, saveSyncCode } from "../sync/sync-credentials.js";
import { rememberCampaignSeat, syncedCampaignSeat } from "./campaign-seat-memory.js";

const kept = new Map<string, string>();
const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};
vi.stubGlobal("localStorage", storage);

beforeEach(() => {
  kept.clear();
  mocks.changed.mockClear();
});

it("keeps the seat for the player's other devices, dated by the last time it was held, and tells sync", () => {
  saveSyncCode(storage, newRecoveryCode());
  expect(rememberCampaignSeat("run", 2, 10)).toEqual({ run: "run", seat: 2, at: 10 });
  expect(mocks.changed).toHaveBeenCalledExactlyOnceWith("progress");
  rememberCampaignSeat("run", 2, 20);
  expect(syncedCampaignSeat("run")).toEqual({ run: "run", seat: 2, at: 20 });
  expect(syncedCampaignSeat("other")).toBeNull();
});

it("writes and reads nothing without a sync identity", () => {
  expect(rememberCampaignSeat("run", 2, 10)).toBeNull();
  expect(kept.has(CAMPAIGN_SEATS_KEY)).toBe(false);
  saveSyncCode(storage, newRecoveryCode());
  rememberCampaignSeat("run", 2, 10);
  clearSyncCode(storage);
  expect(syncedCampaignSeat("run")).toBeNull();
});
