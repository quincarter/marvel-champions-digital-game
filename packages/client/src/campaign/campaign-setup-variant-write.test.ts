/**
 * The Briefing's setup variant toggle (#1194) writes against the revision it read, so a stale Briefing never puts an older
 * run back over a newer one (a deck edit, a game result or an abandon from another view).
 */
import { describe, expect, test } from "vitest";
import { POOL_CARDS, POOL_DEPS } from "../content/pool.js";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { CampaignService } from "./campaign-service.js";
import { seedAoaRun } from "./dev-fixtures.js";

const setup = () => {
  const storage = new MemoryCampaignStorage();
  const campaigns = new CampaignService({
    storage,
    campaignDeps: { pool: Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card])) },
    engineDeps: POOL_DEPS,
  });
  return { storage, campaigns };
};

async function composed(campaigns: CampaignService): Promise<CampaignRecord> {
  const result = await campaigns.compose(await seedAoaRun(campaigns, "fresh"));
  if (result.kind !== "done") throw new Error("the first issue asked a question");
  return result.record;
}

describe("the setup variant write", () => {
  test("a stale record is refused and the newer run is kept", async () => {
    const { storage, campaigns } = setup();
    const base = await composed(campaigns);
    const nodeId = base.attempt!.nodeId;
    // Another view writes first: the variant is on in the newer revision.
    const newer = await storage.put({ ...base, setupVariant: { nodeId, id: "doom" }, name: "Renamed elsewhere" });
    // The stale Briefing still holds `base` (with the variant on in memory) and turns it off.
    const stale: CampaignRecord = { ...base, setupVariant: { nodeId, id: "doom" } };
    await expect(campaigns.setSetupVariant(stale, null)).rejects.toThrow(/changed/);
    const stored = await storage.load(base.id);
    expect(stored?.name).toBe("Renamed elsewhere");
    expect(stored?.setupVariant).toEqual({ nodeId, id: "doom" });
    // From the current record the same toggle goes through.
    const off = await campaigns.setSetupVariant(newer, null);
    expect(off.setupVariant).toBeUndefined();
    expect(off.name).toBe("Renamed elsewhere");
    expect((await storage.load(base.id))?.setupVariant).toBeUndefined();
  });
});
