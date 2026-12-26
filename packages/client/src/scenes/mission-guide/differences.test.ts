import { describe, expect, it } from "vitest";
import { MISSION_DIFFERENCES } from "../../campaign/differences/index.js";
import { missionGuideOf } from "../../view/mission-guide.js";
import { missionDifferencesIn, missionSectionsOf } from "./page-model.js";

const campaign = { scenarioId: "nebula", campaignId: "gmw", nodeId: "nebula", modes: {}, log: {}, players: 1 };

describe("what's different, in the Mission guide", () => {
  it("shows the run's points in its campaign, and only the scenario's own outside it", () => {
    const run = missionDifferencesIn(campaign).map((point) => point.id);
    const oneOff = missionDifferencesIn({ scenarioId: "nebula", campaignId: null }).map((point) => point.id);
    expect(run).toContain("nebula-units");
    expect(oneOff).toEqual(["nebula-evasion", "nebula-stone"]);
    // Another campaign playing the scenario has none of this box's campaign.
    expect(missionDifferencesIn({ ...campaign, campaignId: "community" }).map((point) => point.id)).toEqual(oneOff);
  });

  it("finds MojoMania's points, a box with no rulebook pages in the app", () => {
    const points = missionDifferencesIn({ scenarioId: "magog", campaignId: null }).map((point) => point.id);
    expect(points).toEqual(["magog-ratings", "magog-gets-up"]);
  });

  it("is the guide's first section, a heading and its page per point, above the rulebook note", () => {
    const differences = missionDifferencesIn(campaign);
    const guide = missionGuideOf({
      scenarioId: "nebula",
      pages: null,
      book: null,
      campaign: null,
      schemes: [],
      differences,
    });
    expect(guide[0]!.title).toBe("What's different in this mission");
    expect(guide[0]!.blocks[0]).toEqual({ kind: "heading", text: differences[0]!.title });
    expect(guide[0]!.blocks[1]!.text).toMatch(/\(MC16 p\. 14\)$/);
    const sections = missionSectionsOf({
      guide: [...guide, { title: "This mission", blocks: [{ kind: "paragraph", text: "x" }] }],
      book: null,
      loading: false,
      failed: true,
      lang: "en",
      translated: 1,
    })!;
    expect(sections[0]!.blocks[0]!.kind).toBe("heading");
    expect(sections[1]!.blocks[0]!.kind).toBe("quote");
  });

  it("names a page only where a point has one, in every scenario with points", () => {
    for (const [campaignId, byNode] of Object.entries(MISSION_DIFFERENCES))
      for (const scenarioId of Object.keys(byNode)) {
        const differences = missionDifferencesIn({ scenarioId, campaignId, nodeId: scenarioId, modes: {}, log: {} });
        const guide = missionGuideOf({ scenarioId, pages: null, book: null, campaign: null, schemes: [], differences });
        expect(guide[0]?.blocks.length, scenarioId).toBeGreaterThan(0);
        expect(JSON.stringify(guide), scenarioId).not.toContain("undefined");
      }
  });

  it("adds no section for a scenario with nothing written", () => {
    expect(missionDifferencesIn({ scenarioId: "rhino", campaignId: null })).toEqual([]);
    const guide = missionGuideOf({
      scenarioId: "rhino",
      pages: null,
      book: null,
      campaign: null,
      schemes: [],
      differences: [],
    });
    expect(guide).toEqual([]);
  });
});
