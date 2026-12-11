/**
 * A local backup carries online copies (the player's own file), and an import goes by `storeCopy`'s rules: a copy never
 * replaces an own run or a newer or diverged copy, and a copy the device holds that the file lacks stays (docs/online-campaigns.md 6.2).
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
import { exportSaveData, importSaveData } from "./save-data.js";
import { parseSaveFile } from "./save-file.js";

const record = (id: string, name: string): CampaignRecord => ({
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
const mark = (id: string, stamp: CampaignStamp) => ({ role: "copy" as const, stamp, runId: id, receivedAt: 5 });
const deps = (factory: IDBFactory) => ({ indexedDB: factory, localStorage: null, now: () => 1 });

async function backup(factory: IDBFactory) {
  const file = await exportSaveData(deps(factory));
  const parsed = parseSaveFile(JSON.stringify(file));
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.file;
}

describe("a backup and online copies", () => {
  test("export then import keeps a copy", async () => {
    const from = new IDBFactory();
    await new IdbCampaignStorage(from).storeCopy(record("c1", "copy"), mark("c1", lineStamp("c1", 5)));
    const file = await backup(from);
    const to = new IDBFactory();
    await importSaveData(file, deps(to));
    const loaded = await new IdbCampaignStorage(to).load("c1");
    expect(loaded?.name).toBe("copy");
    expect(loaded?.online).toMatchObject({ role: "copy" });
  });

  test("an imported copy never replaces an own run or a newer copy, and a held copy the file lacks stays", async () => {
    const from = new IDBFactory();
    const source = new IdbCampaignStorage(from);
    await source.storeCopy(record("own", "file copy of own"), mark("own", lineStamp("own", 5)));
    await source.storeCopy(record("newer", "file old copy"), mark("newer", lineStamp("newer", 3)));
    await source.storeCopy(record("older", "file new copy"), mark("older", lineStamp("older", 9)));
    const file = await backup(from);

    const to = new IDBFactory();
    const here = new IdbCampaignStorage(to);
    await here.create(record("own", "my own run"));
    await here.storeCopy(record("newer", "held new copy"), mark("newer", lineStamp("newer", 8)));
    await here.storeCopy(record("older", "held old copy"), mark("older", lineStamp("older", 2)));
    await here.storeCopy(record("extra", "held extra"), mark("extra", lineStamp("extra", 4)));
    await importSaveData(file, deps(to));

    const after = new IdbCampaignStorage(to);
    expect((await after.load("own"))?.name).toBe("my own run");
    expect((await after.load("own"))?.online).toBeUndefined();
    expect((await after.load("newer"))?.name).toBe("held new copy");
    expect((await after.load("older"))?.name).toBe("file new copy");
    expect((await after.load("extra"))?.name).toBe("held extra");
  });
});
