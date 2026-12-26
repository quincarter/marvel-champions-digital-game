/**
 * The Finale page model's buttons (#1521): "Back to the saga" stands beside Reread while the big button opens the Expert
 * campaign, and is left out once the big button itself goes back to the saga.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../campaign/story.js", async (original) => ({
  ...(await original<object>()),
  storyFor: () => undefined,
  crewLineForSeat: () => null,
}));
vi.mock("../briefing/pictures.js", () => ({ heroFace: () => null, sourcePicture: () => null }));
vi.mock("../../../ui/campaign-chrome.js", () => ({ campaignPagePicture: () => null, villainPicture: () => null }));
vi.mock("../../../content/campaign-pool.js", () => ({
  campaignCardsById: () =>
    new Map([
      ["unit", { id: "unit", unitCost: 1 }],
      ["reward", { id: "reward" }],
    ]),
}));

const { finalePageModelOf } = await import("./page-model.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");

const input = (alreadyExpert: boolean, splash = false) => ({
  frame: campaignFrameOf({ width: 1440, height: 900 }),
  leases: {} as never,
  record: {
    id: "run-1",
    campaignId: "trors",
    createdAt: 0,
    seats: [
      {
        grants: [
          { cardId: "unit", permanence: "campaign" },
          { cardId: "reward", permanence: "campaign" },
        ],
      },
    ],
    history: [{ outcome: "won", at: 60_000, gameId: "g1", steps: [] }],
  } as never,
  view: { alreadyExpert, issuesCompleted: 5, issuesTotal: 5, stats: [] } as never,
  lastNodeId: "n9",
  status: null,
  glyphs: { primary: null },
  splash,
  runProgress: { points: 0, earned: [], nearest: [], playedMs: 60_000 },
});

describe("finalePageModelOf: one menu back (#1521)", () => {
  it("offers Back to the saga beside Reread while the big button opens the Expert campaign", () => {
    const copy = finalePageModelOf(input(false)).copy!;
    expect(copy.primary.label).toBe("Expert campaign unlocked ▸");
    expect(copy.back).toBe("Back to the saga");
  });

  it("leaves it out once the big button already goes back to the saga", () => {
    const copy = finalePageModelOf(input(true)).copy!;
    expect(copy.primary.label).toBe("Back to the saga ▸");
    expect(copy.back).toBeNull();
  });
});

describe("finalePageModelOf: the unlock splash on the big button (#1524)", () => {
  it("shows what was unlocked, with Expert campaign and Back to the saga beside Reread", () => {
    const copy = finalePageModelOf(input(false, true)).copy!;
    expect(copy.primary.label).toBe("Show what I unlocked ▸");
    expect(copy.expert).toBe("Expert campaign ▸");
    expect(copy.back).toBe("Back to the saga");
  });

  it("leaves Expert campaign out after an Expert run, but keeps the way back", () => {
    const copy = finalePageModelOf(input(true, true)).copy!;
    expect(copy.primary.label).toBe("Show what I unlocked ▸");
    expect(copy.expert).toBeNull();
    expect(copy.back).toBe("Back to the saga");
  });
});

describe("finalePageModelOf: the run panel (#1525)", () => {
  it("is drawn from the run once it has loaded, with its Market buys told from its rewards", () => {
    const run = finalePageModelOf(input(false)).run!;
    expect(run.facts).toContainEqual({ label: "Market buys", value: "1" });
    expect(run.facts).toContainEqual({ label: "Rewards gained", value: "1" });
    expect(run.facts).toContainEqual({ label: "At the table", value: "1 min" });
  });

  it("is absent while the run loads", () => {
    expect(finalePageModelOf({ ...input(false), status: { kind: "loading" } }).run).toBeNull();
  });
});

describe("finalePageModelOf: the last win's moment (#1682)", () => {
  it("hands the built moment to the page, and none for a box without one there", () => {
    const moment = { kind: "web" } as never;
    expect(finalePageModelOf({ ...input(false), moment }).moment).toBe(moment);
    expect(finalePageModelOf(input(false)).moment).toBeNull();
  });
});
