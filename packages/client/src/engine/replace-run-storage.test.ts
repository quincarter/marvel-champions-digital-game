/**
 * `CampaignStorage.replaceRun` ("Take the room's version", docs/host-migration.md 2.14), on both storages: the run is replaced
 * only while its stamp still equals what the player agreed to discard and the room's stamp is ahead of it; the row written is
 * an ordinary run on the room's line and the rev counter goes on from it; a refusal writes nothing and tells sync nothing.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, describe, expect, test, vi } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { compareStamps, type CampaignStamp, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import { ObservedCampaignStorage, onCampaignWritten } from "../campaign/campaign-writes.js";
import { onSaveDataChanged } from "../sync/save-data-changed.js";
import {
  CAMPAIGN_STORAGE_SCHEMA,
  MemoryCampaignStorage,
  stampOfRecord,
  type CampaignRecord,
  type CampaignStorage,
} from "./campaign-storage.js";
import { IdbCampaignStorage } from "./idb-campaign-storage.js";

const record = (id: string, over: Partial<CampaignRecord> = {}): CampaignRecord => ({
  ...createCampaignLog(TRORS_CAMPAIGN_DEFINITION, {
    id,
    seats: [],
    modes: { campaign: { campaignId: TRORS_CAMPAIGN_DEFINITION.campaignId } },
    poolVersion: "t",
    seed: 1,
  }),
  recordSchema: CAMPAIGN_STORAGE_SCHEMA,
  name: TRORS_CAMPAIGN.name,
  box: TRORS_CAMPAIGN.boxCode,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

/** The room's stamp, `by` writes past `mine` on the same line (so it is proven ahead of it). */
const aheadOf = (mine: CampaignStamp, by = 2): CampaignStamp => {
  const rev = mine.rev + by;
  const added = Array.from({ length: by }, (_, i) => ({ rev: rev - i, id: `room${rev - i}` }));
  return { ...mine, rev, writeId: `room${rev}`, recent: [...added, ...(mine.recent ?? [])] };
};

const mark = (id: string, stamp: CampaignStamp): OnlineCopyMark => ({
  role: "copy",
  stamp,
  runId: id,
  hostName: "Table",
  receivedAt: 5,
});

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
});

describe.each<[string, () => CampaignStorage]>([
  ["memory", () => new MemoryCampaignStorage()],
  ["IndexedDB", () => new IdbCampaignStorage(new IDBFactory())],
])("%s replaceRun", (_name, make) => {
  async function held(storage: CampaignStorage) {
    const created = await storage.create(record("r1", { name: "mine" }));
    const mine = stampOfRecord(created);
    return { mine, room: aheadOf(mine) };
  }

  test("replaces the run with the room's version: an ordinary run on the room's line", async () => {
    const storage = make();
    const { mine, room } = await held(storage);
    const outcome = await storage.replaceRun("r1", mine, record("r1", { name: "the room's" }), mark("r1", room));
    expect(outcome.status).toBe("replaced");
    const row = (await storage.load("r1"))!;
    expect(row.name).toBe("the room's");
    expect(row.online?.role).toBe("run");
    expect(row.recordSchema).toBe(CAMPAIGN_STORAGE_SCHEMA);
    expect(compareStamps(stampOfRecord(row), room)).toBe("equal");
    expect(row.line).toMatchObject({ rev: room.rev, writeId: room.writeId });
  });

  test("the rev counter continues after a replace and is never reset", async () => {
    const storage = make();
    const { mine, room } = await held(storage);
    await storage.replaceRun("r1", mine, record("r1"), mark("r1", room));
    const next = await storage.put((await storage.load("r1"))!);
    expect(next.line?.rev).toBe(room.rev + 1);
    expect(compareStamps(stampOfRecord(next), room)).toBe("ahead");
    expect((await storage.put(next)).line?.rev).toBe(room.rev + 2);
  });

  test("changed: the run's stamp moved since the offer", async () => {
    const storage = make();
    const { mine, room } = await held(storage);
    await storage.put((await storage.load("r1"))!);
    const before = (await storage.load("r1"))!;
    expect(await storage.replaceRun("r1", mine, record("r1", { name: "x" }), mark("r1", room))).toEqual({
      status: "kept",
      reason: "changed",
    });
    expect(await storage.load("r1")).toEqual(before);
  });

  test("not-newer: an equal, behind or diverged room is never written", async () => {
    const storage = make();
    const { mine } = await held(storage);
    const before = (await storage.load("r1"))!;
    const diverged = { ...mine, branch: "other", writeId: "z", recent: [{ rev: mine.rev, id: "z" }] };
    for (const room of [mine, { ...mine, rev: 0, writeId: "w0", recent: [] }, diverged]) {
      expect(await storage.replaceRun("r1", mine, record("r1", { name: "x" }), mark("r1", room))).toEqual({
        status: "kept",
        reason: "not-newer",
      });
    }
    expect(await storage.load("r1")).toEqual(before);
  });

  test("not-a-run: a copy row is never replaced here", async () => {
    const storage = make();
    const base = { branch: "run-a", rev: 3, writeId: "w3", recent: [{ rev: 3, id: "w3" }], ancestry: [] };
    await storage.storeCopy(record("r1", { name: "copy" }), mark("r1", base));
    const before = (await storage.load("r1"))!;
    expect(await storage.replaceRun("r1", base, record("r1"), mark("r1", aheadOf(base)))).toEqual({
      status: "kept",
      reason: "not-a-run",
    });
    expect(await storage.load("r1")).toEqual(before);
  });

  test("missing: nothing is created", async () => {
    const storage = make();
    const s = aheadOf({ branch: "gone", rev: 1, writeId: "w1", recent: [{ rev: 1, id: "w1" }], ancestry: [] });
    expect(await storage.replaceRun("gone", s, record("gone"), mark("gone", s))).toEqual({
      status: "kept",
      reason: "missing",
    });
    expect(await storage.load("gone")).toBeNull();
  });

  test("a record or mark for another run throws and changes nothing", async () => {
    const storage = make();
    const { mine, room } = await held(storage);
    const before = (await storage.load("r1"))!;
    await expect(storage.replaceRun("r1", mine, record("r2"), mark("r2", room))).rejects.toThrow();
    await expect(storage.replaceRun("r1", mine, record("r1"), mark("other", room))).rejects.toThrow();
    expect(await storage.load("r1")).toEqual(before);
  });
});

