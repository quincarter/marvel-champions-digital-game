import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { cardId, TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { CAMPAIGN_STORAGE_SCHEMA, type CampaignRecord } from "../engine/campaign-storage.js";
import { tokenOf, withoutLocalToken } from "../engine/campaign-token.js";
import { IdbCampaignStorage } from "../engine/idb-campaign-storage.js";
import { exportSaveData, importSaveData } from "../save-data/save-data.js";
import { IdbLocalSaveData } from "./sync-local.js";

void cardId;

const log = () =>
  createCampaignLog(TRORS_CAMPAIGN_DEFINITION, {
    id: "c1",
    seats: [],
    modes: { campaign: { campaignId: TRORS_CAMPAIGN_DEFINITION.campaignId } },
    poolVersion: "t",
    seed: 1,
  });

const record = (over: Partial<CampaignRecord> = {}): CampaignRecord => ({
  ...log(),
  recordSchema: CAMPAIGN_STORAGE_SCHEMA,
  name: TRORS_CAMPAIGN.name,
  box: TRORS_CAMPAIGN.boxCode,
  createdAt: 1,
  updatedAt: 1,
  ...over,
});

function setup() {
  const factory = new IDBFactory();
  const storage = new IdbCampaignStorage(factory);
  const local = new IdbLocalSaveData({ indexedDB: factory, localStorage: null, openGameId: () => null });
  return { storage, local };
}

const KEY = "db:mc-campaigns:campaigns:c1";

describe("cloud sync and the campaign write token", () => {
  test("the token is local: a synced snapshot carries none; only the portable line (a real write) changes its hash", async () => {
    const { storage, local } = setup();
    const created = await storage.create(record());
    const before = (await local.snapshot()).find((r) => r.key === KEY)!;
    expect(before.value).not.toHaveProperty("revision");
    expect(before.value).not.toHaveProperty("writeId");
    expect(before.value).toHaveProperty("line");
    await storage.put({ ...created });
    const after = (await local.snapshot()).find((r) => r.key === KEY)!;
    expect(after.value).not.toHaveProperty("revision");
    expect(after.value).not.toHaveProperty("writeId");
    // Same content, but the write advanced the line, which sync carries so every device reads one stamp.
    expect((after.value as { line: { rev: number } }).line.rev).toBe(2);
    // Re-applying what was synced changes nothing further.
    await local.apply([{ key: KEY, value: after.value }], []);
    expect((await local.snapshot()).find((r) => r.key === KEY)!.hash).toBe(after.hash);
  });

  test("a sync apply of a different campaign at the same revision between apply and restore makes the restore a conflict", async () => {
    const { storage, local } = setup();
    const created = await storage.create(record());
    // The step: a write whose token a compensation will hold.
    const applied = await storage.put({ ...created, name: "Applied" });
    // Another device's record, at the very same revision number, arrives by sync.
    await local.apply(
      [
        {
          key: KEY,
          value: { ...withoutLocalToken(applied), name: "From the other device", revision: applied.revision },
        },
      ],
      [],
    );
    const restore = await storage.putIfRevision(created, tokenOf(applied));
    expect(restore.status).toBe("conflict");
    expect((await storage.load("c1"))?.name).toBe("From the other device");
  });

  test("a synced row advances the revision locally and gets a fresh write id, and a legacy remote row without a revision does too", async () => {
    const { storage, local } = setup();
    const created = await storage.create(record());
    const applied = await storage.put({ ...created });
    const legacy = withoutLocalToken(applied);
    await local.apply([{ key: KEY, value: { ...legacy, name: "Older client" } }], []);
    const stored = (await storage.load("c1"))!;
    expect(stored.name).toBe("Older client");
    expect(stored.revision).toBe((applied.revision ?? 0) + 1);
    expect(stored.writeId).not.toBe(applied.writeId);
    expect((await storage.putIfRevision(created, tokenOf(applied))).status).toBe("conflict");
  });

  test("a save-file import replaces the row through the same path: the export carries no token and the import invalidates an old one", async () => {
    const factory = new IDBFactory();
    const storage = new IdbCampaignStorage(factory);
    const created = await storage.create(record());
    const applied = await storage.put({ ...created, name: "Applied" });
    const deps = { indexedDB: factory, localStorage: null };
    const file = await exportSaveData(deps);
    const exported = file.databases["mc-campaigns"]!.stores["campaigns"]![0] as Record<string, unknown>;
    expect(exported).not.toHaveProperty("revision");
    expect(exported).not.toHaveProperty("writeId");
    await importSaveData(file, deps);
    const stored = (await storage.load("c1"))!;
    expect(stored.revision).toBe((applied.revision ?? 0) + 1);
    expect((await storage.putIfRevision(created, tokenOf(applied))).status).toBe("conflict");
  });
});
