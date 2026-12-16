import { describe, expect, it } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import type { RunProgress } from "../progression/run-progress.js";
import { finaleRunModelOf, spanWords, type FinaleRunInput } from "./finale-run-stats-model.js";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function entry(outcome: "won" | "lost", at: number, gameId: string | null) {
  return { nodeId: "n", outcome, at, gameId, steps: [] };
}

const grant = (cardId: string, permanence: "campaign" | "thisGame" = "campaign") => ({ cardId, permanence });

function input(over: Partial<FinaleRunInput> = {}, record: Partial<CampaignRecord> = {}): FinaleRunInput {
  return {
    record: {
      createdAt: 0,
      history: [entry("won", 2 * DAY, "g1"), entry("lost", 3 * DAY, "g2"), entry("won", 4 * DAY, "g3")],
      // What the seats kept: a one-game grant and a lost attempt's rolled-back buys are not on them.
      seats: [
        { grants: [grant("reward1"), grant("unit1"), grant("oneGame", "thisGame")] },
        { grants: [grant("unit2")] },
      ],
      ...record,
    } as unknown as FinaleRunInput["record"],
    progress: null,
    marketCards: new Set(["unit1", "unit2"]),
    lang: "en",
    ...over,
  };
}

const progress: RunProgress = {
  points: 60,
  earned: [{ id: "wins-1", name: "First Blood", description: "Win your first game.", points: 10 }],
  nearest: [{ id: "wins-5", name: "Getting the Hang of It", description: "Win 5 games.", current: 2, target: 5 }],
  playedMs: 90 * 60_000,
};

describe("the Finale's run panel (#1525)", () => {
  it("words a span in minutes, hours and minutes, hours, or days", () => {
    expect(spanWords(20_000, "en")).toBe("1 min");
    expect(spanWords(45 * 60_000, "en")).toBe("45 min");
    expect(spanWords(HOUR + 20 * 60_000, "en")).toBe("1 h 20 min");
    expect(spanWords(2 * HOUR, "en")).toBe("2 h");
    expect(spanWords(30 * HOUR, "en")).toBe("30 h");
    expect(spanWords(DAY * 2.2, "en")).toBe("2 days");
    expect(spanWords(DAY * 2.2, "es")).toBe("2 días");
  });

  it("reads the run's facts from its history and the cards its seats kept", () => {
    const model = finaleRunModelOf(input());
    expect(model.facts).toEqual([
      { label: "Time to beat", value: "4 days" },
      { label: "Issues won", value: "2" },
      { label: "Issues lost", value: "1" },
      { label: "Rewards gained", value: "1" },
      { label: "Market buys", value: "2" },
    ]);
    // Progress not measured yet: the run's facts only.
    expect(model).toMatchObject({ points: null, earned: null, nearest: null, note: null });
  });

  it("adds the time at the table once it is measured", () => {
    const model = finaleRunModelOf(input({ progress }));
    expect(model.facts[1]).toEqual({ label: "At the table", value: "1 h 30 min" });
  });

  it("leaves out the time at the table, rewards and Market buys where there are none", () => {
    const model = finaleRunModelOf(
      input({ progress: { ...progress, playedMs: null } }, {
        history: [entry("won", HOUR, "g1")],
        seats: [{ grants: [] }],
      } as unknown as Partial<CampaignRecord>),
    );
    expect(model.facts.map((fact) => fact.label)).toEqual(["Time to beat", "Issues won", "Issues lost"]);
  });

  it("shows the points, the achievements earned and the closest next", () => {
    const model = finaleRunModelOf(input({ progress }));
    expect(model.points).toEqual({ label: "Champion points", value: "+60" });
    expect(model.earned?.items).toEqual([
      { key: "wins-1", name: "First Blood", description: "Win your first game.", value: "+10", fraction: 1 },
    ]);
    expect(model.nearest?.items[0]).toMatchObject({ key: "wins-5", value: "2/5", fraction: 0.4 });
    expect(model.note).toBeNull();
  });

  it("names the achievements in Spanish", () => {
    const model = finaleRunModelOf(input({ progress, lang: "es" }));
    expect(model.title).toBe("Tu campaña");
    expect(model.earned?.items[0]?.name).toBe("Primera sangre");
  });

  it("says so when the run earned and moved nothing", () => {
    const model = finaleRunModelOf(input({ progress: { points: 0, earned: [], nearest: [], playedMs: null } }));
    expect(model).toMatchObject({ points: null, earned: null, nearest: null });
    expect(model.note).toBe("No achievements this time. The next run might change that.");
  });

  it("an adjusted run shows its facts but no points or achievements", () => {
    const model = finaleRunModelOf(input({ progress }, { adjusted: true }));
    expect(model.facts.length).toBeGreaterThan(0);
    expect(model).toMatchObject({ points: null, earned: null, nearest: null });
    expect(model.note).toBe("An adjusted run earns no achievements or champion points.");
  });
});
