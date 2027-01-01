import { afterEach, describe, expect, it } from "vitest";
import type { CampaignSummary } from "../../../engine/campaign-storage.js";
import { UNLOCK_SPLASH_SEEN_KEY } from "../../../platform/unlock-splash-seen.js";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks, type UnlockProgress } from "../../../progression/unlocks.js";
import { forgetOfferedSplashes, unseenSplashFor, wonAtOf } from "./unlock-splash.js";

const memory = (record: { since: number; seen: string[] } | null) => {
  const data = new Map<string, string>(record ? [[UNLOCK_SPLASH_SEEN_KEY, JSON.stringify(record)]] : []);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};
const unlocksOf = (progress: Partial<UnlockProgress>, unlockAll = false) =>
  new Unlocks({ progress: { ...NO_PROGRESS, ...progress }, prefs: { ...DEFAULT_UNLOCK_PREFS, unlockAll } });
const later = () => 2000;

afterEach(forgetOfferedSplashes);

describe("the Saga's replay of an unseen unlock splash (#1524)", () => {
  it("plays the first won box never seen, in release order, once per page load", () => {
    const storage = memory({ since: 1000, seen: ["trors"] });
    const unlocked = unlocksOf({ wonCampaignIds: ["mts", "trors", "gmw"], wonExpertCampaignIds: ["gmw"] });
    expect(unseenSplashFor(unlocked, later, storage)).toEqual({
      campaignId: "gmw",
      expertRun: true,
      expertAlreadyOpen: true,
    });
    expect(unseenSplashFor(unlocked, later, storage)).toEqual({
      campaignId: "mts",
      expertRun: false,
      expertAlreadyOpen: false,
    });
    expect(unseenSplashFor(unlocked, later, storage)).toBeNull();
  });

  it("plays nothing under Free picks, where a win opens nothing (#1833)", () => {
    const prefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true, freePicksSwitches: {} };
    const unlocked = new Unlocks({ progress: { ...NO_PROGRESS, wonCampaignIds: ["trors"] }, prefs });
    expect(unseenSplashFor(unlocked, later, memory({ since: 0, seen: [] }))).toBeNull();
  });

  it("plays nothing for a win before the record began, before the baseline, with everything open, or for a box that opens nothing", () => {
    const won = unlocksOf({ wonCampaignIds: ["trors"] });
    expect(unseenSplashFor(won, () => 500, memory({ since: 1000, seen: [] }))).toBeNull();
    expect(unseenSplashFor(won, later, memory(null))).toBeNull();
    expect(
      unseenSplashFor(unlocksOf({ wonCampaignIds: ["trors"] }, true), later, memory({ since: 0, seen: [] })),
    ).toBeNull();
    expect(unseenSplashFor(unlocksOf({ wonCampaignIds: ["fne"] }), later, memory({ since: 0, seen: [] }))).toBeNull();
  });

  it("dates each box by its first counted won run: adjusted runs and copies this device never played in are left out", () => {
    const summary = (campaignId: string, status: string, updatedAt: number, extra: object = {}) =>
      ({ campaignId, status, updatedAt, ...extra }) as unknown as CampaignSummary;
    const wonAt = wonAtOf(
      [
        summary("trors", "won", 100),
        summary("trors", "won", 300),
        summary("trors", "active", 900),
        summary("gmw", "won", 700, { adjusted: true }),
        summary("mts", "won", 800, { id: "copy-1", online: { role: "copy" } }),
        summary("mts", "won", 400, { id: "copy-2", online: { role: "copy" } }),
      ],
      [
        { status: "won", roomPlay: { campaign: { runId: "copy-1" }, mySeats: [1] } },
        { status: "won", roomPlay: { campaign: { runId: "copy-2" }, mySeats: [] } },
      ] as never,
    );
    expect(wonAt("trors")).toBe(100);
    expect(wonAt("gmw")).toBe(0);
    expect(wonAt("mts")).toBe(800);
  });
});
