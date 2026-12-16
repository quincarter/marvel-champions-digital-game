import { afterEach, describe, expect, it } from "vitest";
import { UNLOCK_SPLASH_SEEN_KEY } from "../../../platform/unlock-splash-seen.js";
import { DEFAULT_UNLOCK_PREFS, NO_PROGRESS, Unlocks, type UnlockProgress } from "../../../progression/unlocks.js";
import { forgetOfferedSplashes, unseenSplashFor } from "./unlock-splash.js";

const memory = (seen: readonly string[] | null) => {
  const data = new Map<string, string>(seen ? [[UNLOCK_SPLASH_SEEN_KEY, JSON.stringify(seen)]] : []);
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};
const unlocksOf = (progress: Partial<UnlockProgress>, unlockAll = false) =>
  new Unlocks({ progress: { ...NO_PROGRESS, ...progress }, prefs: { ...DEFAULT_UNLOCK_PREFS, unlockAll } });

afterEach(forgetOfferedSplashes);

describe("the Saga's replay of an unseen unlock splash (#1524)", () => {
  it("plays the first won box never seen, in release order, once per page load", () => {
    const storage = memory(["trors"]);
    const unlocked = unlocksOf({ wonCampaignIds: ["mts", "trors", "gmw"], wonExpertCampaignIds: ["gmw"] });
    expect(unseenSplashFor(unlocked, storage)).toEqual({ campaignId: "gmw", expertRun: true, expertAlreadyOpen: true });
    expect(unseenSplashFor(unlocked, storage)).toEqual({
      campaignId: "mts",
      expertRun: false,
      expertAlreadyOpen: false,
    });
    expect(unseenSplashFor(unlocked, storage)).toBeNull();
  });

  it("plays nothing before the baseline, with everything open, or for a box that opens nothing", () => {
    expect(unseenSplashFor(unlocksOf({ wonCampaignIds: ["trors"] }), memory(null))).toBeNull();
    expect(unseenSplashFor(unlocksOf({ wonCampaignIds: ["trors"] }, true), memory([]))).toBeNull();
    expect(unseenSplashFor(unlocksOf({ wonCampaignIds: ["fne"] }), memory([]))).toBeNull();
  });
});
