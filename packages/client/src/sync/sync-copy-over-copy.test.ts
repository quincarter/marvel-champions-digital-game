/**
 * Online copies never sync (docs/online-campaigns.md 6.2): a copy stays on the device that received it from the table. It is
 * left out of the sync snapshot, an incoming copy is ignored, and a remote delete never removes one, so no device's copy is
 * replaced or lost to another's and two devices holding diverged copies of one run keep both. Promoted and ordinary runs
 * sync as before.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { lineStamp, type CampaignStamp } from "../campaign/campaign-stamp.js";
import { CAMPAIGN_STORAGE_SCHEMA, stampOfRecord, type CampaignRecord } from "../engine/campaign-storage.js";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { exportSaveData, importSaveData } from "../save-data/save-data.js";
import { parseSaveFile } from "../save-data/save-file.js";
import { deriveCredentials } from "./sync-credentials.js";
import { SyncEngine, type SyncRunResult } from "./sync-engine.js";
import { FakeServer, FakeState } from "./sync-fakes.js";
import { IdbLocalSaveData } from "./sync-local.js";
import { recordKeyOf, sealRecord } from "./sync-records.js";

const creds = await deriveCredentials("ABCDEFGHJKMNPQRSTUVWXYZ23");

const record = (id: string, name = "run"): CampaignRecord => ({
  ...createCampaignLog(TRORS_CAMPAIGN_DEFINITION, {
    id,
    seats: [],
    modes: { campaign: { campaignId: TRORS_CAMPAIGN_DEFINITION.campaignId } },
    poolVersion: "t",
    seed: 1,
  }),
  recordSchema: CAMPAIGN_STORAGE_SCHEMA,
  name,
  box: TRORS_CAMPAIGN.boxCode,
  createdAt: 1,
  updatedAt: 1,
});

function device(server: FakeServer) {
  const factory = new IDBFactory();
  const storage = new IdbCampaignStorage(factory);
  const local = new IdbLocalSaveData({ indexedDB: factory, localStorage: null, openGameId: () => null });
  const engine = new SyncEngine({
    credentials: creds,
    api: server.api,
    local,
    state: new FakeState(),
    now: () => 10_000,
    resolveConflict: async () => "keep-both",
  });
  const sync = async (): Promise<SyncRunResult & { ok: true }> => {
    const result = await engine.sync();
    if (!result.ok) throw new Error(`sync failed: ${JSON.stringify(result.failure)}`);
    return result;
  };
  return { storage, local, sync, factory };
}

const mark = (stamp: CampaignStamp, receivedAt = 5) => ({ role: "copy" as const, stamp, runId: "r1", receivedAt });
const keysOf = async (d: ReturnType<typeof device>): Promise<string[]> => (await d.local.snapshot()).map((r) => r.key);
const campaignKey = (id = "r1"): string => `db:mc-campaigns:campaigns:${id}`;

describe("online copies stay on their device", () => {
  test("a copy is left out of the snapshot and never pushed", async () => {
    const server = new FakeServer();
    const phone = device(server);
    await phone.storage.storeCopy(record("r1", "copy"), mark(lineStamp("r1", 5)));
    expect((await keysOf(phone)).filter((k) => k.includes("r1"))).toEqual([]);
    const before = server.records.size;
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(server.records.size).toBe(before);
    expect((await phone.storage.load("r1"))?.online?.role).toBe("copy");
    // Still there, and still not a deletion, after more rounds.
    for (let i = 0; i < 3; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect((await phone.storage.load("r1"))?.name).toBe("copy");
  });

  test("an incoming copy is ignored, over nothing, a copy or an own run", async () => {
    const pc = device(new FakeServer());
    const incoming = {
      ...record("r1", "incoming"),
      recordSchema: CAMPAIGN_STORAGE_SCHEMA,
      online: mark(lineStamp("r1", 20)),
    };
    await pc.local.apply([{ key: campaignKey(), value: incoming }], []);
    expect(await pc.storage.load("r1")).toBeNull();
    await pc.storage.storeCopy(record("r1", "held"), mark(lineStamp("r1", 5)));
    await pc.local.apply([{ key: campaignKey(), value: incoming }], []);
    expect((await pc.storage.load("r1"))?.name).toBe("held");
    await pc.storage.deleteCopy("r1");
    await pc.storage.create(record("r1", "own"));
    await pc.local.apply([{ key: campaignKey(), value: incoming }], []);
    expect((await pc.storage.load("r1"))?.name).toBe("own");
  });

  test("a remote delete never removes a held copy, but removes an own run", async () => {
    const pc = device(new FakeServer());
    await pc.storage.storeCopy(record("r1", "held"), mark(lineStamp("r1", 5)));
    await pc.local.apply([], [campaignKey()]);
    expect((await pc.storage.load("r1"))?.name).toBe("held");
    await pc.storage.deleteCopy("r1");
    await pc.storage.create(record("r1", "own"));
    await pc.local.apply([], [campaignKey()]);
    expect(await pc.storage.load("r1")).toBeNull();
  });

  test("two devices with diverged copies of one run keep both, with reversed clocks and forks of unequal length", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const pc = device(server);
    // The phone's fork is short and was received last; the PC's is longer and was received first (reversed clocks).
    await phone.storage.storeCopy(record("r1", "phone fork"), mark(lineStamp("r1", 7, { writeId: "phone-7" }), 900));
    await pc.storage.storeCopy(record("r1", "pc fork"), mark(lineStamp("r1", 12, { writeId: "pc-12" }), 100));
    for (let i = 0; i < 6; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
    const phoneRow = await phone.storage.load("r1");
    const pcRow = await pc.storage.load("r1");
    expect(phoneRow?.name).toBe("phone fork");
    expect(phoneRow?.online).toMatchObject({ role: "copy", receivedAt: 900 });
    expect(pcRow?.name).toBe("pc fork");
    expect(pcRow?.online).toMatchObject({ role: "copy", receivedAt: 100 });
    expect(server.records.size).toBe(0);
  });

  test("an own run still syncs, and replaces a copy of the same run on another device", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const pc = device(server);
    const created = await pc.storage.create(record("r1", "own run"));
    // The copy is the run's own first write (an equal stamp), so the run replaces it.
    await phone.storage.storeCopy(record("r1", "copy"), mark(stampOfRecord(created)));
    await pc.sync();
    await phone.sync();
    expect((await phone.storage.load("r1"))?.name).toBe("own run");
    expect((await phone.storage.load("r1"))?.online).toBeUndefined();
    for (let i = 0; i < 3; i++) {
      await pc.sync();
      await phone.sync();
    }
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });

  test("a promoted copy (a run again) syncs up and settles", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const pc = device(server);
    await phone.storage.storeCopy(record("r1", "copy"), mark(lineStamp("r1", 3)));
    expect(await phone.sync()).toMatchObject({ pushed: 0 });
    expect((await phone.storage.promoteCopy("r1")).status).toBe("ok");
    expect((await phone.sync()).pushed).toBeGreaterThan(0);
    await pc.sync();
    expect((await pc.storage.load("r1"))?.online?.role).toBe("run");
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });
});

describe("an own run against a copy of the same run on this device", () => {
  /** One more write on the device's own run, named so a test can tell which one it holds. */
  const bump = async (d: ReturnType<typeof device>, name: string): Promise<CampaignRecord> => {
    const row = (await d.storage.load("r1"))!;
    return d.storage.put({ ...row, name });
  };
  const stampAt = async (d: ReturnType<typeof device>): Promise<CampaignStamp> =>
    stampOfRecord((await d.storage.load("r1"))!);
  /** A stamp one write past `base` on another device's line (a copy the table handed out after the base). */
  const pastOf = (base: CampaignStamp): CampaignStamp => ({
    ...base,
    rev: base.rev + 1,
    writeId: "table",
    recent: [{ rev: base.rev + 1, id: "table" }, ...(base.recent ?? [])],
  });

  async function settles(pc: ReturnType<typeof device>, phone: ReturnType<typeof device>, rounds = 4): Promise<void> {
    for (let i = 0; i < rounds; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
  }

  test("a run behind the copy leaves it alone, and nothing is pushed or deleted over several rounds", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await bump(pc, "v2");
    await phone.storage.storeCopy(record("r1", "table copy"), mark(pastOf(await stampAt(pc))));
    await pc.sync();
    const before = (await server.versionOf(creds, campaignKey()))!;
    expect(before).toBeDefined();
    await phone.sync();
    expect((await phone.storage.load("r1"))?.name).toBe("table copy");
    expect((await phone.storage.load("r1"))?.online?.role).toBe("copy");
    await settles(pc, phone);
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    expect(server.liveCount()).toBeGreaterThan(0);
    expect((await pc.storage.load("r1"))?.name).toBe("v2");
    expect((await phone.storage.load("r1"))?.name).toBe("table copy");
  });

  test("a run diverged from the copy leaves it alone and settles the same way", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await bump(pc, "v2");
    await phone.storage.storeCopy(record("r1", "forked copy"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await pc.sync();
    const before = (await server.versionOf(creds, campaignKey()))!;
    await phone.sync();
    await settles(pc, phone);
    expect((await phone.storage.load("r1"))?.name).toBe("forked copy");
    expect((await pc.storage.load("r1"))?.name).toBe("v2");
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
  });

  test("a run ahead of the copy replaces it", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await phone.storage.storeCopy(record("r1", "old copy"), mark(await stampAt(pc)));
    await bump(pc, "v2");
    await bump(pc, "v3");
    await pc.sync();
    await phone.sync();
    expect((await phone.storage.load("r1"))?.name).toBe("v3");
    expect((await phone.storage.load("r1"))?.online).toBeUndefined();
    await settles(pc, phone);
  });

  test("a kept copy is looked at again when the run moves on, and replaced once the run has caught up", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await bump(pc, "v2");
    await pc.sync();
    // The table's copy is the run's rev 3, which the PC has not pushed yet: the pushed rev 2 is behind it.
    await phone.storage.storeCopy(record("r1", "table copy"), mark(stampOfRecord(await bump(pc, "v3"))));
    await phone.sync();
    expect((await phone.storage.load("r1"))?.name).toBe("table copy");
    // Nothing moved on the server: not looked at again, not pushed, not deleted.
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    await pc.sync();
    // The run's write 3 reaches the cloud: the same key is checked again, and an equal run replaces the copy.
    expect((await phone.sync()).applied).toBeGreaterThan(0);
    expect((await phone.storage.load("r1"))?.name).toBe("v3");
    expect((await phone.storage.load("r1"))?.online).toBeUndefined();
    await settles(pc, phone);
  });

  test("a copy row an older build left in the cloud is ignored and never turns into a pushed delete", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const legacy = { ...record("r1", "legacy copy"), online: mark(lineStamp("r1", 5)) };
    const { recordKey, data } = await sealRecord(creds, campaignKey(), legacy, 7, {
      writer: { app: "0.0.1", content: "" },
    });
    await server.api.batch(creds, [{ key: recordKey, baseVersion: 0, data }]);
    const before = (await server.versionOf(creds, campaignKey()))!;
    for (let i = 0; i < 4; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await phone.storage.load("r1")).toBeNull();
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    expect(server.liveCount()).toBe(1);
  });
});

