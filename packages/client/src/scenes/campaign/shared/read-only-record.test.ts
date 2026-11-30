import { describe, expect, test } from "vitest";
import { campaignDefinitionOf } from "@mc/cards";
import { CampaignService } from "../../../campaign/campaign-service.js";
import { writeLegacyDeckFreezeOptInForTest, legacyDeckFreezeOptIn } from "../../../campaign/deck-freeze-choice.js";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../../../content/pool.js";
import { MemoryCampaignStorage } from "../../../engine/campaign-storage.js";
import { preconDecks } from "../../../view/deck-list-model.js";
import { freezeOptedInOf, frozenCardsOf, viewWithoutAttempt } from "./read-only-record.js";

const POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

/** A storage that counts every write, so a test can say a read-only derivation wrote nothing. */
class CountingStorage extends MemoryCampaignStorage {
  puts = 0;
  override async put(record: Parameters<MemoryCampaignStorage["put"]>[0]) {
    this.puts++;
    return super.put(record);
  }
  override async putIfRevision(
    record: Parameters<MemoryCampaignStorage["putIfRevision"]>[0],
    expected: Parameters<MemoryCampaignStorage["putIfRevision"]>[1],
  ) {
    this.puts++;
    return super.putIfRevision(record, expected);
  }
}

const deckNamed = (id: string) => {
  const deck = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes(id));
  if (!deck) throw new Error(`no precon matching ${id}`);
  return deck;
};

const roster = [deckNamed("hawkeye"), deckNamed("spider-woman")].map((deck) => ({
  identityCardId: deck.identityCardId,
  deck,
}));

function setup() {
  const storage = new CountingStorage();
  let clock = 1_000;
  let ids = 0;
  const service = new CampaignService({
    storage,
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    now: () => (clock += 1),
    newId: () => `run-${++ids}`,
  });
  return { storage, service };
}