describe("IndexedDB replaceRun: atomicity and sync notification", () => {
  test("a refusal writes nothing and sends no write notification; a replace sends one", async () => {
    const storage = new IdbCampaignStorage(new IDBFactory());
    const created = await storage.create(record("r1"));
    const mine = stampOfRecord(created);
    const heard = vi.fn();
    stops.push(onSaveDataChanged(heard));
    const put = vi.spyOn(IDBObjectStore.prototype, "put");
    try {
      await storage.replaceRun("r1", aheadOf(mine), record("r1"), mark("r1", aheadOf(mine))); // changed
      await storage.replaceRun("r1", mine, record("r1"), mark("r1", mine)); // not newer
      expect(put).not.toHaveBeenCalled();
      expect(heard).not.toHaveBeenCalled();
      await storage.replaceRun("r1", mine, record("r1"), mark("r1", aheadOf(mine)));
      expect(put).toHaveBeenCalledTimes(1);
      expect(heard).toHaveBeenCalledWith("campaign");
    } finally {
      put.mockRestore();
    }
  });

  test("a failing write leaves the run exactly as it was", async () => {
    const storage = new IdbCampaignStorage(new IDBFactory());
    const mine = stampOfRecord(await storage.create(record("r1", { name: "mine" })));
    const before = (await storage.load("r1"))!;
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    try {
      await expect(
        storage.replaceRun("r1", mine, record("r1", { name: "room" }), mark("r1", aheadOf(mine))),
      ).rejects.toThrow(/quota/);
    } finally {
      put.mockRestore();
    }
    expect(await storage.load("r1")).toEqual(before);
    expect((await storage.replaceRun("r1", mine, record("r1"), mark("r1", aheadOf(mine)))).status).toBe("replaced");
  });
});

describe("replaceRun and the host's room listener", () => {
  test("the observed storage does not report a replaced run as a host write", async () => {
    const storage = new ObservedCampaignStorage(new MemoryCampaignStorage());
    const told = vi.fn();
    stops.push(onCampaignWritten(told));
    const mine = stampOfRecord(await storage.create(record("r1")));
    expect(told).toHaveBeenCalledTimes(1);
    const outcome = await storage.replaceRun("r1", mine, record("r1"), mark("r1", aheadOf(mine)));
    expect(outcome.status).toBe("replaced");
    expect(told).toHaveBeenCalledTimes(1);
  });
});
