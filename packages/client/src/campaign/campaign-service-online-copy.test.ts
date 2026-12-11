/** The service's side of online copies (docs/online-campaigns.md 6.2, 6.6 task 2). */
import { describe, expect, test } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import { CAMPAIGN_STORAGE_SCHEMA, MemoryCampaignStorage, type CampaignRecord } from "../engine/campaign-storage.js";
import { CampaignService } from "./campaign-service.js";
import type { CampaignStamp, OnlineCopyMark } from "./campaign-stamp.js";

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

const mark = (id: string, rev = 3): OnlineCopyMark => ({
  role: "copy",
  stamp: { branch: id, rev, writeId: `w${rev}`, recent: [{ rev, id: `w${rev}` }], ancestry: [] },
  runId: id,
  receivedAt: 9,
});

function make() {
  let clock = 1_000;
  const storage = new MemoryCampaignStorage();
  const campaigns = new CampaignService({
    storage,
    campaignDeps: { pool: {} },
    engineDeps: {} as never,
    now: () => (clock += 1),
  });
  return { storage, campaigns };
}

describe("CampaignService and online copies", () => {
  test("every write path refuses a copy with read-only-copy, and nothing is written", async () => {
    const { storage, campaigns } = make();
    await campaigns.storeCopy(record("r1"), mark("r1"));
    const copy = (await campaigns.load("r1"))!;
    const refusals = [
      () => campaigns.compose(copy),
      () => campaigns.discardAttempt({ ...copy, attempt: {} as never }),
      () => campaigns.setIssueModes(copy, { expert: true }),
      () => campaigns.setEasierStart(copy, true),
      () => campaigns.optIntoDeckFreeze(copy, 1),
      () => campaigns.putIfUnchanged(copy, { ...copy, name: "x" }),
      () => campaigns.restoreIfUnchanged(copy, copy),
      () => campaigns.abandon("r1"),
    ];
    for (const attempt of refusals) await expect(attempt()).rejects.toThrow(/read-only-copy/);
    expect(await storage.load("r1")).toEqual(copy);
  });

  test("storing a copy keeps the newest, answers the cap, and the stamp is derived on read", async () => {
    const { campaigns } = make();
    expect((await campaigns.storeCopy(record("r1"), mark("r1", 3))).status).toBe("stored");
    expect(await campaigns.stampOf("r1")).toEqual(mark("r1", 3).stamp);
    expect((await campaigns.storeCopy(record("r1"), mark("r1", 2))).status).toBe("kept");
    expect(await campaigns.stampOf("r1")).toEqual(mark("r1", 3).stamp);
    expect(await campaigns.stampOf("nope")).toBeNull();
    for (let i = 0; i < 19; i++) await campaigns.storeCopy(record(`c${i}`), mark(`c${i}`));
    expect((await campaigns.storeCopy(record("one-too-many"), mark("one-too-many"))).status).toBe("cap");
  });

  test("a promoted copy is an ordinary run: service writes work and keep the online mark and the line", async () => {
    const { campaigns } = make();
    await campaigns.storeCopy(record("r1"), mark("r1", 3));
    const promoted = await campaigns.promoteCopy("r1", "line-b");
    expect(promoted.status).toBe("ok");
    const run = (await campaigns.load("r1"))!;
    const written = await campaigns.setIssueModes(run, { expert: true });
    expect(written.online).toMatchObject({ role: "run", branch: "line-b" });
    expect(await campaigns.stampOf("r1")).toMatchObject({ branch: "line-b", rev: 4 });
  });

  test("a run without online reads and writes exactly as before: no mark, no copy schema", async () => {
    const { storage, campaigns } = make();
    const created = await storage.create(record("r1"));
    const written = await campaigns.setIssueModes(created, { expert: true });
    expect("online" in written).toBe(false);
    expect(written.recordSchema).toBe(CAMPAIGN_STORAGE_SCHEMA);
    expect((await campaigns.abandon("r1")).gamesRetired).toBe(true);
    expect((await storage.load("r1"))?.status).toBe("abandoned");
    // A copy of a run this device holds is never stored over it.
    expect((await campaigns.storeCopy(record("r1"), mark("r1", 99))).status).toBe("kept");
  });
});

