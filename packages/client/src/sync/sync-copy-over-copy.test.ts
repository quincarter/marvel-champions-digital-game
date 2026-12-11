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
import { CAMPAIGN_STORAGE_SCHEMA, type CampaignRecord } from "../engine/campaign-storage.js";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { deriveCredentials } from "./sync-credentials.js";
import { SyncEngine, type SyncRunResult } from "./sync-engine.js";
import { FakeServer, FakeState } from "./sync-fakes.js";
import { IdbLocalSaveData } from "./sync-local.js";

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
  return { storage, local, sync };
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
    await pc.storage.create(record("r1", "own run"));
    await phone.storage.storeCopy(record("r1", "copy"), mark(lineStamp("r1", 1)));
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
