import { describe, expect, test } from "vitest";
import { seedTrorsComposed, type DesignRunStop } from "../campaign/dev-fixtures.js";
import { battlesOf, cards, clear, defeat, fill, find, heroForm, number, withLog } from "./battle-story-testing.js";

const { battle, opening, lines } = battlesOf<DesignRunStop>("trors", seedTrorsComposed);

describe("The Rise of Red Skull's battle lines", () => {
  test("Crossbones: the opening, both later stages of the main scheme, and his two side schemes", async () => {
    const game = heroForm(await battle("fresh"));
    expect(opening(game, "crossbones")).toEqual(["crossbones-opening"]);
    const second = fill(game, find(game, "04061a").instanceId);
    expect(lines("crossbones", second)).toContain("crossbones-gem");
    expect(lines("crossbones", fill(second.state, find(second.state, "04061a").instanceId))).toContain(
      "crossbones-getaway",
    );
    expect(lines("crossbones", { state: game, events: defeat("schemeDefeated", "04070") })).toEqual([
      "crossbones-assault",
    ]);
    expect(lines("crossbones", { state: game, events: defeat("schemeDefeated", "04071") })).toEqual([
      "crossbones-staff",
    ]);
    // Clearing Crossbones' Assault makes him scheme, which can fill the main scheme: he answers the first before the second.
    const both = { state: second.state, events: [...defeat("schemeDefeated", "04070"), ...second.events] };
    expect(lines("crossbones", both).slice(0, 2)).toEqual(["crossbones-assault", "crossbones-gem"]);
  }, 60_000);

  test("Absorbing Man: the prototypes that came out in issue #1 are named only when there are some", async () => {
    const game = await battle("afterIssue1");
    expect(opening(withLog(game, { experimental: cards("04072") }), "absorbing-man")).toEqual([
      "creel-opening",
      "creel-opening-weapons",
    ]);
    expect(opening(withLog(game, { experimental: cards() }), "absorbing-man")).toEqual(["creel-opening"]);
    for (const [id, line] of [
      ["04154", "creel-patrol"],
      ["04092", "creel-power"],
      ["04091", "creel-avalanche"],
    ] as const)
      expect(lines("absorbing-man", { state: game, events: defeat("schemeDefeated", id) })).toEqual([line]);
  }, 60_000);

  test("Taskmaster: the patrol really clears, and a captive walks out", async () => {
    const game = heroForm(await battle("afterIssue2"));
    expect(opening(game, "taskmaster")).toEqual(["taskmaster-opening", "taskmaster-opening-captives"]);
    const armed = withLog(game, { experimental: cards("04072") });
    expect(opening(armed, "taskmaster")).toEqual(["taskmaster-opening-weapons", "taskmaster-opening-captives"]);
    expect(lines("taskmaster", clear(game, "04154"))).toEqual(["taskmaster-patrol"]);
    const freed = lines("taskmaster", { state: game, events: defeat("schemeDefeated", "04107") });
    expect(freed).toEqual(["taskmaster-rescue"]);
  }, 60_000);

  test("Zola: Hydra Prison really opens, and stage 2 brings the finished work", async () => {
    const game = heroForm(await battle("afterIssue3"));
    const alone = withLog(game, {}, { rescuedAllies: cards() });
    expect(opening(alone, "zola")).toEqual(["zola-opening", "zola-opening-tanks"]);
    const freed = withLog(game, {}, { rescuedAllies: cards("04103") });
    expect(opening(freed, "zola")).toEqual(["zola-opening-rescued", "zola-opening-tanks"]);
    expect(lines("zola", clear(game, "04122"))).toEqual(["zola-prison"]);
    expect(lines("zola", fill(game, find(game, "04112a").instanceId))).toContain("zola-doctor");
  }, 60_000);

  test("Red Skull: Creel's delay, The Red House falling for real, and who was left on the island", async () => {
    const game = heroForm(await battle("afterIssue4"));
    const node = "red-skull";
    expect(opening(withLog(game, { delayCounters: number(3) }), node)).toEqual([
      "skull-opening-delay",
      "skull-opening-house",
    ]);
    expect(opening(withLog(game, { delayCounters: number(0) }), node)).toEqual([
      "skull-opening-fast",
      "skull-opening-house",
    ]);
    expect(lines(node, clear(game, "04139"))).toEqual(["skull-house"]);
    const camps = defeat("schemeDefeated", "04141");
    const lost = withLog(game, { imprisonedAllies: cards("04002") });
    expect(lines(node, { state: lost, events: camps })).toEqual(["skull-camps-lost"]);
    const saved = withLog(game, { imprisonedAllies: cards() });
    expect(lines(node, { state: saved, events: camps })).toEqual(["skull-camps"]);
    expect(lines(node, { state: game, events: defeat("characterDefeated", "04130") })).toEqual(["skull-sleeper"]);
    expect(lines(node, fill(game, find(game, "04128a").instanceId))).toContain("skull-world");
  }, 60_000);
});
