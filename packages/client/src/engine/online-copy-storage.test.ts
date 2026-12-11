/**
 * Online copy rows (docs/online-campaigns.md 6.2, 6.5, 6.6 task 2), on both storages: the read-only guard, `storeCopy` (equal or
 * descendant only, never over a run, the cap of 20), `promoteCopy`, the derived stamp, and a run without `online` unchanged.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test, vi } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { compareStamps, type CampaignStamp, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import { IdbLocalSaveData } from "../sync/sync-local.js";
import { exportSaveData, importSaveData } from "../save-data/save-data.js";
import {
  CAMPAIGN_STORAGE_SCHEMA,
  MemoryCampaignStorage,
  ONLINE_COPY_RECORD_SCHEMA,
  ReadOnlyCopyError,
  isCloudRunCopy,
  markCarryingCloudRun,
  withoutCloudRun,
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

const stamp = (rev: number, over: Partial<CampaignStamp> = {}): CampaignStamp => ({
  branch: "run-a",
  rev,
  writeId: `w${rev}`,
  // Every write down to the first, so a later one is proven ahead of an earlier one.
  recent: Array.from({ length: rev }, (_, i) => ({ rev: rev - i, id: `w${rev - i}` })),
  ancestry: [],
  ...over,
});

const mark = (id: string, s: CampaignStamp, over: Partial<OnlineCopyMark> = {}): OnlineCopyMark => ({
  role: "copy",
  stamp: s,
  runId: id,
  hostName: "Host",
  receivedAt: 5,
  ...over,
});

describe("the cloud-run flag on a copy", () => {
  const flagged = (cloudRun?: "held" | "recheck") =>
    record("r1", { online: { ...mark("r1", stamp(3)), ...(cloudRun ? { cloudRun } : {}) } });
  test("only a copy carrying it is a cloud-run copy", () => {
    expect(isCloudRunCopy(flagged("held"))).toBe(true);
    expect(isCloudRunCopy(flagged("recheck"))).toBe(true);
    expect(isCloudRunCopy(flagged())).toBe(false);
    expect(isCloudRunCopy(null)).toBe(false);
  });
  test("a copy replacing a flagged one carries it on as recheck, and one replacing a plain one is plain", () => {
    expect(markCarryingCloudRun(mark("r1", stamp(4)), flagged("held")).cloudRun).toBe("recheck");
    expect(markCarryingCloudRun(mark("r1", stamp(4)), flagged()).cloudRun).toBeUndefined();
    expect(markCarryingCloudRun(mark("r1", stamp(4), { cloudRun: "held" }), null).cloudRun).toBeUndefined();
  });
  test("an imported row loses it", () => {
    expect(withoutCloudRun(flagged("held")).online).not.toHaveProperty("cloudRun");
    const plain = flagged();
    expect(withoutCloudRun(plain)).toBe(plain);
  });
});

describe.each<[string, () => CampaignStorage]>([
  ["memory", () => new MemoryCampaignStorage()],
  ["IndexedDB", () => new IdbCampaignStorage(new IDBFactory())],
])("%s online copies", (_name, make) => {
  test("a copy is stored with its mark, the copy schema and this device's own token, and lists with the mark", async () => {
    const storage = make();
    const result = await storage.storeCopy(record("r1", { revision: 99, writeId: "host-write" }), mark("r1", stamp(4)));
    expect(result.status).toBe("stored");
    const stored = (await storage.load("r1"))!;
    expect(stored.recordSchema).toBe(ONLINE_COPY_RECORD_SCHEMA);
    expect(stored.online).toEqual(mark("r1", stamp(4)));
    expect(stored.revision).toBe(1);
    expect(stored.writeId).not.toBe("host-write");
    expect((await storage.list())[0]?.online?.role).toBe("copy");
    expect(stampOfRecord(stored)).toEqual(stamp(4));
  });

  test("every offline write path refuses a copy and leaves it as it was", async () => {
    const storage = make();
    const { record: copy } = (await storage.storeCopy(record("r1"), mark("r1", stamp(4)))) as {
      record: CampaignRecord;
    };
    await expect(storage.put({ ...copy, name: "edited" })).rejects.toBeInstanceOf(ReadOnlyCopyError);
    await expect(
      storage.putIfRevision({ ...copy, name: "edited" }, { revision: 1, writeId: copy.writeId! }),
    ).rejects.toThrow(/read-only-copy/);
    await expect(storage.setStatus("r1", "abandoned")).rejects.toBeInstanceOf(ReadOnlyCopyError);
    // A run may not be written or created carrying a copy mark either.
    await expect(storage.create(record("r2", { online: mark("r2", stamp(1)) }))).rejects.toThrow(/read-only/);
    await storage.create(record("r3"));
    await expect(storage.put({ ...record("r3"), online: mark("r3", stamp(1)) })).rejects.toThrow(/read-only/);
    const after = (await storage.load("r1"))!;
    expect(after.name).toBe(copy.name);
    expect(after.status).toBe(copy.status);
    expect(after.revision).toBe(copy.revision);
  });

  test("a copy replaces only an equal or descendant copy", async () => {
    const storage = make();
    await storage.storeCopy(record("r1", { name: "v4" }), mark("r1", stamp(4)));
    expect((await storage.storeCopy(record("r1", { name: "v5" }), mark("r1", stamp(5)))).status).toBe("stored");
    expect((await storage.storeCopy(record("r1", { name: "v5 again" }), mark("r1", stamp(5)))).status).toBe("kept");
    expect(
      (await storage.storeCopy(record("r1", { name: "v5 renamed host" }), mark("r1", stamp(5), { hostName: "Other" })))
        .status,
    ).toBe("stored");
    expect(await storage.storeCopy(record("r1", { name: "v3" }), mark("r1", stamp(3)))).toEqual({
      status: "kept",
      reason: "newer",
    });
    expect(
      await storage.storeCopy(record("r1", { name: "other" }), mark("r1", stamp(5, { writeId: "other" }))),
    ).toEqual({ status: "kept", reason: "diverged" });
    // A resumed line that grew out of rev 5 replaces it; a line that did not does not.
    const resumed = stamp(7, { branch: "run-b", ancestry: [{ branch: "run-a", atRev: 5, id: "w5" }] });
    expect((await storage.storeCopy(record("r1", { name: "resumed" }), mark("r1", resumed))).status).toBe("stored");
    expect((await storage.storeCopy(record("r1", { name: "old line" }), mark("r1", stamp(6)))).status).toBe("kept");
    expect((await storage.load("r1"))?.name).toBe("resumed");
  });

  test("a copy is never stored over a run this device holds", async () => {
    const storage = make();
    await storage.create(record("r1", { name: "mine" }));
    expect(await storage.storeCopy(record("r1", { name: "theirs" }), mark("r1", stamp(50)))).toEqual({
      status: "kept",
      reason: "own-run",
    });
    expect((await storage.load("r1"))?.name).toBe("mine");
  });

  test("a mark for another run id is refused", async () => {
    await expect(make().storeCopy(record("r1"), mark("other", stamp(1)))).rejects.toThrow(/names run other/);
  });

  test("the cap: the 21st copy is not stored, a stored one still updates, and deleting one frees a place", async () => {
    const storage = make();
    for (let i = 0; i < 20; i++)
      expect((await storage.storeCopy(record(`c${i}`), mark(`c${i}`, stamp(1)))).status).toBe("stored");
    // Own runs do not count toward the 20.
    await storage.create(record("mine"));
    expect(await storage.storeCopy(record("c20"), mark("c20", stamp(1)))).toEqual({ status: "cap" });
    expect((await storage.storeCopy(record("c3"), mark("c3", stamp(2)))).status).toBe("stored");
    expect(await storage.deleteCopy("mine")).toBe(false);
    expect(await storage.deleteCopy("c0")).toBe(true);
    expect((await storage.storeCopy(record("c20"), mark("c20", stamp(1)))).status).toBe("stored");
  });

  test("promoting a copy makes it a writable run on a new line that keeps the copy's stamp until a real write", async () => {
    const storage = make();
    await storage.storeCopy(record("r1"), mark("r1", stamp(4), { seatNumber: 2 }));
    const promoted = await storage.promoteCopy("r1", "line-b");
    expect(promoted.status).toBe("ok");
    const run = (await storage.load("r1"))!;
    expect(run.recordSchema).toBe(CAMPAIGN_STORAGE_SCHEMA);
    expect(run.online).toEqual({
      role: "run",
      branch: "line-b",
      parent: stamp(4),
      seatNumber: 2,
    });
    expect(stampOfRecord(run)).toEqual(stamp(4));
    const written = await storage.put({ ...run, name: "played on" });
    expect(stampOfRecord(written)).toEqual({
      branch: "line-b",
      rev: 5,
      writeId: written.writeId,
      // The new line's first write starts its recent list alone.
      recent: [{ rev: 5, id: written.writeId!.slice(0, 8) }],
      // The first hop carries the parent's recent writes, so a copy that is an earlier write of the parent line is proven below it.
      ancestry: [{ branch: "run-a", atRev: 4, id: "w4", recent: stamp(4).recent }],
    });
    // It is a run now: not a copy to promote again, and a later copy never replaces it.
    expect((await storage.promoteCopy("r1")).status).toBe("not-a-copy");
    expect((await storage.storeCopy(record("r1"), mark("r1", stamp(99)))).status).toBe("kept");
    expect((await storage.promoteCopy("missing")).status).toBe("not-a-copy");
  });

  test("only an active copy is promoted: a won or lost one stays a read-only copy", async () => {
    const storage = make();
    await storage.storeCopy(record("r1", { status: "won" }), mark("r1", stamp(4)));
    await storage.storeCopy(record("r2", { status: "lost" }), mark("r2", stamp(4)));
    expect((await storage.promoteCopy("r1")).status).toBe("not-a-copy");
    expect((await storage.promoteCopy("r2")).status).toBe("not-a-copy");
    expect((await storage.load("r1"))?.online?.role).toBe("copy");
    expect((await storage.load("r2"))?.online?.role).toBe("copy");
  });

  test("storing an equal copy again writes nothing unless the host name or seat changed", async () => {
    const storage = make();
    const first = await storage.storeCopy(record("r1"), mark("r1", stamp(4)));
    const stored = (first as { record: CampaignRecord }).record;
    expect(await storage.storeCopy(record("r1"), mark("r1", stamp(4), { receivedAt: 99 }))).toEqual({
      status: "kept",
      reason: "equal",
    });
    expect((await storage.load("r1"))?.revision).toBe(stored.revision);
    expect((await storage.storeCopy(record("r1"), mark("r1", stamp(4), { hostName: "Other" }))).status).toBe("stored");
    expect(
      (await storage.storeCopy(record("r1"), mark("r1", stamp(4), { hostName: "Other", seatNumber: 2 }))).status,
    ).toBe("stored");
  });

  test("a run without online reads, writes and lists as before: no mark appears anywhere", async () => {
    const storage = make();
    const created = await storage.create(record("r1"));
    const put = await storage.put({ ...created, name: "again" });
    await storage.setStatus("r1", "abandoned");
    expect(
      (await storage.putIfRevision(put, { revision: put.revision! + 1, writeId: (await storage.load("r1"))!.writeId! }))
        .status,
    ).toBe("ok");
    const stored = (await storage.load("r1"))!;
    expect("online" in stored).toBe(false);
    expect(stored.recordSchema).toBe(CAMPAIGN_STORAGE_SCHEMA);
    const [summary] = await storage.list();
    expect("online" in summary!).toBe(false);
    expect(stampOfRecord(stored)).toEqual({
      branch: "r1",
      rev: stored.line!.rev,
      writeId: stored.writeId,
      recent: stored.line!.recent,
      ancestry: [],
    });
    // Four writes on this line, newest first, each named by the first characters of its write id.
    expect(stored.line!.recent!.map((w) => w.rev)).toEqual([4, 3, 2, 1]);
  });
});

describe("a copy row in sync and in a save file", () => {
  test("sync leaves the copy row out of its snapshot and ignores an incoming one", async () => {
    const factory = new IDBFactory();
    const storage = new IdbCampaignStorage(factory);
    const local = new IdbLocalSaveData({ indexedDB: factory, localStorage: null, openGameId: () => null });
    await storage.storeCopy(record("r1"), mark("r1", stamp(4)));
    expect((await local.snapshot()).find((r) => r.key === "db:mc-campaigns:campaigns:r1")).toBeUndefined();
    // Another device never receives it (and a copy row that did arrive is ignored).
    const other = new IDBFactory();
    const otherStorage = new IdbCampaignStorage(other);
    const otherLocal = new IdbLocalSaveData({ indexedDB: other, localStorage: null, openGameId: () => null });
    const row = { ...(await storage.load("r1"))! };
    await otherLocal.apply([{ key: "db:mc-campaigns:campaigns:r1", value: row }], []);
    expect(await otherStorage.load("r1")).toBeNull();
  });

  test("a save-file export and import keep the copy row", async () => {
    const factory = new IDBFactory();
    const storage = new IdbCampaignStorage(factory);
    await storage.storeCopy(record("r1"), mark("r1", stamp(4)));
    const deps = { indexedDB: factory, localStorage: null };
    const file = await exportSaveData(deps);
    await importSaveData(file, deps);
    const back = (await storage.load("r1"))!;
    expect(back.online).toEqual(mark("r1", stamp(4)));
    expect(back.recordSchema).toBe(ONLINE_COPY_RECORD_SCHEMA);
  });
});

describe("the stamp survives a sync to a device with other local revisions", () => {
  const rowOf = async (local: IdbLocalSaveData, id: string) =>
    (await local.snapshot()).find((r) => r.key === `db:mc-campaigns:campaigns:${id}`)!;

  async function syncAcross(from: IDBFactory, to: IDBFactory, id: string): Promise<IdbCampaignStorage> {
    const fromLocal = new IdbLocalSaveData({ indexedDB: from, localStorage: null, openGameId: () => null });
    const toLocal = new IdbLocalSaveData({ indexedDB: to, localStorage: null, openGameId: () => null });
    const row = await rowOf(fromLocal, id);
    await toLocal.apply([{ key: row.key, value: row.value }], []);
    return new IdbCampaignStorage(to);
  }

  test("a promoted, written run reads the same stamp on the second device", async () => {
    const aFactory = new IDBFactory();
    const a = new IdbCampaignStorage(aFactory);
    await a.storeCopy(record("r1"), mark("r1", stamp(4)));
    await a.promoteCopy("r1", "line-b");
    const run = (await a.load("r1"))!;
    await a.put({ ...run, name: "one" });
    await a.put({ ...(await a.load("r1"))!, name: "two" });
    const onA = stampOfRecord((await a.load("r1"))!);
    expect(onA).toMatchObject({ branch: "line-b", rev: 6, ancestry: [{ branch: "run-a", atRev: 4, id: "w4" }] });

    // The second device already has a row for the run with a much higher local revision.
    const bFactory = new IDBFactory();
    const b = new IdbCampaignStorage(bFactory);
    await b.create(record("r1"));
    for (let i = 0; i < 7; i++) await b.put({ ...(await b.load("r1"))!, name: `b${i}` });
    const second = await syncAcross(aFactory, bFactory, "r1");
    const onB = (await second.load("r1"))!;
    expect(onB.revision).not.toBe((await a.load("r1"))!.revision);
    expect(stampOfRecord(onB)).toEqual(onA);
  });

  test("a promoted run with no write since keeps the parent's stamp on the second device", async () => {
    const aFactory = new IDBFactory();
    const a = new IdbCampaignStorage(aFactory);
    await a.storeCopy(record("r1"), mark("r1", stamp(4)));
    await a.promoteCopy("r1", "line-b");
    const second = await syncAcross(aFactory, new IDBFactory(), "r1");
    expect(stampOfRecord((await second.load("r1"))!)).toEqual(stamp(4));
  });

  test("two synced copies of a run on their own line, with the same content, compare equal", async () => {
    const aFactory = new IDBFactory();
    const a = new IdbCampaignStorage(aFactory);
    await a.create(record("r1"));
    await a.put({ ...(await a.load("r1"))!, name: "edited" });
    const bFactory = new IDBFactory();
    // The other device's own counter is somewhere else entirely.
    const b = new IdbCampaignStorage(bFactory);
    await b.create(record("filler"));
    const second = await syncAcross(aFactory, bFactory, "r1");
    const onA = stampOfRecord((await a.load("r1"))!);
    const onB = stampOfRecord((await second.load("r1"))!);
    expect(compareStamps(onA, onB)).toBe("equal");
    expect(onB.writeId).not.toBe("");
  });

  test("a write counts on from the row it replaces, whatever line the written record carries", async () => {
    const a = new IdbCampaignStorage(new IDBFactory());
    await a.create(record("r1"));
    const row = (await a.load("r1"))!;
    const high = await a.put({ ...row, line: { rev: 50, writeId: row.writeId ?? "" } });
    expect(high.line?.rev).toBe(2);
    // An older record (a compensation's `before`) never rewinds the line.
    const back = await a.put({ ...row });
    expect(back.line?.rev).toBe(3);
    expect(stampOfRecord(back)).toMatchObject({ branch: "r1", rev: 3 });
  });

  test("a run with no line is a legacy stamp until its first write, which starts a line with that write only", async () => {
    const factory = new IDBFactory();
    // A row as an older build stored it: a local token and no `line`.
    const storage = new IdbCampaignStorage(factory);
    const created = await storage.create(record("old"));
    const { line: _line, ...noLine } = created;
    await new Promise<void>((resolve, reject) => {
      const open = factory.open("mc-campaigns");
      open.onsuccess = () => {
        const tx = open.result.transaction("campaigns", "readwrite");
        tx.objectStore("campaigns").put(noLine);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
    const before = stampOfRecord((await storage.load("old"))!);
    expect(before).toMatchObject({ branch: "old", rev: created.revision, legacy: true, recent: [] });
    const written = await storage.put({ ...noLine, name: "played" });
    const after = stampOfRecord(written);
    expect(after).not.toHaveProperty("legacy");
    // The line's first write names the legacy write it replaced, which is the host's own previous write: guests holding the
    // legacy stamp are behind it, not diverged.
    expect(after.recent).toEqual([
      { rev: created.revision! + 1, id: written.writeId!.slice(0, 8) },
      { rev: created.revision!, id: created.writeId!.slice(0, 8) },
    ]);
    expect(compareStamps(after, before)).toBe("ahead");
    expect(compareStamps(before, after)).toBe("behind");
    // A legacy stamp from another device (the same revision, another write) is still diverged.
    expect(compareStamps(after, { ...before, writeId: "other-device" })).toBe("diverged");
  });

  test("a guest's copy of a legacy run's first hosted session catches up to the host's first write", async () => {
    const factory = new IDBFactory();
    const host = new IdbCampaignStorage(factory);
    const created = await host.create(record("old"));
    const { line: _line, ...noLine } = created;
    await new Promise<void>((resolve, reject) => {
      const open = factory.open("mc-campaigns");
      open.onsuccess = () => {
        const tx = open.result.transaction("campaigns", "readwrite");
        tx.objectStore("campaigns").put(noLine);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
    // Bind: the host publishes the legacy stamp and the guest stores that copy.
    const published = stampOfRecord((await host.load("old"))!);
    expect(published.legacy).toBe(true);
    const guest = new MemoryCampaignStorage();
    expect((await guest.storeCopy(noLine, mark("old", published))).status).toBe("stored");
    // The host's first write, then the keeper stores the new copy: it replaces, it is not "diverged".
    const written = await host.put({ ...noLine, name: "played" });
    const next = stampOfRecord(written);
    expect(await guest.storeCopy(written, mark("old", next))).toMatchObject({ status: "stored" });
    expect(stampOfRecord((await guest.load("old"))!)).toEqual(next);
    // A second write goes on the same way.
    const again = await host.put({ ...written, name: "played more" });
    expect((await guest.storeCopy(again, mark("old", stampOfRecord(again)))).status).toBe("stored");

    // A guest holding a legacy stamp from another device's run (the same revision, another write) stays diverged.
    const stale = new MemoryCampaignStorage();
    await stale.storeCopy(noLine, mark("old", { ...published, writeId: "other-device" }));
    expect(await stale.storeCopy(written, mark("old", next))).toEqual({ status: "kept", reason: "diverged" });
  });

  test("a run written before the line existed has a non-empty write id even with no token", () => {
    expect(stampOfRecord(record("old"))).toMatchObject({ branch: "old", rev: 0, writeId: "legacy", legacy: true });
  });
});

describe.each<[string, () => CampaignStorage]>([
  ["memory", () => new MemoryCampaignStorage()],
  ["IndexedDB", () => new IdbCampaignStorage(new IDBFactory())],
])("%s replaceCopy", (_name, make) => {
  test("replaces the stored copy only while it still is the one the player agreed to discard", async () => {
    const storage = make();
    await storage.storeCopy(record("r1", { name: "mine, diverged" }), mark("r1", stamp(5, { writeId: "mine" })));
    const table = mark("r1", stamp(4), { hostName: "Table" });
    const done = await storage.replaceCopy(
      "r1",
      stamp(5, { writeId: "mine" }),
      record("r1", { name: "the table's" }),
      table,
    );
    expect(done.status).toBe("replaced");
    const row = (await storage.load("r1"))!;
    expect(row.name).toBe("the table's");
    expect(row.online).toEqual(table);
    expect(row.recordSchema).toBe(ONLINE_COPY_RECORD_SCHEMA);
    expect(stampOfRecord(row)).toEqual(stamp(4));
  });

  test("a row that changed since the player chose is left alone", async () => {
    const storage = make();
    await storage.storeCopy(record("r1", { name: "first" }), mark("r1", stamp(5, { writeId: "mine" })));
    // A newer write of the same copy landed (or a sync replaced it) before Replace committed.
    const second = stamp(6, {
      recent: [
        { rev: 6, id: "w6" },
        { rev: 5, id: "mine" },
      ],
    });
    expect((await storage.storeCopy(record("r1", { name: "second" }), mark("r1", second))).status).toBe("stored");
    const before = (await storage.load("r1"))!;
    const outcome = await storage.replaceCopy(
      "r1",
      stamp(5, { writeId: "mine" }),
      record("r1", { name: "the table's" }),
      mark("r1", stamp(4)),
    );
    expect(outcome).toEqual({ status: "kept", reason: "changed" });
    expect(await storage.load("r1")).toEqual(before);
  });

  test("a run this device holds is never replaced, and a missing row is not created", async () => {
    const storage = make();
    await storage.create(record("r1", { name: "mine" }));
    const own = (await storage.load("r1"))!;
    expect(
      await storage.replaceCopy("r1", stampOfRecord(own), record("r1", { name: "theirs" }), mark("r1", stamp(9))),
    ).toEqual({
      status: "kept",
      reason: "own-run",
    });
    expect((await storage.load("r1"))?.name).toBe("mine");
    expect(await storage.replaceCopy("gone", stamp(1), record("gone"), mark("gone", stamp(1)))).toEqual({
      status: "kept",
      reason: "missing",
    });
    expect(await storage.load("gone")).toBeNull();
  });

  test("a record or mark for another run is refused", async () => {
    const storage = make();
    await storage.storeCopy(record("r1"), mark("r1", stamp(5)));
    await expect(storage.replaceCopy("r1", stamp(5), record("r2"), mark("r2", stamp(1)))).rejects.toThrow();
    await expect(storage.replaceCopy("r1", stamp(5), record("r1"), mark("other", stamp(1)))).rejects.toThrow();
    expect((await storage.load("r1"))?.online?.role).toBe("copy");
  });
});

describe("IndexedDB replaceCopy under a failing write", () => {
  test("a quota error that arrives as an aborted transaction leaves the old copy and answers no success", async () => {
    const storage = new IdbCampaignStorage(new IDBFactory());
    await storage.storeCopy(record("r1", { name: "kept" }), mark("r1", stamp(5, { writeId: "mine" })));
    const before = (await storage.load("r1"))!;
    const original = IDBObjectStore.prototype.put;
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore["put"]>
    ) {
      const request = original.apply(this, args);
      // The put is accepted; the commit then fails: the transaction aborts with the quota error.
      const transaction = this.transaction;
      queueMicrotask(() => {
        Object.defineProperty(transaction, "error", { value: new DOMException("quota", "QuotaExceededError") });
        transaction.abort();
      });
      return request;
    });
    try {
      await expect(
        storage.replaceCopy(
          "r1",
          stamp(5, { writeId: "mine" }),
          record("r1", { name: "the table's" }),
          mark("r1", stamp(4)),
        ),
      ).rejects.toThrow(/quota/);
    } finally {
      put.mockRestore();
    }
    expect(await storage.load("r1")).toEqual(before);
    const again = await storage.replaceCopy(
      "r1",
      stamp(5, { writeId: "mine" }),
      record("r1", { name: "the table's" }),
      mark("r1", stamp(4)),
    );
    expect(again.status).toBe("replaced");
  });

  test("a quota error on the write leaves the old copy exactly as it was and answers no success", async () => {
    const storage = new IdbCampaignStorage(new IDBFactory());
    await storage.storeCopy(record("r1", { name: "kept" }), mark("r1", stamp(5, { writeId: "mine" })));
    const before = (await storage.load("r1"))!;
    const put = vi.spyOn(IDBObjectStore.prototype, "put").mockImplementationOnce(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    try {
      await expect(
        storage.replaceCopy(
          "r1",
          stamp(5, { writeId: "mine" }),
          record("r1", { name: "the table's" }),
          mark("r1", stamp(4)),
        ),
      ).rejects.toThrow(/quota/);
    } finally {
      put.mockRestore();
    }
    expect(await storage.load("r1")).toEqual(before);
    // The storage still works afterwards.
    const again = await storage.replaceCopy(
      "r1",
      stamp(5, { writeId: "mine" }),
      record("r1", { name: "the table's" }),
      mark("r1", stamp(4)),
    );
    expect(again.status).toBe("replaced");
  });
});

describe.each<[string, () => { storage: CampaignStorage; flag: (id: string) => Promise<void> }]>([
  [
    "memory",
    () => {
      const storage = new MemoryCampaignStorage();
      return { storage, flag: async (id) => storage.flagCloudRun(id) };
    },
  ],
  [
    "IndexedDB",
    () => {
      const factory = new IDBFactory();
      const local = new IdbLocalSaveData({ indexedDB: factory, localStorage: null, openGameId: () => null });
      // What sync does: an own run of the same id arrives that is diverged from the copy, and the copy is kept against it.
      return {
        storage: new IdbCampaignStorage(factory),
        flag: async (id) =>
          void (await local.apply([{ key: `db:mc-campaigns:campaigns:${id}`, value: record(id) }], [])),
      };
    },
  ],
])("%s: a copy kept against the cloud's run", (_name, make) => {
  test("promoting it is refused with cloud-run and leaves the row a copy, until the flag is gone", async () => {
    const { storage, flag } = make();
    await storage.storeCopy(record("r1", { name: "fork" }), mark("r1", stamp(4)));
    await flag("r1");
    expect(isCloudRunCopy(await storage.load("r1"))).toBe(true);
    expect(await storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
    const after = (await storage.load("r1"))!;
    expect(after.online?.role).toBe("copy");
    expect(after.name).toBe("fork");
  });

  test("a copy replacing it carries the flag as recheck, and a promotion is still refused", async () => {
    const { storage, flag } = make();
    await storage.storeCopy(record("r1"), mark("r1", stamp(4)));
    await flag("r1");
    const held = (await storage.load("r1"))!;
    const replaced = await storage.replaceCopy(
      "r1",
      stampOfRecord(held),
      record("r1", { name: "next" }),
      mark("r1", stamp(4, { writeId: "x" })),
    );
    expect(replaced.status).toBe("replaced");
    expect((await storage.load("r1"))?.online).toMatchObject({ cloudRun: "recheck" });
    expect(await storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
  });
});
