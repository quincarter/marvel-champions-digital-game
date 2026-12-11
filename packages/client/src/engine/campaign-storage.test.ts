/**
 * One contract, two storages — the same shape as `game-storage.test.ts` and `deck-storage.test.ts`, so
 * `MemoryCampaignStorage` (Vitest, and the in-app default) is proven to behave exactly like `IdbCampaignStorage`.
 *
 * Built against MC10's real `TRORS_CAMPAIGN_DEFINITION`/`TRORS_CAMPAIGN`, not a hand-rolled fixture: the first
 * real `CampaignLog` this repo can produce, so the round trip proves a record shape that actually exists.
 */
import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { describe, expect, test } from "vitest";
import { cardId, TRORS_CAMPAIGN, TRORS_STARTER_DECKS } from "@mc/content";
import { createCampaignLog, type CampaignCardFace, type CampaignLog, type CampaignSeatSetup } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import {
  advancedWrite,
  CAMPAIGN_STORAGE_SCHEMA,
  MemoryCampaignStorage,
  type CampaignRecord,
  type CampaignStorage,
} from "./campaign-storage.js";
import { IdbCampaignStorage } from "./idb-campaign-storage.js";
import { revisionOf } from "./campaign-storage.js";
import { tokenOf, withoutLocalToken } from "./campaign-token.js";
import { MAX_STAMP_RECENT } from "../campaign/campaign-stamp.js";

function seatFor(starterDeckId: string, seatNumber: number): CampaignSeatSetup {
  const starter = TRORS_STARTER_DECKS.find((deck) => (deck.id as string) === starterDeckId);
  if (!starter) throw new Error(`no trors starter deck "${starterDeckId}"`);
  return {
    seatNumber,
    identityCardId: starter.identityCardId,
    deck: { identityCardId: starter.identityCardId, aspects: starter.aspects, cards: starter.cards },
  };
}

const SEATS: readonly CampaignSeatSetup[] = [
  seatFor("hawkeye-leadership", 1),
  seatFor("spider-woman-aggression-justice", 2),
];

let nextLogId = 0;

const freshLog = (): CampaignLog =>
  createCampaignLog(TRORS_CAMPAIGN_DEFINITION, {
    id: `campaign-storage-test-${nextLogId++}`,
    seats: SEATS,
    modes: { campaign: { campaignId: TRORS_CAMPAIGN_DEFINITION.campaignId } },
    poolVersion: "storage-test",
    seed: 1234,
  });

const record = (overrides: Partial<CampaignRecord> = {}): CampaignRecord => ({
  ...freshLog(),
  recordSchema: CAMPAIGN_STORAGE_SCHEMA,
  name: TRORS_CAMPAIGN.name,
  box: TRORS_CAMPAIGN.boxCode,
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
});

/** The record without its write token and its portable line counter, both the storage's own. */
const withoutPortableLine = (row: CampaignRecord) => {
  const { line: _line, ...rest } = withoutLocalToken(row) as CampaignRecord;
  return rest;
};

