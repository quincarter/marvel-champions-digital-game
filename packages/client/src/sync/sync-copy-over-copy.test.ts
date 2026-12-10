/**
 * A synced online copy replaces a local online copy only when it is the same line or a descendant of it (the rule of
 * `decideStoreCopy`, docs/online-campaigns.md 6.2). A late push from another device never puts an older or forked copy over
 * a newer or just-replaced one, and the exchange settles: nothing keeps moving once both devices have synced.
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
const stampOnDisk = async (storage: IdbCampaignStorage): Promise<CampaignStamp> =>
  stampOfRecord((await storage.load("r1"))!);
const campaignKey = async (d: ReturnType<typeof device>): Promise<string> => {
  const found = (await d.local.snapshot()).find((r) => r.key.includes("r1"));
  if (!found) throw new Error("no campaign record");
  return found.key;
};

describe("a copy pulled over a local copy", () => {
  test("an older copy never replaces a newer one, and an equal one is not rewritten", async () => {
    const server = new FakeServer();
    const pc = device(server);
    await pc.storage.storeCopy(record("r1", "rev 9"), mark(lineStamp("r1", 9)));
    const key = await campaignKey(pc);
    const newer = (await pc.storage.load("r1"))!;
    const older = { ...newer, name: "rev 5", online: mark(lineStamp("r1", 5)) };
    await pc.local.apply([{ key, value: older }], []);
    expect((await pc.storage.load("r1"))?.name).toBe("rev 9");
    // The same copy again changes nothing (not even this device's token).
    const before = await pc.storage.load("r1");
    await pc.local.apply([{ key, value: { ...newer } }], []);
    expect(await pc.storage.load("r1")).toEqual(before);
    // A descendant does replace it.
    await pc.local.apply([{ key, value: { ...newer, name: "rev 12", online: mark(lineStamp("r1", 12)) } }], []);
    expect((await pc.storage.load("r1"))?.name).toBe("rev 12");
    expect((await stampOnDisk(pc.storage)).rev).toBe(12);
    // A fork of the held line (the same rev, another write) is kept out when it was stored earlier ...
    const fork = lineStamp("r1", 12, { writeId: "x" });
    await pc.local.apply([{ key, value: { ...newer, name: "fork", online: mark(fork, 1) } }], []);
    expect((await pc.storage.load("r1"))?.name).toBe("rev 12");
    // ... and replaces it when it was stored later (the one tie-break both devices apply, so they settle).
    await pc.local.apply([{ key, value: { ...newer, name: "fork", online: mark(fork, 9) } }], []);
    expect((await pc.storage.load("r1"))?.name).toBe("fork");
  });

  test("a late push from the phone never puts its older copy over the PC's, and both devices settle", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const pc = device(server);
    // The phone has the table's copy at rev 5 and syncs it up; the PC pulls it.
    await phone.storage.storeCopy(record("r1", "rev 5"), mark(lineStamp("r1", 5)));
    await phone.sync();
    await pc.sync();
    expect((await stampOnDisk(pc.storage)).rev).toBe(5);
    // The PC catches up to rev 9 at the table. Meanwhile the phone's own row is touched again (a re-store of its rev 5 under
    // another host name is a write) and pushed late, before the PC has synced.
    await pc.storage.storeCopy(record("r1", "rev 9"), mark(lineStamp("r1", 9)));
    await phone.storage.storeCopy(record("r1", "rev 5 renamed"), { ...mark(lineStamp("r1", 5)), hostName: "New host" });
    await phone.sync();
    await pc.sync();
    expect((await pc.storage.load("r1"))?.name).toBe("rev 9");
    expect((await stampOnDisk(pc.storage)).rev).toBe(9);
    // Settle: the PC's row is pushed, the phone takes it (a descendant), and then nothing moves either way.
    for (let i = 0; i < 4; i++) {
      await phone.sync();
      await pc.sync();
    }
    expect((await stampOnDisk(phone.storage)).rev).toBe(9);
    expect((await stampOnDisk(pc.storage)).rev).toBe(9);
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });

  test("a diverged copy replaces only a less recently stored one, so the devices agree and settle", async () => {
    const server = new FakeServer();
    const phone = device(server);
    const pc = device(server);
    await phone.storage.storeCopy(record("r1", "phone"), mark(lineStamp("r1", 7, { writeId: "phone-7" }), 100));
    await phone.sync();
    // The PC's copy is the one the player just replaced at the table (stored later).
    await pc.storage.storeCopy(record("r1", "pc"), mark(lineStamp("r1", 7, { writeId: "pc-7" }), 200));
    for (let i = 0; i < 6; i++) {
      await pc.sync();
      await phone.sync();
    }
    // The recently stored copy wins on both devices, and nothing is still moving.
    expect((await pc.storage.load("r1"))?.name).toBe("pc");
    expect((await phone.storage.load("r1"))?.name).toBe("pc");
    expect(await pc.sync()).toMatchObject({ pushed: 0, applied: 0 });
    expect(await phone.sync()).toMatchObject({ pushed: 0, applied: 0 });
  });
});
