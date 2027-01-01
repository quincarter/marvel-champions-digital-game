import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PackManifest } from "@mc/content";

const h = vi.hoisted(() => ({
  entry: null as null | { campaign: { art?: { cover?: string } }; pack: { id: string } },
  scenarioIds: ["demo-first", "demo-last"],
}));
vi.mock("../art/campaign-art.js", () => ({
  CAMPAIGN_ART: {},
  campaignCoverFor: (_art: unknown, id: string) => (id === "covered" ? { key: "cover", url: "covered.jpg" } : null),
}));
vi.mock("../art/scenario-art.js", () => ({
  ART_CATALOG: {
    scenarios: new Map(["base-first", "base-last"].map((id) => [id, { villain: [{ key: id, url: `${id}.jpg` }] }])),
  },
}));
vi.mock("./pack-campaigns.js", () => ({
  packCampaignEntryOf: (_packs: unknown, id: string) => (id === "demo-campaign" ? (h.entry ?? undefined) : undefined),
  campaignRecordIn: (_packs: unknown, id: string) =>
    id === "covered" || id === "uncovered"
      ? { scenarioIds: ["base-first", "base-last"] }
      : id === "demo-campaign" && h.entry
        ? { scenarioIds: h.scenarioIds }
        : undefined,
}));
vi.mock("../content/pool.js", () => ({
  currentScenarios: () => [
    { id: "demo-first", villainCardId: "x.demo.01" },
    { id: "demo-last", villainCardId: "x.demo.02" },
  ],
}));

import { resetPackArt, setPackArt, type PackArtStore } from "../art/pack-art.js";
import { campaignBoxArt, campaignCoverArt } from "./box-art.js";

const manifest = {
  schema: 1,
  id: "demo",
  version: "1.0.0",
  kind: "campaign",
  languages: { base: "en", available: ["en"] },
  pictures: { villain: { "x.demo.01": "art/first.webp", "x.demo.02": "art/last.webp" } },
  files: ["art/cover.webp", "art/first.webp", "art/last.webp"].map((path) => ({ path, bytes: 1, sha256: "" })),
} as unknown as PackManifest;
const store: PackArtStore = { objectUrl: async (id, path) => `blob:${id}/${path}`, revoke: () => undefined };

beforeEach(() => {
  vi.useFakeTimers();
  setPackArt([manifest], store);
});
afterEach(() => {
  h.entry = null;
  h.scenarioIds = ["demo-first", "demo-last"];
  resetPackArt();
  vi.useRealTimers();
});
/** The picture once its file is read: the first ask starts the read. */
const settled = async (): Promise<string | undefined> => {
  campaignBoxArt("demo-campaign");
  await vi.advanceTimersByTimeAsync(200);
  return campaignBoxArt("demo-campaign")?.url;
};

describe("campaignBoxArt for a pack campaign", () => {
  it("is the cover its pack lists, and nothing else flashes up while that is read", async () => {
    h.entry = { campaign: { art: { cover: "art/cover.webp" } }, pack: { id: "demo" } };
    expect(campaignBoxArt("demo-campaign")).toBeNull();
    expect(await settled()).toBe("blob:demo/art/cover.webp");
  });

  it("is the final scenario's villain when the pack lists no cover", async () => {
    h.entry = { campaign: {}, pack: { id: "demo" } };
    expect(await settled()).toBe("blob:demo/art/last.webp");
  });

  it("is nothing once the pack is gone", async () => {
    expect(await settled()).toBeUndefined();
  });

  it("is the base game's villain when the pack's campaign ends on a base scenario", () => {
    h.entry = { campaign: {}, pack: { id: "demo" } };
    h.scenarioIds = ["demo-first", "base-last"];
    expect(campaignBoxArt("demo-campaign")?.url).toBe("base-last.jpg");
  });

  it("is an issue's own villain on a screen about that issue, but only without a cover", async () => {
    h.entry = { campaign: {}, pack: { id: "demo" } };
    campaignBoxArt("demo-campaign", "demo-first");
    await vi.advanceTimersByTimeAsync(200);
    expect(campaignBoxArt("demo-campaign", "demo-first")?.url).toBe("blob:demo/art/first.webp");
    h.entry = { campaign: { art: { cover: "art/cover.webp" } }, pack: { id: "demo" } };
    await settled();
    expect(campaignBoxArt("demo-campaign", "demo-first")?.url).toBe("blob:demo/art/cover.webp");
  });
});

describe("campaignBoxArt for an official box", () => {
  it("is the box's cover, else its final scenario's villain", () => {
    expect(campaignBoxArt("covered")?.url).toBe("covered.jpg");
    expect(campaignBoxArt("uncovered")?.url).toBe("base-last.jpg");
    expect(campaignBoxArt("uncovered", "base-first")?.url).toBe("base-first.jpg");
  });

  it("has no villain standing in where only the cover is asked for", () => {
    expect(campaignCoverArt("covered")?.url).toBe("covered.jpg");
    expect(campaignCoverArt("uncovered")).toBeNull();
  });
});
