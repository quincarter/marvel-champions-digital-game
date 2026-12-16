/**
 * The Finale page model's buttons (#1521): "Back to the saga" stands beside Reread while the big button opens the Expert
 * campaign, and is left out once the big button itself goes back to the saga.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../campaign/story.js", () => ({ storyFor: () => undefined, crewLineForSeat: () => null }));
vi.mock("../briefing/pictures.js", () => ({ heroFace: () => null, sourcePicture: () => null }));
vi.mock("../../../ui/campaign-chrome.js", () => ({ campaignPagePicture: () => null, villainPicture: () => null }));

const { finalePageModelOf } = await import("./page-model.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");

const input = (alreadyExpert: boolean, splash = false) => ({
  frame: campaignFrameOf({ width: 1440, height: 900 }),
  leases: {} as never,
  record: { id: "run-1", campaignId: "trors", seats: [] } as never,
  view: { alreadyExpert, issuesCompleted: 5, issuesTotal: 5, stats: [] } as never,
  lastNodeId: "n9",
  status: null,
  glyphs: { primary: null },
  splash,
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
