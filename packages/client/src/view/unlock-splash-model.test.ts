import { describe, expect, it } from "vitest";
import {
  DEFAULT_UNLOCK_PREFS,
  NO_PROGRESS,
  POINTS,
  Unlocks,
  boxScenarioIds,
  type UnlockProgress,
} from "../progression/unlocks.js";
import { campaignOpensWaves, unlockSplashOf, wavesOpenedBy } from "./unlock-splash-model.js";

const unlocksOf = (progress: Partial<UnlockProgress>, unlockAll = false) =>
  new Unlocks({ progress: { ...NO_PROGRESS, ...progress }, prefs: { ...DEFAULT_UNLOCK_PREFS, unlockAll } });

const base = { expertAlreadyOpen: false, expertRun: false, firstShowing: true, lang: "en" as const };

describe("unlockSplashOf (#1524)", () => {
  it("is not shown under Free picks, where a win opens nothing (#1833)", () => {
    const prefs = { ...DEFAULT_UNLOCK_PREFS, freePicks: true, freePicksSwitches: {} };
    const unlocks = new Unlocks({ progress: { ...NO_PROGRESS, wonCampaignIds: ["next_evol"] }, prefs });
    expect(unlockSplashOf({ ...base, finishedCampaignId: "next_evol", unlocks })).toBeNull();
  });

  it("opens the next box with its cast first, then the wave's other heroes as locked silhouettes", () => {
    const splash = unlockSplashOf({
      ...base,
      finishedCampaignId: "next_evol",
      unlocks: unlocksOf({ wonCampaignIds: ["next_evol"] }),
    })!;
    expect(splash.boxes.map((box) => box.campaignId)).toEqual(["aoa"]);
    expect(splash.heroes.slice(0, 2).map((hero) => hero.identityCardId)).toEqual(["45001a", "45030a"]);
    expect(splash.heroes.slice(0, 2).every((hero) => hero.open && hero.hint === null)).toBe(true);
    const locked = splash.heroes.slice(2);
    expect(locked.length).toBeGreaterThan(0);
    for (const hero of locked) {
      expect(hero.open).toBe(false);
      expect(hero.hint).toMatch(/^Beat /);
    }
    expect(splash.scenarios.map((s) => s.scenarioId)).toEqual(boxScenarioIds("aoa"));
    expect(splash.expertOpened).toBe(true);
    expect(splash.points).toBe(POINTS.campaign);
  });

  it("shows a reward hero as open once its villain is beaten", () => {
    const wave = wavesOpenedBy("next_evol")[0]!;
    const reward = wave.heroRewards[0]!;
    const splash = unlockSplashOf({
      ...base,
      finishedCampaignId: "next_evol",
      unlocks: unlocksOf({ wonCampaignIds: ["next_evol"], wonScenarioIds: [reward.scenarioId] }),
    })!;
    const hero = splash.heroes.find((h) => h.identityCardId === reward.identityCardId)!;
    expect(hero.open).toBe(true);
    // Open heroes come before the locked ones.
    expect(splash.heroes.findIndex((h) => h === hero)).toBe(2);
  });

  it("lists every box a win opens: Mutant Genesis' wave holds MojoMania too", () => {
    const splash = unlockSplashOf({
      ...base,
      finishedCampaignId: "sm",
      unlocks: unlocksOf({ wonCampaignIds: ["sm"] }),
    })!;
    expect(splash.boxes.map((box) => box.campaignId)).toEqual(["mut_gen", "mojo"]);
    expect(splash.scenarios.map((s) => s.scenarioId)).toEqual([
      ...boxScenarioIds("mut_gen"),
      ...boxScenarioIds("mojo"),
    ]);
  });

  it("counts the Expert bonus, and no points once the splash was seen", () => {
    const unlocks = unlocksOf({ wonCampaignIds: ["trors"] });
    const expert = unlockSplashOf({
      ...base,
      finishedCampaignId: "trors",
      unlocks,
      expertRun: true,
      expertAlreadyOpen: true,
    })!;
    expect(expert.points).toBe(POINTS.campaign + POINTS.expertCampaign);
    expect(expert.expertOpened).toBe(false);
    expect(unlockSplashOf({ ...base, finishedCampaignId: "trors", unlocks, firstShowing: false })!.points).toBe(0);
  });

  it("is null for a win that earned nothing", () => {
    expect(unlockSplashOf({ ...base, finishedCampaignId: "trors", unlocks: unlocksOf({}) })).toBeNull();
  });

  it("is null for a box that opens nothing, and with everything open", () => {
    expect(campaignOpensWaves("fne")).toBe(false);
    expect(unlockSplashOf({ ...base, finishedCampaignId: "fne", unlocks: unlocksOf({}) })).toBeNull();
    expect(
      unlockSplashOf({ ...base, finishedCampaignId: "trors", unlocks: unlocksOf({ wonCampaignIds: ["trors"] }, true) }),
    ).toBeNull();
  });
});