describe("CampaignService.replaceCopy", () => {
  const diverged = { branch: "r1", rev: 3, writeId: "mine", recent: [{ rev: 3, id: "mine" }], ancestry: [] };
  const held = (): OnlineCopyMark => ({ ...mark("r1"), stamp: diverged });

  test("replaces the agreed copy with the validated table copy", async () => {
    const { campaigns } = make();
    await campaigns.storeCopy(record("r1", { name: "mine" }), held());
    const outcome = await campaigns.replaceCopy("r1", diverged, record("r1", { name: "table" }), mark("r1", 4));
    expect(outcome.status).toBe("replaced");
    expect((await campaigns.load("r1"))?.name).toBe("table");
  });

  test("refuses a record or mark for another run, an unhostable one and an oversized one, storing nothing", async () => {
    const { campaigns } = make();
    await campaigns.storeCopy(record("r1", { name: "mine" }), held());
    const other = await campaigns.replaceCopy("r1", diverged, record("r2"), mark("r1", 4));
    expect(other).toEqual({ status: "refused", reason: "invalid" });
    const wrongMark = await campaigns.replaceCopy("r1", diverged, record("r1"), mark("r2", 4));
    expect(wrongMark).toEqual({ status: "refused", reason: "invalid" });
    const won = await campaigns.replaceCopy("r1", diverged, record("r1", { status: "won" }), mark("r1", 4));
    expect(won).toEqual({ status: "refused", reason: "invalid" });
    const huge = await campaigns.replaceCopy(
      "r1",
      diverged,
      record("r1", { name: "q".repeat(2_000_000) }),
      mark("r1", 4),
    );
    expect(huge).toEqual({ status: "refused", reason: "too-big" });
    expect((await campaigns.load("r1"))?.name).toBe("mine");
  });

  test("never replaces a run this device holds", async () => {
    const { storage, campaigns } = make();
    await storage.create(record("r1", { name: "own" }));
    const outcome = await campaigns.replaceCopy("r1", diverged, record("r1", { name: "table" }), mark("r1", 4));
    expect(outcome).toEqual({ status: "kept", reason: "own-run" });
    expect((await campaigns.load("r1"))?.name).toBe("own");
  });
});

describe("CampaignService.replaceRun", () => {
  const mine = async (campaigns: CampaignService) => (await campaigns.stampOf("r1"))!;
  const roomOf = (from: CampaignStamp): OnlineCopyMark => ({
    ...mark("r1"),
    stamp: {
      ...from,
      rev: from.rev + 2,
      writeId: "room",
      recent: [{ rev: from.rev + 2, id: "room" }, { rev: from.rev + 1, id: "room-1" }, ...(from.recent ?? [])],
    },
  });

  test("replaces the run with the room's version and keeps the line going", async () => {
    const { storage, campaigns } = make();
    await storage.create(record("r1", { name: "mine" }));
    const before = await mine(campaigns);
    const room = roomOf(before);
    const outcome = await campaigns.replaceRun("r1", before, record("r1", { name: "room" }), room);
    expect(outcome.status).toBe("replaced");
    const row = (await campaigns.load("r1"))!;
    expect(row.name).toBe("room");
    expect(row.online?.role).toBe("run");
    expect(await campaigns.stampOf("r1")).toEqual(room.stamp);
  });

  test("answers the storage's reasons and refuses a bad record before asking it", async () => {
    const { storage, campaigns } = make();
    await storage.create(record("r1", { name: "mine" }));
    const before = await mine(campaigns);
    const room = roomOf(before);
    expect(await campaigns.replaceRun("r1", room.stamp, record("r1"), room)).toEqual({
      status: "kept",
      reason: "changed",
    });
    expect(await campaigns.replaceRun("r1", before, record("r1"), { ...room, stamp: before })).toEqual({
      status: "kept",
      reason: "not-newer",
    });
    expect(await campaigns.replaceRun("r1", before, record("r2"), room)).toEqual({
      status: "refused",
      reason: "invalid",
    });
    expect(await campaigns.replaceRun("r1", before, record("r1", { status: "won" }), room)).toEqual({
      status: "refused",
      reason: "invalid",
    });
    const huge = await campaigns.replaceRun("r1", before, record("r1", { name: "q".repeat(2_000_000) }), room);
    expect(huge).toEqual({ status: "refused", reason: "too-big" });
    expect((await campaigns.load("r1"))?.name).toBe("mine");
  });
});