describe("the read-only view Deck edit and Frozen deck share", () => {
  test("looks past a composed attempt in memory and writes nothing, leaving the record, attempt and RNG as they were", async () => {
    const { storage, service } = setup();
    const started = await service.start({ campaignId: "trors", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    const composed = await service.compose(started);
    if (composed.kind !== "done") throw new Error("issue #1 asks nothing");
    const record = composed.record;
    const before = JSON.stringify(record);
    const puts = storage.puts;

    const view = viewWithoutAttempt(record);
    expect(view.position).toEqual(record.attempt!.logBefore.position);
    frozenCardsOf(service, view, 1);
    frozenCardsOf(service, view, 99);
    expect(storage.puts).toBe(puts);
    expect(JSON.stringify(record)).toBe(before);
    expect(record.attempt).toBeDefined();
  });

  test("a record with no attempt is its own view", async () => {
    const { service } = setup();
    const started = await service.start({ campaignId: "trors", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    expect(viewWithoutAttempt(started)).toBe(started);
  });

  test("reads the legacy opt-in for an optional box without folding it into the run or clearing the key", async () => {
    const { storage, service } = setup();
    const started = await service.start({ campaignId: "sm", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    expect(campaignDefinitionOf("sm")).toBeDefined();
    writeLegacyDeckFreezeOptInForTest(started.id, 1);
    const puts = storage.puts;
    expect(freezeOptedInOf(service, started, 1)).toBe(true);
    expect(freezeOptedInOf(service, started, 2)).toBe(false);
    expect(storage.puts).toBe(puts);
    expect(service.isDeckFreezeOptedIn(started, 1)).toBe(false);
    expect(legacyDeckFreezeOptIn(started.id, 1)).toBe(true);
  });

  test("is exactly what discardAttempt would write: the same log, so the two cannot drift apart", async () => {
    const { service } = setup();
    const started = await service.start({ campaignId: "trors", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    const composed = await service.compose(started);
    if (composed.kind !== "done") throw new Error("issue #1 asks nothing");
    const view = viewWithoutAttempt(composed.record);
    const discarded = await service.discardAttempt(composed.record);
    for (const field of ["seats", "shared", "hidden", "removedFromCampaign", "position", "rng"] as const) {
      expect(view[field], field).toEqual(discarded[field]);
    }
    expect(view.attempt).toBeUndefined();
  });

  test("a keepLegacy migration records the opt-in but leaves the legacy key until it is cleared, so an undone step loses nothing", async () => {
    const { service } = setup();
    const started = await service.start({ campaignId: "sm", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    writeLegacyDeckFreezeOptInForTest(started.id, 1);
    const migrated = await service.migrateLegacyDeckFreezeOptIn(started, { keepLegacy: true });
    expect(service.isDeckFreezeOptedIn(migrated, 1)).toBe(true);
    expect(legacyDeckFreezeOptIn(started.id, 1), "the key survives until the hand-over is committed").toBe(true);
    service.clearMigratedLegacyDeckFreezeOptIns(migrated);
    expect(legacyDeckFreezeOptIn(started.id, 1)).toBe(false);
  });

  test("beginDeckEdit discards the attempt and folds the legacy opt-in of another seat in ONE write, and keeps the key until cleared", async () => {
    const { storage, service } = setup();
    const started = await service.start({ campaignId: "sm", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    const composed = await service.compose(started);
    if (composed.kind !== "done") throw new Error("issue #1 asks nothing");
    writeLegacyDeckFreezeOptInForTest(started.id, 2);
    const puts = storage.puts;
    const { record: edited, wrote } = await service.beginDeckEdit(composed.record);
    expect(wrote).toBe(true);
    expect(storage.puts - puts, "one write for both changes").toBe(1);
    expect(edited.attempt).toBeUndefined();
    expect(service.isDeckFreezeOptedIn(edited, 2)).toBe(true);
    expect(legacyDeckFreezeOptIn(started.id, 2), "the legacy key waits for the committed hand-over").toBe(true);
    // A refused hand-over puts the stored record back: the attempt returns and the legacy key is still there, so nothing is lost.
    await storage.put(composed.record);
    expect((await service.load(started.id))?.attempt).toBeDefined();
    expect(legacyDeckFreezeOptIn(started.id, 2)).toBe(true);
  });

  test("beginDeckEdit that fails to write changes nothing", async () => {
    const { storage, service } = setup();
    const started = await service.start({ campaignId: "sm", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
    const composed = await service.compose(started);
    if (composed.kind !== "done") throw new Error("issue #1 asks nothing");
    writeLegacyDeckFreezeOptInForTest(started.id, 1);
    const before = JSON.stringify(await service.load(started.id));
    storage.putIfRevision = () => Promise.reject(new Error("quota"));
    await expect(service.beginDeckEdit(composed.record)).rejects.toThrow("quota");
    expect(legacyDeckFreezeOptIn(started.id, 1)).toBe(true);
    storage.putIfRevision = MemoryCampaignStorage.prototype.putIfRevision.bind(storage);
    expect(JSON.stringify(await service.load(started.id))).toBe(before);
  });

  test("Briefing, then Deck edit, then the Frozen summary, then Back: a frozen Expert deck with a composed attempt is decided and shown without one write", async () => {
    const { storage, service } = setup();
    const started = await service.start({
      campaignId: "gmw",
      seats: roster,
      poolVersion: POOL_VERSION,
      seed: 11,
      expertCampaign: true,
    });
    // The Briefing composes the issue (an attempt) and now only navigates to Deck edit with the run id: it no longer discards.
    const composed = await service.compose(started);
    if (composed.kind !== "done") throw new Error("issue #1 asks nothing");
    // The freeze applies once the opening scenario has been attempted: its snapshot is the history entry the freeze reads.
    const attempted = {
      ...composed.record,
      history: [
        { nodeId: composed.record.attempt!.nodeId, logBefore: composed.record.attempt!.logBefore },
        ...composed.record.history,
      ],
    } as unknown as typeof composed.record;
    await storage.put(attempted);
    const puts = storage.puts;
    const before = JSON.stringify(await service.load(started.id));

    // Deck edit's decision (read-only): the frozen branch. The Frozen summary reads the same view. Back then leaves.
    const view = viewWithoutAttempt(attempted);
    expect(frozenCardsOf(service, view, 1), "the deck is frozen").not.toBeNull();
    expect(frozenCardsOf(service, view, 99), "a missing seat is no frozen deck").toBeNull();

    expect(storage.puts, "deciding and showing the summary wrote nothing").toBe(puts);
    expect(
      JSON.stringify(await service.load(started.id)),
      "the stored run, attempt and RNG are untouched after Back",
    ).toBe(before);
    expect((await service.load(started.id))?.attempt).toBeDefined();
  });
});