describe("a copy kept against the player's own run in the cloud", () => {
  /** The PC's own run (two writes, pushed) and a phone holding a copy diverged from it, kept by the phone's sync. */
  async function kept() {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    const first = stampOfRecord(await pc.storage.create(record("r1", "v1")));
    await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc v2" });
    await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await pc.sync();
    await phone.sync();
    expect((await phone.storage.load("r1"))?.name).toBe("table fork");
    return { server, pc, phone, first };
  }

  test("it cannot be promoted: the phone pushes nothing and the PC's run is untouched", async () => {
    const { server, pc, phone } = await kept();
    expect((await phone.storage.load("r1"))?.online).toMatchObject({ role: "copy", cloudRun: "held" });
    const before = (await server.versionOf(creds, campaignKey()))!;
    expect(await phone.storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
    expect((await phone.storage.load("r1"))?.online?.role).toBe("copy");
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    expect((await pc.storage.load("r1"))?.name).toBe("pc v2");
    expect((await phone.storage.load("r1"))?.name).toBe("table fork");
  });

  test("deleting it brings the own run on the next sync, with no new write from the PC", async () => {
    const { server, pc, phone } = await kept();
    const before = (await server.versionOf(creds, campaignKey()))!;
    expect(await phone.storage.deleteCopy("r1")).toBe(true);
    expect((await phone.sync()).applied).toBeGreaterThan(0);
    const run = await phone.storage.load("r1");
    expect(run?.name).toBe("pc v2");
    expect(run?.online).toBeUndefined();
    // Nothing was pushed over the PC's run, and it settles.
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
  });

  test("a copy that replaced it is still refused, and looked at again against the run by the next sync", async () => {
    const { server, pc, phone } = await kept();
    const before = (await server.versionOf(creds, campaignKey()))!;
    const held = (await phone.storage.load("r1"))!;
    const replaced = await phone.storage.replaceCopy(
      "r1",
      stampOfRecord(held),
      record("r1", "other fork"),
      mark(lineStamp("r1", 9, { writeId: "phone-9b" })),
    );
    expect(replaced.status).toBe("replaced");
    expect((await phone.storage.load("r1"))?.online).toMatchObject({ cloudRun: "recheck" });
    expect(await phone.storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
    // The next sync pulls the run again and keeps the new copy against it the same way.
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect((await phone.storage.load("r1"))?.name).toBe("other fork");
    expect((await phone.storage.load("r1"))?.online).toMatchObject({ role: "copy", cloudRun: "held" });
    expect(await phone.storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
    await pc.sync();
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
  });

  test("a replacement copy the run is ahead of is replaced by the run on the next sync", async () => {
    const { phone, first } = await kept();
    const held = (await phone.storage.load("r1"))!;
    // A copy of the run's own first write: behind what the cloud holds.
    await phone.storage.replaceCopy("r1", stampOfRecord(held), record("r1", "old table copy"), mark(first));
    await phone.sync();
    const run = await phone.storage.load("r1");
    expect(run?.name).toBe("pc v2");
    expect(run?.online).toBeUndefined();
  });

  test("a delete of the run in the cloud frees the copy to be promoted", async () => {
    const { server, pc, phone } = await kept();
    const recordKey = await recordKeyOf(creds, campaignKey());
    const version = (await server.versionOf(creds, campaignKey()))!;
    await server.api.batch(creds, [{ key: recordKey, baseVersion: version, deleted: true }]);
    await pc.sync();
    await phone.sync();
    const copy = await phone.storage.load("r1");
    expect(copy?.name).toBe("table fork");
    expect((copy?.online as { cloudRun?: string } | undefined)?.cloudRun).toBeUndefined();
    expect((await phone.storage.promoteCopy("r1")).status).toBe("ok");
  });
});

describe("flags and pulls that fail or go stale", () => {
  async function kept() {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc v2" });
    await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await pc.sync();
    await phone.sync();
    expect((await phone.storage.load("r1"))?.online).toMatchObject({ role: "copy", cloudRun: "held" });
    return { server, pc, phone };
  }
  const flagOf = async (d: ReturnType<typeof device>) =>
    (await d.storage.load("r1"))?.online as { cloudRun?: string } | undefined;
  const deleteRun = async (server: FakeServer) => {
    const recordKey = await recordKeyOf(creds, campaignKey());
    const version = (await server.versionOf(creds, campaignKey()))!;
    await server.api.batch(creds, [{ key: recordKey, baseVersion: version, deleted: true }]);
  };

  test("a replaced (recheck) copy is freed when the cloud's run is then deleted", async () => {
    const { server, phone } = await kept();
    const held = (await phone.storage.load("r1"))!;
    const replaced = await phone.storage.replaceCopy(
      "r1",
      stampOfRecord(held),
      record("r1", "other fork"),
      mark(lineStamp("r1", 9, { writeId: "phone-9b" })),
    );
    expect(replaced.status).toBe("replaced");
    expect((await flagOf(phone))?.cloudRun).toBe("recheck");
    await deleteRun(server);
    for (let i = 0; i < 3; i++) await phone.sync();
    expect((await flagOf(phone))?.cloudRun).toBeUndefined();
    expect((await phone.storage.load("r1"))?.name).toBe("other fork");
    expect((await phone.storage.promoteCopy("r1")).status).toBe("ok");
  });

  test("a failed re-pull after the copy is deleted does not lose the run: it comes back once the server does", async () => {
    const { server, phone } = await kept();
    await phone.storage.deleteCopy("r1");
    server.down = true;
    await expect(phone.sync()).rejects.toThrow(/sync failed/);
    await expect(phone.sync()).rejects.toThrow(/sync failed/);
    expect(await phone.storage.load("r1")).toBeNull();
    server.down = false;
    const before = (await server.versionOf(creds, campaignKey()))!;
    expect((await phone.sync()).applied).toBeGreaterThan(0);
    expect((await phone.storage.load("r1"))?.name).toBe("pc v2");
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
  });

  test("delete, re-store a copy, promote, sync: the promoted run is not pushed over the cloud's, and it settles", async () => {
    const { server, pc, phone } = await kept();
    const before = (await server.versionOf(creds, campaignKey()))!;
    await phone.storage.deleteCopy("r1");
    await phone.storage.storeCopy(record("r1", "table fork 2"), mark(lineStamp("r1", 10, { writeId: "phone-10" })));
    expect((await phone.storage.promoteCopy("r1")).status).toBe("ok");
    for (let i = 0; i < 4; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    expect((await pc.storage.load("r1"))?.name).toBe("pc v2");
    expect((await phone.storage.load("r1"))?.name).toBe("table fork 2");
  });

  test("a copy promoted before this device's sync ever saw the cloud's run is not pushed over it", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc v2" });
    await pc.sync();
    await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    expect((await phone.storage.promoteCopy("r1")).status).toBe("ok");
    for (let i = 0; i < 4; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
    expect((await pc.storage.load("r1"))?.name).toBe("pc v2");
    expect((await phone.storage.load("r1"))?.name).toBe("table fork");
  });

  test("an import then a promotion: the flag stays as recheck, and the next sync keeps the copy against the run again", async () => {
    const { server, phone } = await kept();
    const before = (await server.versionOf(creds, campaignKey()))!;
    const factory = phone.factory;
    const file = parseSaveFile(JSON.stringify(await exportSaveData({ indexedDB: factory, localStorage: null })));
    if (!file.ok) throw new Error(file.error);
    await importSaveData(file.file, { indexedDB: factory, localStorage: null });
    expect((await flagOf(phone))?.cloudRun).toBe("recheck");
    expect(await phone.storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0 });
    expect((await flagOf(phone))?.cloudRun).toBe("held");
    expect(await phone.storage.promoteCopy("r1")).toEqual({ status: "cloud-run" });
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
  });

  test("an imported flag with no cloud run behind it is cleared by the next sync", async () => {
    const { server, phone } = await kept();
    const factory = phone.factory;
    const file = parseSaveFile(JSON.stringify(await exportSaveData({ indexedDB: factory, localStorage: null })));
    if (!file.ok) throw new Error(file.error);
    await importSaveData(file.file, { indexedDB: factory, localStorage: null });
    await deleteRun(server);
    await phone.sync();
    expect((await flagOf(phone))?.cloudRun).toBeUndefined();
    expect((await phone.storage.promoteCopy("r1")).status).toBe("ok");
  });

  test("settling the flags clears every copy not named, in one go (what unlinking does)", async () => {
    const { phone } = await kept();
    await phone.local.settleCloudRuns?.(new Set([campaignKey("other")]));
    expect((await flagOf(phone))?.cloudRun).toBeUndefined();
    expect((await phone.storage.load("r1"))?.name).toBe("table fork");
    // The same copy is held again by the next sync, which also keeps a flagged copy it holds a kept run for.
    await phone.local.settleCloudRuns?.(new Set([campaignKey()]));
  });

  test("a copy row an older build left in the cloud is pulled once, not on every sync", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const legacy = { ...record("r1", "legacy copy"), online: mark(lineStamp("r1", 5)) };
    const { recordKey, data } = await sealRecord(creds, campaignKey(), legacy, 7, {
      writer: { app: "0.0.1", content: "" },
    });
    await server.api.batch(creds, [{ key: recordKey, baseVersion: 0, data }]);
    const pulled: number[] = [];
    for (let i = 0; i < 4; i++) pulled.push((await phone.sync()).pulled);
    expect(pulled[0]).toBe(1);
    expect(pulled.slice(1)).toEqual([0, 0, 0]);
  });
});

describe("a run against the cloud's run of the same id", () => {
  /** The PC's own run (two writes, pushed), and the stamp its row carries. */
  async function cloudRun() {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc v2" });
    await pc.sync();
    return { server, pc, phone, stamp: stampOfRecord((await pc.storage.load("r1"))!) };
  }

  test("a diverged promoted run is kept apart: no push or apply over several rounds, until it moves ahead", async () => {
    const { server, pc, phone } = await cloudRun();
    await phone.storage.storeCopy(record("r1", "fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await phone.storage.promoteCopy("r1");
    const before = (await server.versionOf(creds, campaignKey()))!;
    for (let i = 0; i < 4; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0, pulled: i === 0 ? 1 : 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    // A write on the phone's own line is still not proven ahead of the cloud's, so it is held too.
    await phone.storage.put({ ...(await phone.storage.load("r1"))!, name: "fork 2" });
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    expect((await pc.storage.load("r1"))?.name).toBe("pc v2");
  });

  test("a promoted run that is ahead of the cloud's pushes, and the other device applies it", async () => {
    const { pc, phone, stamp } = await cloudRun();
    await phone.storage.storeCopy(record("r1", "table"), mark(stamp));
    await phone.storage.promoteCopy("r1");
    await phone.storage.put({ ...(await phone.storage.load("r1"))!, name: "phone ahead" });
    expect((await phone.sync()).pushed).toBe(1);
    expect((await pc.sync()).applied).toBe(1);
    expect((await pc.storage.load("r1"))?.name).toBe("phone ahead");
    for (let i = 0; i < 2; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
  });

  test("a cloud run that is ahead of a promoted run is applied", async () => {
    const { pc, phone, stamp } = await cloudRun();
    await phone.storage.storeCopy(record("r1", "table"), mark(stamp));
    await phone.storage.promoteCopy("r1");
    await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc v3" });
    await pc.sync();
    expect(await phone.sync()).toMatchObject({ pushed: 0 });
    expect((await phone.storage.load("r1"))?.name).toBe("pc v3");
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });
});

describe("the run guard leaves ordinary runs on the plain sync path", () => {
  const edit = async (d: ReturnType<typeof device>, name: string) =>
    d.storage.put({ ...(await d.storage.load("r1"))!, name });
  const nameOf = async (d: ReturnType<typeof device>) => (await d.storage.load("r1"))?.name;
  const rawRow = (factory: IDBFactory, op: (store: IDBObjectStore) => void) =>
    new Promise<void>((resolve, reject) => {
      const open = factory.open("mc-campaigns");
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction("campaigns", "readwrite");
        op(tx.objectStore("campaigns"));
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => reject(tx.error);
      };
    });

  async function pair() {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await pc.sync();
    await phone.sync();
    return { server, pc, phone };
  }

  /** The player's own run held as a promoted fork on the phone, diverged from the PC's cloud run. */
  async function heldFork() {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    await edit(pc, "pc v2");
    await pc.sync();
    await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await phone.storage.promoteCopy("r1");
    await edit(phone, "fork played");
    await phone.sync();
    return { server, pc, phone };
  }

  for (const writes of [10, 30]) {
    test(`H: ${writes} writes on the PC between syncs, an unchanged phone applies the run and its later edit pushes`, async () => {
      const { pc, phone } = await pair();
      for (let i = 0; i < writes; i++) await edit(pc, `pc ${i}`);
      await pc.sync();
      expect((await phone.sync()).applied).toBe(1);
      expect(await nameOf(phone)).toBe(`pc ${writes - 1}`);
      await edit(phone, "phone edit");
      expect((await phone.sync()).pushed).toBe(1);
      await pc.sync();
      expect(await nameOf(pc)).toBe("phone edit");
    });
  }

  test("L: a legacy run with no line, edited by the upgraded PC, applies on the phone and its edits push", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    const { line: _line, ...legacy } = (await pc.storage.load("r1"))!;
    await rawRow(pc.factory, (s) => s.put({ ...legacy, revision: 3, writeId: "pcw3", name: "legacy" }));
    await pc.sync();
    await phone.sync();
    await edit(pc, "pc upgraded edit");
    await pc.sync();
    expect((await phone.sync()).applied).toBe(1);
    expect(await nameOf(phone)).toBe("pc upgraded edit");
    await edit(phone, "phone edit");
    expect((await phone.sync()).pushed).toBe(1);
    await pc.sync();
    expect(await nameOf(pc)).toBe("phone edit");
  });

  test("M: two offline edits of one ordinary run keep the last-writer-wins of before the guard", async () => {
    const { pc, phone } = await pair();
    await edit(pc, "pc edit");
    await edit(phone, "phone edit");
    await pc.sync();
    await phone.sync();
    await pc.sync();
    // The phone's write is the later one (its row is stamped after the PC's), so it wins on both devices, as on main.
    expect(await nameOf(pc)).toBe(await nameOf(phone));
    const winner = await nameOf(phone);
    for (let i = 0; i < 2; i++) {
      expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    }
    expect(await nameOf(pc)).toBe(winner);
    await edit(pc, "pc edit 2");
    await pc.sync();
    await phone.sync();
    expect(await nameOf(phone)).toBe("pc edit 2");
  });

  for (const [order, pcAt] of [
    ["newer", 9000],
    ["older", 1000],
  ] as const) {
    test(`N: a promoted fork wins the first upload and the original host's independent edit is stamped ${order} than the fork: both forks are kept`, async () => {
      const server = new FakeServer();
      const pc = device(server);
      const phone = device(server);
      await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
      await phone.storage.promoteCopy("r1");
      await phone.storage.put({ ...(await phone.storage.load("r1"))!, name: "fork played", updatedAt: 5000 });
      expect((await phone.sync()).pushed).toBe(1);
      const before = (await server.versionOf(creds, campaignKey()))!;
      await pc.storage.create(record("r1", "v1"));
      await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc independent", updatedAt: pcAt });
      for (let i = 0; i < 4; i++) {
        expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
        expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      }
      expect(await nameOf(pc)).toBe("pc independent");
      expect(await nameOf(phone)).toBe("fork played");
      expect(await server.versionOf(creds, campaignKey())).toBe(before);
    });
  }

  for (const [order, pcAt] of [
    ["newer", 9000],
    ["older", 1000],
  ] as const) {
    test(`N2: the cloud's promoted fork is deleted after the divergence settled (host's fork stamped ${order}): the host's ordinary fork survives and is uploaded`, async () => {
      const server = new FakeServer();
      const pc = device(server);
      const phone = device(server);
      await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
      await phone.storage.promoteCopy("r1");
      await phone.storage.put({ ...(await phone.storage.load("r1"))!, name: "fork played", updatedAt: 5000 });
      expect((await phone.sync()).pushed).toBe(1);
      await pc.storage.create(record("r1", "v1"));
      await pc.storage.put({ ...(await pc.storage.load("r1"))!, name: "pc independent", updatedAt: pcAt });
      for (let i = 0; i < 2; i++) {
        expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
        expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
      }
      const version = (await server.versionOf(creds, campaignKey()))!;
      await server.api.batch(creds, [
        { key: await recordKeyOf(creds, campaignKey()), baseVersion: version, deleted: true },
      ]);
      expect((await pc.sync()).pushed).toBe(1);
      expect(await nameOf(pc)).toBe("pc independent");
      expect(await server.versionOf(creds, campaignKey())).toBeGreaterThan(version);
      for (let i = 0; i < 2; i++) {
        await phone.sync();
        await pc.sync();
      }
      // The phone's own row was unchanged since its push, so it only catches up with the cloud (the plain apply, as on main).
      expect(await nameOf(pc)).toBe("pc independent");
    });
  }

  test("N3: a held ordinary fork is not replaced when the cloud's promoted run is replaced by another ordinary run", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    const other = device(server);
    await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await phone.storage.promoteCopy("r1");
    await phone.storage.put({ ...(await phone.storage.load("r1"))!, name: "fork played", updatedAt: 5000 });
    await phone.sync();
    await pc.storage.create(record("r1", "v1"));
    await edit(pc, "pc independent");
    await pc.sync();
    const version = (await server.versionOf(creds, campaignKey()))!;
    await server.api.batch(creds, [
      { key: await recordKeyOf(creds, campaignKey()), baseVersion: version, deleted: true },
    ]);
    await other.storage.create(record("r1", "v1"));
    await edit(other, "other independent");
    await edit(other, "other independent 2");
    await other.sync();
    for (let i = 0; i < 3; i++) await pc.sync();
    expect(await nameOf(pc)).toBe("pc independent");
  });

  test("O: an ahead promoted run in the cloud applies over an unchanged ordinary run", async () => {
    const { server, pc, phone } = await pair();
    const host = device(server);
    const stamp = stampOfRecord((await pc.storage.load("r1"))!);
    await host.storage.storeCopy(record("r1", "table"), mark(stamp));
    await host.storage.promoteCopy("r1");
    await edit(host, "promoted ahead");
    expect((await host.sync()).pushed).toBe(1);
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 1 });
    expect(await nameOf(phone)).toBe("promoted ahead");
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });

  test("I: a held fork stays held while the PC advances, and the run is not re-pulled every sync", async () => {
    const { server, pc, phone } = await heldFork();
    const before = (await server.versionOf(creds, campaignKey()))!;
    await edit(pc, "pc v3");
    await pc.sync();
    for (let i = 0; i < 3; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await nameOf(phone)).toBe("fork played");
    expect(await server.versionOf(creds, campaignKey())).toBeGreaterThan(before);
    await edit(phone, "fork 2");
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await nameOf(pc)).toBe("pc v3");
  });

  test("J: a held fork whose run is deleted in the cloud is put back, not deleted with it", async () => {
    const { server, pc, phone } = await heldFork();
    const version = (await server.versionOf(creds, campaignKey()))!;
    await server.api.batch(creds, [
      { key: await recordKeyOf(creds, campaignKey()), baseVersion: version, deleted: true },
    ]);
    expect((await phone.sync()).pushed).toBe(1);
    await pc.sync();
    expect(await nameOf(phone)).toBe("fork played");
    expect(await nameOf(pc)).toBe("fork played");
  });

  test("K: a held fork whose row is gone here pushes no delete, and the PC's run comes down later", async () => {
    const { server, pc, phone } = await heldFork();
    const before = (await server.versionOf(creds, campaignKey()))!;
    await rawRow(phone.factory, (s) => s.delete("r1"));
    expect(await nameOf(phone)).toBeUndefined();
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 1 });
    expect(await nameOf(phone)).toBe("pc v2");
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    await pc.sync();
    expect(await nameOf(pc)).toBe("pc v2");
    for (let i = 0; i < 2; i++) expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });
  test("N: a held fork whose row is deleted while the pull is in flight pushes no delete, and the PC's run comes down later", async () => {
    const { server, pc, phone } = await heldFork();
    const before = (await server.versionOf(creds, campaignKey()))!;
    const api = server.api as { changes: typeof server.api.changes };
    const changes = api.changes;
    let once = true;
    api.changes = async (...args: Parameters<typeof changes>) => {
      if (once) {
        once = false;
        await rawRow(phone.factory, (s) => s.delete("r1"));
      }
      return changes(...args);
    };
    expect((await phone.sync()).pushed).toBe(0);
    api.changes = changes;
    expect(await server.versionOf(creds, campaignKey())).toBe(before);
    await phone.sync();
    expect(await nameOf(phone)).toBe("pc v2");
    await pc.sync();
    expect(await nameOf(pc)).toBe("pc v2");
  });

  test("O: a held row replaced by an older backup of the cloud's run is released, and the cloud's run applies", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    await pc.storage.create(record("r1", "v1"));
    const older = (await pc.storage.load("r1"))!;
    await edit(pc, "pc v2");
    await pc.sync();
    await phone.storage.storeCopy(record("r1", "table fork"), mark(lineStamp("r1", 9, { writeId: "phone-9" })));
    await phone.storage.promoteCopy("r1");
    await edit(phone, "fork played");
    await phone.sync();
    await rawRow(phone.factory, (s) => s.put({ ...older, revision: 50, writeId: "imp" }));
    for (let i = 0; i < 3; i++) await phone.sync();
    expect(await nameOf(phone)).toBe("pc v2");
    await edit(pc, "pc v3");
    await pc.sync();
    await phone.sync();
    expect(await nameOf(phone)).toBe("pc v3");
  });
});