describe.each<[string, () => CampaignStorage]>([
  ["memory", () => new MemoryCampaignStorage()],
  ["IndexedDB", () => new IdbCampaignStorage(new IDBFactory())],
])("%s campaign storage", (_name, make) => {
  test("a created campaign round-trips exactly", async () => {
    const storage = make();
    const stored = record({ id: "c1" });
    await storage.create(stored);
    // Stored at revision 1: the storage owns the counter.
    const loaded = (await storage.load("c1"))!;
    expect(withoutPortableLine(loaded)).toEqual(stored);
    expect(loaded.revision).toBe(1);
    expect(typeof loaded.writeId).toBe("string");
  });

  test("creating over an existing id is refused, not silently overwritten", async () => {
    const storage = make();
    await storage.create(record({ id: "c1" }));
    await expect(storage.create(record({ id: "c1", name: "Different" }))).rejects.toThrow();
    expect((await storage.load("c1"))?.name).toBe(TRORS_CAMPAIGN.name);
  });

  test("put overwrites the whole record atomically", async () => {
    const storage = make();
    const original = record({ id: "c1" });
    await storage.create(original);
    const advanced: CampaignRecord = { ...original, updatedAt: 5, status: "won" };
    await storage.put(advanced);
    const loaded = (await storage.load("c1"))!;
    expect(withoutPortableLine(loaded)).toEqual(advanced);
    expect(loaded.revision).toBe(2);
  });

  test("a pack campaign's embedded pack reference round-trips, and a base record has none", async () => {
    const storage = make();
    const pack = { id: "some-pack", version: "1", name: "Some Pack", packs: [] };
    await storage.create(record({ id: "p1", pack }));
    await storage.create(record({ id: "b1" }));
    expect((await storage.load("p1"))?.pack).toEqual(pack);
    // The shelf's row names the pack and its issues, never carrying the content.
    expect((await storage.list()).find((row) => row.id === "p1")?.pack).toEqual({
      id: "some-pack",
      version: "1",
      name: "Some Pack",
      nodeCount: 0,
      nodeIds: [],
    });
    expect(await storage.load("b1")).not.toHaveProperty("pack");
    expect(await storage.list()).toHaveLength(2);
  });

  test("an unknown campaign loads as null", async () => {
    expect(await make().load("nope")).toBeNull();
  });

  test("list projects every record to a summary, most recently played first", async () => {
    const storage = make();
    await storage.create(record({ id: "old", updatedAt: 1 }));
    await storage.create(record({ id: "new", updatedAt: 9 }));

    const rows = await storage.list();
    expect(rows.map((row) => row.id)).toEqual(["new", "old"]);
    const row = rows.find((candidate) => candidate.id === "new");
    expect(row).toMatchObject({
      campaignId: TRORS_CAMPAIGN_DEFINITION.campaignId,
      name: TRORS_CAMPAIGN.name,
      box: TRORS_CAMPAIGN.boxCode,
      status: "active",
    });
    // Listing metadata only: no seat deck, no history, no shared/hidden fields — the same instinct `SaveMeta`
    // keeps `game-storage.ts`'s summary row free of a save's ~68 KB baseline.
    expect(row).not.toHaveProperty("history");
    expect(row).not.toHaveProperty("hidden");
    expect(row?.seats).toEqual([
      { seatNumber: 1, identityCardId: SEATS[0]?.identityCardId },
      { seatNumber: 2, identityCardId: SEATS[1]?.identityCardId },
    ]);
  });

  test("setStatus changes only the status, leaving the rest of the record untouched", async () => {
    const storage = make();
    await storage.create(record({ id: "c1" }));
    await storage.setStatus("c1", "abandoned");
    const loaded = await storage.load("c1");
    expect(loaded?.status).toBe("abandoned");
    expect(loaded?.name).toBe(TRORS_CAMPAIGN.name);
  });

  test("what comes back is a copy: mutating it doesn't change the stored campaign", async () => {
    const storage = make();
    const stored = record({ id: "c1" });
    await storage.create(stored);
    const loaded = await storage.load("c1");
    (loaded!.removedFromCampaign as CampaignCardFace[]).push({ cardId: cardId("99999") });
    expect((await storage.load("c1"))?.removedFromCampaign).toEqual([]);
  });

  test("every write advances the revision: create, put, a same-timestamp put and a status change", async () => {
    const storage = make();
    const first = await storage.create(record({ id: "c1", updatedAt: 7 }));
    expect(revisionOf(first)).toBe(1);
    const second = await storage.put({ ...first, updatedAt: 7 });
    expect(revisionOf(second)).toBe(2);
    await storage.setStatus("c1", "abandoned");
    expect(revisionOf(await storage.load("c1"))).toBe(3);
  });

  test("putIfRevision writes only while the stored revision is the one expected, and answers the stored record", async () => {
    const storage = make();
    const created = await storage.create(record({ id: "c1" }));
    const outcome = await storage.putIfRevision({ ...created, name: "Edited" }, tokenOf(created));
    expect(outcome.status).toBe("ok");
    if (outcome.status !== "ok") return;
    expect(revisionOf(outcome.record)).toBe(2);
    expect((await storage.load("c1"))?.name).toBe("Edited");
  });

  test("a write sharing the same updatedAt is still a conflict: revisions, not clocks, are compared", async () => {
    const storage = make();
    const created = await storage.create(record({ id: "c1", updatedAt: 5 }));
    await storage.put({ ...created, name: "Newer", updatedAt: 5 });
    const outcome = await storage.putIfRevision({ ...created, name: "Stale" }, tokenOf(created));
    expect(outcome.status).toBe("conflict");
    expect((await storage.load("c1"))?.name).toBe("Newer");
  });

  test("a status-only update (an abandon) is a conflict too, and a rollback cannot resurrect the run", async () => {
    const storage = make();
    const created = await storage.create(record({ id: "c1" }));
    const applied = await storage.put({ ...created, updatedAt: 3 });
    await storage.setStatus("c1", "abandoned");
    const outcome = await storage.putIfRevision(created, tokenOf(applied));
    expect(outcome.status).toBe("conflict");
    expect((await storage.load("c1"))?.status).toBe("abandoned");
  });

  test("a missing run is a conflict with no current record", async () => {
    const outcome = await make().putIfRevision(record({ id: "gone" }), { revision: 1 });
    expect(outcome).toEqual({ status: "conflict", current: null });
  });

  test("two writers racing from the same revision: exactly one wins, the other conflicts and nothing is lost", async () => {
    const storage = make();
    const created = await storage.create(record({ id: "c1" }));
    const [a, b] = await Promise.all([
      storage.putIfRevision({ ...created, name: "A" }, tokenOf(created)),
      storage.putIfRevision({ ...created, name: "B" }, tokenOf(created)),
    ]);
    expect([a.status, b.status].sort()).toEqual(["conflict", "ok"]);
    const winner = a.status === "ok" ? "A" : "B";
    expect((await storage.load("c1"))?.name).toBe(winner);
    expect(revisionOf(await storage.load("c1"))).toBe(2);
  });

  test("a write that lands between a caller's read and its conditional write makes that write conflict", async () => {
    const storage = make();
    const created = await storage.create(record({ id: "c1" }));
    const read = await storage.load("c1");
    // Another writer commits after the read and before the conditional write.
    await storage.put({ ...created, name: "Interleaved" });
    const outcome = await storage.putIfRevision({ ...read!, name: "From the stale read" }, tokenOf(read));
    expect(outcome.status).toBe("conflict");
    expect((await storage.load("c1"))?.name).toBe("Interleaved");
  });

  test("two devices can reach the same revision with different records: the write id tells them apart", async () => {
    const storage = make();
    const created = await storage.create(record({ id: "c1" }));
    const mine = await storage.put({ ...created, name: "Mine" });
    // A token another device would hold: the same revision, a different write.
    const theirs = { revision: revisionOf(mine), writeId: "another-device-write" };
    const outcome = await storage.putIfRevision({ ...created, name: "Compensation" }, theirs);
    expect(outcome.status).toBe("conflict");
    expect((await storage.load("c1"))?.name).toBe("Mine");
    expect((await storage.putIfRevision({ ...created, name: "Mine again" }, tokenOf(mine))).status).toBe("ok");
  });

  test("every write gets its own write id, even at the same time", async () => {
    const storage = make();
    const a = await storage.create(record({ id: "c1" }));
    const b = await storage.put({ ...a });
    const c = await storage.put({ ...a });
    expect(new Set([a.writeId, b.writeId, c.writeId]).size).toBe(3);
  });
});

