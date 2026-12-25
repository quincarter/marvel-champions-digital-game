/** Every line the recap lists over a played run of each box, with its reason, its issue and its Spanish. */
import { describe, expect, it } from "vitest";
import { CampaignService } from "../campaign/campaign-service.js";
import {
  seedAoaRun,
  seedAosRun,
  seedDesignRun,
  seedGmwRun,
  seedMojoRun,
  seedMtsRun,
  seedNextEvolRun,
  seedShadowlandRun,
  seedSmRun,
} from "../campaign/dev-fixtures.js";
import { storyFor } from "../campaign/story.js";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { campaignRecapOf, type RecapRow } from "./campaign-recap-model.js";
import { recapWordsEs } from "./campaign-recap-es.js";

const byId = new Map(POOL_CARDS.map((card) => [card.id as string, card]));
const nameOf = (id: string): string => byId.get(id)?.name ?? id;

async function played(
  seed: (service: CampaignService) => Promise<CampaignRecord>,
): Promise<Map<string, readonly RecapRow[]>> {
  const service = new CampaignService({
    storage: new MemoryCampaignStorage(),
    campaignDeps: { pool: Object.fromEntries(byId) },
    engineDeps: POOL_DEPS,
  });
  const record = await seed(service);
  const definition = service.definitionFor(record);
  const poolCopy = storyFor(record.campaignId as string)?.poolCopy;
  return new Map(
    definition.graph.nodes.map((node) => [
      node.id,
      campaignRecapOf(record, definition, node.id, {
        cardName: nameOf,
        heroName: nameOf,
        cardType: (id) => byId.get(id)?.type,
        cardTypeByName: (name) => POOL_CARDS.find((card) => card.name === name),
        ...(poolCopy ? { poolCopy } : {}),
      }),
    ]),
  );
}

const BOXES: readonly (readonly [string, (service: CampaignService) => Promise<CampaignRecord>])[] = [
  ["The Rise of Red Skull", (service) => seedDesignRun(service, "afterIssue3")],
  ["The Galaxy's Most Wanted", (service) => seedGmwRun(service, "afterIssue4")],
  ["The Mad Titan's Shadow", (service) => seedMtsRun(service, "beforeFinale")],
  ["Sinister Motives", (service) => seedSmRun(service, "afterIssue4")],
  ["MojoMania", (service) => seedMojoRun(service, "finished")],
  ["NeXt Evolution", (service) => seedNextEvolRun(service, "finished")],
  ["Age of Apocalypse", (service) => seedAoaRun(service, "finished")],
  ["Agents of S.H.I.E.L.D.", (service) => seedAosRun(service, "finished")],
  ["Shadowland", (service) => seedShadowlandRun(service)],
];

describe("the recap of every box", () => {
  it.each(BOXES)("%s: no note of ours as a reason, no raw id, and Spanish for our own words", async (_name, seed) => {
    const rows = [...(await played(seed)).values()].flat();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.why).not.toMatch(/^\(/);
      expect(row.headline).not.toMatch(/\w\.\w+\.|: $|Struck/);
      // "+ Card, Card" is only names.
      if (!row.headline.startsWith("+ ")) expect(recapWordsEs(row.headline)).not.toBe(row.headline);
      // What is quoted from the rulebook names its issue; the rest is ours.
      if (row.next !== null && !row.next.startsWith("Issue #")) expect(recapWordsEs(row.next)).not.toBe(row.next);
    }
  });

  it("lists the reputation track every Sinister Motives issue moves", async () => {
    const rows = (await played((service) => seedSmRun(service, "afterIssue1"))).get("sandman")!;
    expect(rows.find((row) => row.headline.includes("reputation"))?.count?.value).toBeGreaterThan(0);
  });

  it("names a pool card's own issue, and Shadowland's price from its own book", async () => {
    const titan = (await played((service) => seedMtsRun(service, "beforeFinale"))).get("ebony-maw")!;
    expect(titan.find((row) => row.headline.startsWith("cosmo"))?.next).toMatch(/^Issue #3: In play/);
    const shadow = (await played((service) => seedShadowlandRun(service))).get("shadows-in-the-night")!;
    expect(shadow.find((row) => row.headline.includes("recorded"))?.next).toContain("Creeping Corruption");
    expect(shadow.find((row) => row.headline.includes("Elektra"))?.tone).toBe("plain");
  });

  it("logs Nebula's Ship with no evasion counters as the bad result it is", async () => {
    const rows = (await played((service) => seedGmwRun(service, "afterIssue4"))).get("nebula")!;
    expect(rows.find((row) => row.headline === "0 evasion counters")?.tone).toBe("harm");
  });
});
