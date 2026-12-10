/**
 * A pulled online copy that sync skips because the device holds the run itself (docs/online-campaigns.md 6.5) must
 * settle: the next sync pushes the own run once, and the one after it has nothing to do.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { CAMPAIGN_STORAGE_SCHEMA, type CampaignRecord } from "../engine/campaign-storage.js";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { deriveCredentials } from "./sync-credentials.js";
import { SyncEngine, type SyncRunResult } from "./sync-engine.js";
import { FakeServer, FakeState } from "./sync-fakes.js";
import { IdbLocalSaveData } from "./sync-local.js";

const creds = await deriveCredentials("ABCDEFGHJKMNPQRSTUVWXYZ23");

const record = (id: string): CampaignRecord => ({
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
  return { storage, sync };
}

describe("a copy of the device's own run, pulled by sync", () => {
  test("is skipped, then the own run is pushed once and the next sync does nothing", async () => {
    const server = new FakeServer();
    const guest = device(server);
    const owner = device(server);
    await owner.storage.create(record("r1"));
    await owner.sync();
    await guest.sync();
    // The guest's second device stores a copy of the run and syncs it up over the owner's row.
    const copyDevice = device(server);
    await copyDevice.storage.storeCopy(record("r1"), {
      role: "copy",
      stamp: { branch: "r1", rev: 9, writeId: "w9", ancestry: [] },
      runId: "r1",
      receivedAt: 5,
    });
    await copyDevice.sync();

    // The owner pulls the copy: the apply is skipped, the own run stays.
    expect(await owner.sync()).toMatchObject({ pulled: 1, pushed: 0 });
    expect((await owner.storage.load("r1"))?.online).toBeUndefined();
    // The next run pushes the own run back exactly once ...
    expect(await owner.sync()).toMatchObject({ pulled: 0, pushed: 1 });
    // ... and then nothing moves either way.
    expect(await owner.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await owner.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect((await owner.storage.load("r1"))?.online).toBeUndefined();
  });
});
