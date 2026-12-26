import { beforeEach, describe, expect, test, vi } from "vitest";
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { rememberStoryPagesSeen } from "../../platform/story-pages-seen.js";
import { SCENES } from "../keys.js";
import { aftermathTargetOf, marketTargetOf, storyTargetOf } from "./story-route.js";

const state = vi.hoisted(() => ({ roomRun: null as string | null, pictures: true }));
vi.mock("../../campaign/room-binding.js", () => ({ roomBoundRunId: () => state.roomRun }));
vi.mock("../../art/campaign-art.js", () => ({
  CAMPAIGN_ART: {},
  campaignStoryArtFor: (_catalog: unknown, campaignId: string, name: string) =>
    state.pictures ? { key: `${campaignId}/${name}`, url: `/${name}.webp` } : null,
}));

let runs = 0;
/** A run no earlier test has read anything of. */
const run = (campaignId: string, node: string | null = null): CampaignRecord =>
  ({
    id: `route-run-${(runs += 1)}`,
    campaignId,
    position: { nextNodeId: node, resolved: {} },
    history: [],
    shared: {},
    seats: [{ seatNumber: 1, identityCardId: "01001a", fields: {} }],
  }) as unknown as CampaignRecord;

const back = { key: SCENES.campaignBriefing, data: {} };
const briefing = (nodeId: string) => ({ kind: "briefing", nodeId }) as const;

beforeEach(() => {
  state.roomRun = null;
  state.pictures = true;
});

describe("storyTargetOf", () => {
  test("a due page leads to the story screen and back", () => {
    const record = run("shadowland");
    const target = storyTargetOf(record, briefing("shadows-in-the-night"), back);
    expect(target?.key).toBe(SCENES.campaignStory);
    expect(target?.data).toMatchObject({ campaignId: "shadowland", pageIds: ["shadowland"], returnTo: back });
  });

  test("nothing for a run bound to a room, a page already read, or no picture", () => {
    const stop = briefing("shadows-in-the-night");
    const roomed = run("shadowland");
    state.roomRun = roomed.id as string;
    expect(storyTargetOf(roomed, stop, back)).toBeNull();
    state.roomRun = null;

    const read = run("shadowland");
    rememberStoryPagesSeen(read.id as string, ["shadowland"]);
    expect(storyTargetOf(read, stop, back)).toBeNull();

    state.pictures = false;
    expect(storyTargetOf(run("shadowland"), stop, back)).toBeNull();
  });
});

describe("aftermathTargetOf", () => {
  test("a win goes through the page, then to the Aftermath", () => {
    const record = run("trors");
    const target = aftermathTargetOf(record, "red-skull", "win");
    expect(target.key).toBe(SCENES.campaignStory);
    expect(target.data).toMatchObject({ pageIds: ["skull-falls"], returnTo: { key: SCENES.campaignAftermath } });
  });

  test("a loss or no result goes straight to the Aftermath", () => {
    for (const result of ["loss", "conceded", undefined]) {
      expect(aftermathTargetOf(run("trors"), "red-skull", result).key).toBe(SCENES.campaignAftermath);
    }
  });
});

describe("marketTargetOf", () => {
  const data = { runId: "r", answers: [] };

  test("the Market's page comes first, once", () => {
    const record = run("gmw", "infiltrate-the-museum");
    expect(marketTargetOf(record, data).data).toMatchObject({
      pageIds: ["knowhere"],
      returnTo: { key: SCENES.campaignMarket, data },
    });
    rememberStoryPagesSeen(record.id as string, ["knowhere"]);
    expect(marketTargetOf(record, data)).toEqual({ key: SCENES.campaignMarket, data });
  });

  test("the Stone's page comes at the first stop after Nebula, the Market's included", () => {
    const record = {
      ...run("gmw", "ronan-the-accuser"),
      history: [{ nodeId: "nebula", outcome: "won" }],
      shared: { powerStoneControl: { kind: "cardRef", cardId: "01001a" } },
    } as unknown as CampaignRecord;
    expect(marketTargetOf(record, data).data).toMatchObject({ pageIds: ["stone"], holderId: "01001a" });
    rememberStoryPagesSeen(record.id as string, ["stone"]);
    expect(storyTargetOf(record, briefing("ronan-the-accuser"), back)).toBeNull();
  });

  test("straight to the Market with no page for the issue, or no run", () => {
    expect(marketTargetOf(run("gmw", "nebula"), data).key).toBe(SCENES.campaignMarket);
    expect(marketTargetOf(null, data).key).toBe(SCENES.campaignMarket);
  });
});
