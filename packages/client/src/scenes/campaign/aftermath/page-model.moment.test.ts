// @vitest-environment happy-dom
/** The Aftermath's moment (#1682) for each box that has one, and the recap rows it takes over. */
import { describe, expect, it, vi } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../../../content/pool.js";
import { CampaignService } from "../../../campaign/campaign-service.js";
import { seedAoaRun, seedAosRun, seedFneRun, seedSmRun } from "../../../campaign/dev-fixtures.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../../../engine/campaign-storage.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const service = new CampaignService({
  storage: new MemoryCampaignStorage(),
  campaignDeps: { pool: Object.fromEntries(byId) },
  engineDeps: POOL_DEPS,
});

vi.mock("../../../session.js", () => ({
  appSession: () => ({ settings: { reducedMotion: false, fadedCampaignArt: false } }),
  campaignService: () => service,
}));
vi.mock("../../../ui/campaign-chrome.js", () => ({
  campaignAccentOf: () => "",
  campaignCoverPicture: () => null,
  campaignPagePicture: () => null,
  villainPicture: () => null,
}));
vi.mock("../briefing/pictures.js", () => ({
  heroFace: () => null,
  sourcePicture: () => null,
  cardPicture: () => null,
}));

const { aftermathPageModelOf } = await import("./page-model.js");
const { campaignFrameOf } = await import("../../../view/campaign-frame.js");
const { campaignRecapOf } = await import("../../../view/campaign-recap-model.js");

const BOXES: readonly [string, () => Promise<CampaignRecord>][] = [
  ["web", () => seedSmRun(service, "afterIssue2")],
  ["front-page", () => seedFneRun(service, "afterIssue1")],
  ["board", () => seedAosRun(service, "afterIssue1")],
  ["shards", () => seedAoaRun(service, "afterIssue2")],
];

describe("aftermathPageModelOf: the campaign moment (#1682)", () => {
  it.each(BOXES)("shows the %s and drops the recap rows it tells", async (kind, seed) => {
    const record = await seed();
    const nodeId = record.history.filter((entry) => entry.outcome === "won").at(-1)!.nodeId as string;
    const recap = campaignRecapOf(record, service.definitionFor(record), nodeId, {
      cardName: (id) => id,
      heroName: (id) => id,
      cardType: (id) => byId.get(id)?.type,
    });
    const model = aftermathPageModelOf({
      frame: campaignFrameOf({ width: 1440, height: 900 }),
      leases: {} as never,
      glyph: null,
      state: {
        record,
        nodeId,
        phase: "summary",
        group: null,
        recap,
        comicSteps: [],
        comicRead: true,
        comicCurrent: 0,
        busy: false,
      } as never,
    });
    const moment = model.moment!;
    expect(moment.kind).toBe(kind);
    const told = recap.filter((row) => row.track === moment.covers || row.field === moment.covers);
    expect(told.length).toBeGreaterThan(0);
    expect(model.recap?.groups.length ?? 0).toBeLessThanOrEqual(recap.length - told.length);
    for (const row of told) expect(JSON.stringify(model.recap)).not.toContain(row.headline);
  });
});