describe("a record stored before revisions existed", () => {
  test("reads as revision 0, and the first conditional write against 0 succeeds and advances it to 1", async () => {
    const factory = new IDBFactory();
    // Write the old shape straight into the store: no `revision` field.
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = factory.open("mc-campaigns", 1);
      open.onupgradeneeded = () => open.result.createObjectStore("campaigns", { keyPath: "id" });
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("campaigns", "readwrite");
      tx.objectStore("campaigns").put(record({ id: "legacy" }));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    const storage = new IdbCampaignStorage(factory);
    const loaded = await storage.load("legacy");
    expect(revisionOf(loaded)).toBe(0);
    const outcome = await storage.putIfRevision({ ...loaded!, name: "Migrated" }, tokenOf(loaded));
    expect(outcome.status).toBe("ok");
    expect(revisionOf(await storage.load("legacy"))).toBe(1);
  });
});

describe("advancedWrite and the line's recent writes", () => {
  const row = (extra: Record<string, unknown> = {}): CampaignRecord =>
    ({ id: "r", revision: 3, writeId: "w3", ...extra }) as unknown as CampaignRecord;

  test("a create starts the line fresh at 1 with that write only, whatever line a spread source carried", () => {
    const created = advancedWrite(row({ line: { rev: 40, writeId: "old" } }), null);
    expect(created.line).toEqual({
      rev: 1,
      writeId: expect.any(String),
      recent: [{ rev: 1, id: created.writeId.slice(0, 8) }],
    });
  });

  test("a write counts on from the row it replaces, never from the written record's own line", () => {
    expect(advancedWrite(row(), row({ line: { rev: 7, writeId: "x" } })).line.rev).toBe(8);
    expect(advancedWrite(row(), row()).line.rev).toBe(4);
    expect(advancedWrite(row({ line: { rev: 50, writeId: "x" } }), row()).line.rev).toBe(4);
  });

  test("a row with no line starts its line with the first write and the legacy write it replaced; later writes add to the head, bounded", () => {
    const first = advancedWrite(row(), row());
    expect(first.line.recent).toEqual([
      { rev: 4, id: first.writeId.slice(0, 8) },
      { rev: 3, id: "w3" },
    ]);
    // A row that never had a write id, or a promotion mark from before lines, has no legacy stamp to name.
    expect(advancedWrite(row(), row({ writeId: undefined })).line.recent).toHaveLength(1);
    expect(advancedWrite(row(), row({ online: { role: "run" } })).line.recent).toHaveLength(1);
    let latest = first as CampaignRecord;
    for (let i = 0; i < 40; i++) latest = advancedWrite({ ...latest }, latest) as CampaignRecord;
    expect(latest.line!.rev).toBe(44);
    expect(latest.line!.recent).toHaveLength(MAX_STAMP_RECENT);
    expect(latest.line!.recent![0]).toEqual({ rev: 44, id: latest.writeId!.slice(0, 8) });
    expect(latest.line!.recent!.at(-1)!.rev).toBe(44 - MAX_STAMP_RECENT + 1);
  });
});
