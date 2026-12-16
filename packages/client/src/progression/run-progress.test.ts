import { describe, expect, it } from "vitest";
import type { AchievementStatus } from "./achievements.js";
import type { ProgressReads } from "./progress-compute.js";
import { POOL_SCENARIOS } from "../content/pool.js";
import { NO_DECK_FEATS } from "./deck-feats.js";
import type { ProgressInputs } from "./progress-compute.js";
import {
  NEAREST_LIMIT,
  readsAsOf,
  readsWithoutRun,
  runPlayedMsOf,
  runProgressBetween,
  runProgressOf,
} from "./run-progress.js";
import { UNLOCK_HEROES } from "./unlocks.js";

const SPIDER_MAN = UNLOCK_HEROES.find((h) => h.name === "Spider-Man (Peter Parker)")!.identityCardId;

function status(id: string, earned: boolean, progress: { current: number; target: number } | null = null, points = 10) {
  return {
    def: { id, name: `Name ${id}`, description: `Does ${id}`, points },
    earned,
    progress,
  } as unknown as AchievementStatus;
}

describe("what a campaign run added (#1525)", () => {
  it("lists what the run earned, with its points, and never what was earned before it", () => {
    const before = [status("old", true), status("new", false, { current: 0, target: 1 })];
    const after = [status("old", true), status("new", true, { current: 1, target: 1 }, 25)];
    const run = runProgressBetween(before, after, 75);
    expect(run.points).toBe(75);
    expect(run.earned).toEqual([{ id: "new", name: "Name new", description: "Does new", points: 25 }]);
    expect(run.nearest).toEqual([]);
  });

  it("lists the unearned achievements the run moved, the closest to done first, and only so many", () => {
    const before = [
      status("far", false, { current: 0, target: 10 }),
      status("close", false, { current: 1, target: 3 }),
      status("still", false, { current: 4, target: 5 }),
      status("half", false, { current: 0, target: 4 }),
      status("next", false, { current: 0, target: 2 }),
    ];
    const after = [
      status("far", false, { current: 1, target: 10 }),
      status("close", false, { current: 2, target: 3 }),
      status("still", false, { current: 4, target: 5 }),
      status("half", false, { current: 2, target: 4 }),
      status("next", false, { current: 1, target: 2 }),
    ];
    const run = runProgressBetween(before, after, 0);
    // "still" did not move; "half" and "next" tie at a half and keep definition order.
    expect(run.nearest.map((one) => one.id)).toEqual(["close", "half", "next"]);
    expect(run.nearest).toHaveLength(NEAREST_LIMIT);
    expect(run.nearest[0]).toMatchObject({ current: 2, target: 3 });
  });

  it("names a pack's achievement as one, so it is not translated", () => {
    const pack = { ...status("mod:x", true), def: { ...status("mod:x", true).def, pack: { id: "p" } } };
    const run = runProgressBetween([status("mod:x", false)], [pack as AchievementStatus], 10);
    expect(run.earned[0]).toMatchObject({ id: "mod:x", pack: true });
  });

  it("never reports points below zero", () => {
    expect(runProgressBetween([], [], -5).points).toBe(0);
  });

  it("leaves out the run's record and its games, and nothing else", () => {
    const reads = {
      saves: [{ id: "g1" }, { id: "g2" }, { id: "other" }],
      campaigns: [{ id: "run" }, { id: "older" }],
      decksBuilt: true,
    } as unknown as ProgressReads;
    const without = readsWithoutRun(reads, { id: "run", gameIds: ["g1", "g2"] });
    expect((without.saves as unknown as { id: string }[]).map((s) => s.id)).toEqual(["other"]);
    expect((without.campaigns as unknown as { id: string }[]).map((c) => c.id)).toEqual(["older"]);
    expect(without.decksBuilt).toBe(true);
  });

  it("finds a guest's games by the run their room game was played for, and sums their time", () => {
    const reads = {
      saves: [
        { id: "host-g1-copy", playedMs: 60_000 },
        { id: "mine", playedMs: 120_000, roomPlay: { campaign: { runId: "copy-run" } } },
        { id: "untimed", roomPlay: { campaign: { runId: "copy-run" } } },
        { id: "other", playedMs: 999_000 },
      ],
      campaigns: [{ id: "copy-run" }],
      decksBuilt: false,
    } as unknown as ProgressReads;
    const run = { id: "copy-run", gameIds: ["host-g1"] };
    expect((readsWithoutRun(reads, run).saves as unknown as { id: string }[]).map((s) => s.id)).toEqual([
      "host-g1-copy",
      "other",
    ]);
    expect(runPlayedMsOf(reads, run)).toBe(120_000);
    expect(runPlayedMsOf(reads, { id: "none", gameIds: [] })).toBeNull();
  });

  it("measures as things stood when the run was won: later games and later runs are left out", () => {
    const reads = {
      saves: [
        { id: "before", updatedAt: 50 },
        { id: "g1", updatedAt: 300 },
        { id: "later-win", updatedAt: 500 },
        { id: "old-row" },
      ],
      campaigns: [
        { id: "run", createdAt: 0, history: [{ at: 100 }] },
        { id: "earlier", createdAt: 0, history: [{ at: 80 }] },
        { id: "later", createdAt: 10, history: [{ at: 400 }] },
      ],
      decksBuilt: false,
    } as unknown as ProgressReads;
    const asOf = readsAsOf(reads, { id: "run", gameIds: ["g1"], finishedAt: 100 });
    // The run's own game counts even if it was written after (a save's last write can trail the win).
    expect((asOf.saves as unknown as { id: string }[]).map((s) => s.id)).toEqual(["before", "g1", "old-row"]);
    expect((asOf.campaigns as unknown as { id: string }[]).map((c) => c.id)).toEqual(["run", "earlier"]);
    expect(readsAsOf(reads, { id: "run", gameIds: [] })).toBe(reads);
  });
});

describe("runProgressOf: the whole measure (#1525)", () => {
  const inputs = {
    howToPlay: { done: 0, total: 6 },
    unlockedEverything: false,
    watched: 0,
    deckFeats: NO_DECK_FEATS,
    mods: { installed: {}, packs: [] },
  } as unknown as ProgressInputs;
  const won = (id: string, updatedAt: number) => ({
    id,
    status: "won",
    round: 5,
    updatedAt,
    config: {
      scenarioId: POOL_SCENARIOS[0]!.id,
      difficulty: "standard",
      players: [{ identityCardId: SPIDER_MAN, deck: [] }],
    },
  });
  // The run's own win, then a later win outside it.
  const reads = {
    saves: [won("g1", 100), won("later", 500)],
    campaigns: [],
    decksBuilt: false,
  } as unknown as ProgressReads;

  it("credits the run with its first win as things stood then, even after a later win", () => {
    const run = runProgressOf(inputs, reads, { id: "run", gameIds: ["g1"], finishedAt: 100 });
    expect(run.earned.map((one) => one.id)).toContain("wins-1");
    expect(run.points).toBeGreaterThan(0);
  });

  it("measured as things stand now, the later win would have earned it anyway", () => {
    const run = runProgressOf(inputs, reads, { id: "run", gameIds: ["g1"] });
    expect(run.earned.map((one) => one.id)).not.toContain("wins-1");
  });
});
