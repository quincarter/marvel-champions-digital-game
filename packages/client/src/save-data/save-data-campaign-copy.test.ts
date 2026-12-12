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
import { CAMPAIGN_STORAGE_SCHEMA, MAX_ONLINE_COPIES, type CampaignRecord } from "../engine/campaign-storage.js";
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
    // The file's copy of the own run and of the newer copy are kept out, and the import says so.
    expect(await importSaveData(file, deps(to))).toMatchObject({ copiesKept: 2, copiesSkipped: 0 });

    const after = new IdbCampaignStorage(to);
    expect((await after.load("own"))?.name).toBe("my own run");
    expect((await after.load("own"))?.online).toBeUndefined();
    expect((await after.load("newer"))?.name).toBe("held new copy");
    expect((await after.load("older"))?.name).toBe("file new copy");
    expect((await after.load("extra"))?.name).toBe("held extra");
  });

  test("a diverged held copy stays over the file's, and is counted", async () => {
    const from = new IDBFactory();
    await new IdbCampaignStorage(from).storeCopy(
      record("d", "file fork"),
      mark("d", lineStamp("d", 5, { writeId: "file-5" })),
    );
    const file = await backup(from);
    const to = new IDBFactory();
    await new IdbCampaignStorage(to).storeCopy(
      record("d", "held fork"),
      mark("d", lineStamp("d", 5, { writeId: "held-5" })),
    );
    expect(await importSaveData(file, deps(to))).toMatchObject({ copiesKept: 1, copiesSkipped: 0 });
    const after = await new IdbCampaignStorage(to).load("d");
    expect(after?.name).toBe("held fork");
    expect(after?.online).toMatchObject({ role: "copy", stamp: { writeId: "held-5" } });
  });

  test("the file's own run replaces a held copy of the same run", async () => {
    const from = new IDBFactory();
    await new IdbCampaignStorage(from).create(record("o", "file run"));
    const file = await backup(from);
    const to = new IDBFactory();
    await new IdbCampaignStorage(to).storeCopy(record("o", "held copy"), mark("o", lineStamp("o", 4)));
    expect(await importSaveData(file, deps(to))).toMatchObject({ copiesKept: 0, copiesSkipped: 0 });
    const after = await new IdbCampaignStorage(to).load("o");
    expect(after?.name).toBe("file run");
    expect(after?.online).toBeUndefined();
  });

  test("a held copy the file has a row for is counted once, whatever the order of the file's rows", async () => {
    const from = new IDBFactory();
    const source = new IdbCampaignStorage(from);
    // Row keys sort a-y before b-x: the file lists the new copy Y first, then X, which the device already holds.
    await source.storeCopy(record("a-y", "file Y"), mark("a-y", lineStamp("a-y", 2)));
    await source.storeCopy(record("b-x", "file X"), mark("b-x", lineStamp("b-x", 9)));
    const file = await backup(from);
    const to = new IDBFactory();
    const here = new IdbCampaignStorage(to);
    await here.storeCopy(record("b-x", "held X"), mark("b-x", lineStamp("b-x", 2)));
    for (let i = 0; i < MAX_ONLINE_COPIES - 1; i++)
      await here.storeCopy(record(`h${i}`, `held ${i}`), mark(`h${i}`, lineStamp(`h${i}`, 2)));
    expect(await importSaveData(file, deps(to))).toMatchObject({ copiesKept: 0, copiesSkipped: 1 });
    const rows = await new IdbCampaignStorage(to).list();
    expect(rows).toHaveLength(MAX_ONLINE_COPIES);
    // X was replaced by the file's newer copy (it was held, so it is not a new row); Y was the one skipped.
    expect((await here.load("b-x"))?.name).toBe("file X");
    expect(await here.load("a-y")).toBeNull();
  });

  test("copies past the device's cap are skipped and counted, and held copies stay", async () => {
    const from = new IDBFactory();
    const source = new IdbCampaignStorage(from);
    for (let i = 0; i < 3; i++)
      await source.storeCopy(record(`f${i}`, `file ${i}`), mark(`f${i}`, lineStamp(`f${i}`, 2)));
    const file = await backup(from);
    const to = new IDBFactory();
    const here = new IdbCampaignStorage(to);
    for (let i = 0; i < MAX_ONLINE_COPIES - 1; i++)
      await here.storeCopy(record(`h${i}`, `held ${i}`), mark(`h${i}`, lineStamp(`h${i}`, 2)));
    expect(await importSaveData(file, deps(to))).toMatchObject({ copiesKept: 0, copiesSkipped: 2 });
    const rows = await new IdbCampaignStorage(to).list();
    expect(rows).toHaveLength(MAX_ONLINE_COPIES);
    for (let i = 0; i < MAX_ONLINE_COPIES - 1; i++) expect((await here.load(`h${i}`))?.name).toBe(`held ${i}`);
  });
});