describe("a run replaced by the room's version (replaceRun)", () => {
  const roomStampOf = (mine: CampaignStamp, by = 2): CampaignStamp => {
    const rev = mine.rev + by;
    const added = Array.from({ length: by }, (_, i) => ({ rev: rev - i, id: `room${rev - i}` }));
    return { ...mine, rev, writeId: `room${rev}`, recent: [...added, ...(mine.recent ?? [])] };
  };

  test("it syncs up as the run's newest version, is not restored by the old cloud run and is never a copy upload", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const phone = device(server);
    const created = await pc.storage.create(record("r1", "old run"));
    await pc.sync();
    await phone.sync();
    expect((await phone.storage.load("r1"))?.name).toBe("old run");
    const room = roomStampOf(stampOfRecord(created));
    const outcome = await pc.storage.replaceRun("r1", stampOfRecord(created), record("r1", "room's"), mark(room));
    expect(outcome.status).toBe("replaced");
    // The replaced row is an own run: it is in the snapshot and it is what is pushed.
    expect(await keysOf(pc)).toContain(campaignKey());
    expect(await pc.sync()).toMatchObject({ pushed: 1 });
    for (let i = 0; i < 3; i++) {
      await phone.sync();
      await pc.sync();
    }
    expect((await pc.storage.load("r1"))?.name).toBe("room's");
    expect((await phone.storage.load("r1"))?.name).toBe("room's");
    expect((await phone.storage.load("r1"))?.online?.role).toBe("run");
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });

  test("a refused replacement pushes nothing", async () => {
    const server = new FakeServer();
    const pc = device(server);
    const created = await pc.storage.create(record("r1", "old run"));
    await pc.sync();
    const mine = stampOfRecord(created);
    expect((await pc.storage.replaceRun("r1", mine, record("r1", "x"), mark(mine))).status).toBe("kept");
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });
});
