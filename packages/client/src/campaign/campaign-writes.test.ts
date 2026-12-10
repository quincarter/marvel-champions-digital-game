import { describe, expect, test, vi } from "vitest";
import { MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { tokenOf } from "../engine/campaign-token.js";
import { ObservedCampaignStorage, onCampaignWritten } from "./campaign-writes.js";

const run = (id = "r"): CampaignRecord =>
  ({
    id,
    campaignId: "c",
    name: "n",
    status: "active",
    seats: [],
    history: [],
    updatedAt: 1,
  }) as unknown as CampaignRecord;

describe("ObservedCampaignStorage", () => {
  test("reports the run as stored after a create, a put and a landed conditional write", async () => {
    const storage = new ObservedCampaignStorage(new MemoryCampaignStorage());
    const seen: (number | undefined)[] = [];
    const stop = onCampaignWritten((record) => seen.push(record.revision));
    const created = await storage.create(run());
    const put = await storage.put(created);
    const outcome = await storage.putIfRevision(put, tokenOf(put));
    expect(outcome.status).toBe("ok");
    expect(seen).toEqual([1, 2, 3]);
    stop();
  });

  test("a conflict writes nothing and reports nothing", async () => {
    const storage = new ObservedCampaignStorage(new MemoryCampaignStorage());
    const created = await storage.create(run());
    await storage.put(created);
    const seen: unknown[] = [];
    const stop = onCampaignWritten((record) => seen.push(record));
    const outcome = await storage.putIfRevision(created, tokenOf(created));
    expect(outcome.status).toBe("conflict");
    expect(seen).toEqual([]);
    stop();
  });

  test("a status change is reported with the stored run, and a throwing listener never fails the write", async () => {
    const storage = new ObservedCampaignStorage(new MemoryCampaignStorage());
    await storage.create(run());
    const seen: string[] = [];
    const stopBad = onCampaignWritten(() => {
      throw new Error("listener");
    });
    const stop = onCampaignWritten((record) => seen.push(record.status));
    await expect(storage.setStatus("r", "abandoned")).resolves.toBeUndefined();
    expect(seen).toEqual(["abandoned"]);
    stop();
    stopBad();
  });

  test("a failed read after a status change never fails the write, and without listeners nothing is read", async () => {
    const inner = new MemoryCampaignStorage();
    const storage = new ObservedCampaignStorage(inner);
    await storage.create(run());
    const load = vi.spyOn(inner, "load");
    await storage.setStatus("r", "abandoned");
    expect(load).not.toHaveBeenCalled();
    const stop = onCampaignWritten(() => undefined);
    load.mockRejectedValueOnce(new Error("read failed"));
    await expect(storage.setStatus("r", "active")).resolves.toBeUndefined();
    stop();
  });

  test("reads pass through", async () => {
    const storage = new ObservedCampaignStorage(new MemoryCampaignStorage());
    await storage.create(run());
    expect((await storage.load("r"))?.id).toBe("r");
    expect(await storage.list()).toHaveLength(1);
  });
});
