import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { campaignDefinitionOf } from "@mc/cards";
import type { PackManifest } from "@mc/content";
import type { PackCampaign } from "@mc/mod-sdk";
import sample from "../../../../content-packs/sample-scenario/campaigns/sample-scenario-crisis.json";

const h = vi.hoisted(() => ({ villain: "x.demo.01" }));
vi.mock("../art/campaign-art.js", () => ({
  CAMPAIGN_ART: {},
  campaignCoverFor: (_art: unknown, id: string) => (id === "gmw" ? { key: "cover", url: "gmw.jpg" } : null),
}));
vi.mock("../art/scenario-art.js", () => ({
  ART_CATALOG: {
    scenarios: new Map(
      ["rhino", "crossbones", "red-skull"].map((id) => [id, { villain: [{ key: id, url: `${id}.jpg` }] }]),
    ),
  },
}));
vi.mock("../art/matchup-pictures.js", () => ({
  villainSourceOf: (_scenario: string, card: string) => ({ key: "scan", url: `scan:${card}` }),
}));
vi.mock("../content/pool.js", () => ({
  currentScenarios: () => [{ id: "sample-scenario-clockwork", villainCardId: h.villain }],
}));

import { resetPackArt, setPackArt, type PackArtStore } from "../art/pack-art.js";
import { setLoadedPacks } from "../packs/pack-registry.js";
import type { PackRuntime } from "../packs/pack-runtime.js";
import { campaignBoxArt, campaignCoverArt, campaignVillainArt } from "./box-art.js";
import { issueScenarioIdOf, rememberRunPack } from "./pack-campaigns.js";

/** The repo's sample campaign: issue "clockmaker" plays the pack's own scenario, and "street-fight" plays Rhino. */
const ID = sample.id;
const COVER = "art/cover.webp";
const VILLAIN = "art/villain.webp";
const runtime = (cover?: string): PackRuntime =>
  ({
    id: "demo",
    name: "Demo",
    version: "1.0.0",
    scenarios: [{ id: "sample-scenario-clockwork" }],
    campaigns: [{ ...(sample as unknown as PackCampaign), ...(cover ? { art: { cover } } : {}) }],
  }) as unknown as PackRuntime;
const manifest = {
  schema: 1,
  id: "demo",
  version: "1.0.0",
  kind: "campaign",
  languages: { base: "en", available: ["en"] },
  pictures: { villain: { "x.demo.01": VILLAIN, "01097": VILLAIN } },
  files: [COVER, VILLAIN].map((path) => ({ path, bytes: 1, sha256: "" })),
} as unknown as PackManifest;

/** Loads the pack, with the files its store can read. */
function load(cover?: string, readable: readonly string[] = [COVER, VILLAIN]): void {
  const store: PackArtStore = {
    objectUrl: async (id, path) => (readable.includes(path) ? `blob:${id}/${path}` : undefined),
    revoke: () => undefined,
  };
  setLoadedPacks([runtime(cover)]);
  setPackArt([manifest], store, [], new Map(), new Map(), new Map([["demo", cover ? [cover] : []]]));
}
const read = () => vi.advanceTimersByTimeAsync(200);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  setLoadedPacks([]);
  resetPackArt();
  h.villain = "x.demo.01";
  vi.useRealTimers();
});

describe("a pack campaign's pictures", () => {
  it("the box is its cover, and nothing else flashes up while that is read", async () => {
    load(COVER);
    expect(campaignBoxArt(ID)).toBeNull();
    expect(campaignBoxArt(ID, "street-fight")).toBeNull();
    await read();
    expect(campaignBoxArt(ID)?.url).toBe(`blob:demo/${COVER}`);
    expect(campaignBoxArt(ID, "street-fight")?.url).toBe(`blob:demo/${COVER}`);
  });

  it("the box without a cover is its last villain, and an issue's own on a page about one", async () => {
    load();
    await read();
    expect(campaignBoxArt(ID)?.url).toBe("rhino.jpg");
    expect(campaignBoxArt(ID, "clockmaker")?.url).toBe(`blob:demo/${VILLAIN}`);
  });

  it("a cover that cannot be read gives way to the villain", async () => {
    load(COVER, [VILLAIN]);
    await read();
    expect(campaignBoxArt(ID)?.url).toBe("rhino.jpg");
  });

  it("an issue's villain is its scenario's, whatever the issue is called", async () => {
    load(COVER);
    await read();
    expect(campaignVillainArt(ID, "clockmaker")?.url).toBe(`blob:demo/${VILLAIN}`);
    expect(campaignVillainArt(ID, "street-fight")?.url).toBe("rhino.jpg");
  });

  it("a scenario on a base game villain shows the picture its own pack gives that villain", async () => {
    h.villain = "01097";
    load();
    await read();
    expect(campaignVillainArt(ID, "clockmaker")?.url).toBe(`blob:demo/${VILLAIN}`);
  });

  it("an issue's villain with no picture of its own shows its card; the box never does", async () => {
    h.villain = "x.demo.02";
    load();
    await read();
    expect(campaignVillainArt(ID, "clockmaker")?.url).toBe("scan:x.demo.02");
    expect(campaignBoxArt(ID)?.url).toBe("rhino.jpg");
  });

  it("a run keeps the villains the base game has once its pack is removed", () => {
    expect(campaignBoxArt(ID)).toBeNull();
    rememberRunPack({ id: "demo", name: "Demo", version: "1.0.0", packs: [runtime(COVER)] }, ID);
    expect(campaignBoxArt(ID)?.url).toBe("rhino.jpg");
    expect(campaignVillainArt(ID, "street-fight")?.url).toBe("rhino.jpg");
  });
});

describe("an official box's pictures", () => {
  it("the box is its cover, else its last villain", () => {
    expect(campaignBoxArt("gmw")?.url).toBe("gmw.jpg");
    expect(campaignBoxArt("trors")?.url).toBe("red-skull.jpg");
    expect(campaignBoxArt("trors", "crossbones")?.url).toBe("crossbones.jpg");
  });

  it("no villain stands in where only the cover is asked for", () => {
    expect(campaignCoverArt("gmw")?.url).toBe("gmw.jpg");
    expect(campaignCoverArt("trors")).toBeNull();
  });
});

it("names the issue's scenario, and none while the issue is still to pick", () => {
  const trors = campaignDefinitionOf("trors")!;
  expect(issueScenarioIdOf(trors, "crossbones")).toBe("crossbones");
  expect(issueScenarioIdOf(trors, null)).toBeNull();
  expect(issueScenarioIdOf(null, "crossbones")).toBeNull();
});
