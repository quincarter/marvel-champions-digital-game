import { describe, expect, test } from "vitest";
import { CampaignService } from "../../../campaign/campaign-service.js";
import {
  clearLegacyDeckFreezeOptIn,
  legacyDeckFreezeOptIn,
  writeLegacyDeckFreezeOptIn,
} from "../../../campaign/deck-freeze-choice.js";
import { POOL_CARDS, POOL_DEPS, POOL_VERSION } from "../../../content/pool.js";
import { MemoryCampaignStorage } from "../../../engine/campaign-storage.js";
import { preconDecks } from "../../../view/deck-list-model.js";
import { runDeckEditTransaction, type DeckEditScope } from "./transaction.js";

const POOL = Object.fromEntries(POOL_CARDS.map((card) => [card.id as string, card]));

const deckNamed = (id: string) => {
  const deck = preconDecks(POOL_VERSION).find((candidate) => (candidate.id as string).includes(id));
  if (!deck) throw new Error(`no precon matching ${id}`);
  return deck;
};
const roster = [deckNamed("hawkeye"), deckNamed("spider-woman")].map((deck) => ({
  identityCardId: deck.identityCardId,
  deck,
}));

/** A host stand-in with a visit that can be ended and reopened: a scope of a replaced visit answers false and never runs the hand-over. */
function visits() {
  let current = new AbortController();
  const scope = (): DeckEditScope => {
    const mine = current;
    return {
      signal: mine.signal,
      navigate: async (go) => {
        if (mine !== current || mine.signal.aborted) return false;
        return (await go()) !== false;
      },
    };
  };
  return {
    scope,
    reopen: () => {
      current.abort();
      current = new AbortController();
    },
  };
}

async function setup() {
  // Run ids repeat across tests (run-1): a legacy key a test left behind must not turn the next one's no-op into a migration.
  for (const seat of [1, 2]) clearLegacyDeckFreezeOptIn("run-1", seat);
  const storage = new MemoryCampaignStorage();
  let clock = 1_000;
  let ids = 0;
  const service = new CampaignService({
    storage,
    campaignDeps: { pool: POOL },
    engineDeps: POOL_DEPS,
    now: () => (clock += 1),
    newId: () => `run-${++ids}`,
  });
  const started = await service.start({ campaignId: "sm", seats: roster, poolVersion: POOL_VERSION, seed: 11 });
  const composed = await service.compose(started);
  if (composed.kind !== "done") throw new Error("issue #1 asks nothing");
  return { storage, service, record: composed.record };
}

describe("Deck edit's transaction", () => {
  test("commits: the attempt is gone, the opt-in is in the run, and the legacy key is cleared only after the hand-over", async () => {
    const { service, record } = await setup();
    writeLegacyDeckFreezeOptIn(record.id, 2);
    const v = visits();
    let opened = 0;
    const { result, current } = await runDeckEditTransaction({
      service,
      scope: v.scope(),
      before: record,
      targetOf: () => "builder",
      open: () => {
        opened++;
        expect(legacyDeckFreezeOptIn(record.id, 2), "still there while the hand-over runs").toBe(true);
      },
    });
    expect(result.status).toBe("committed");
    expect(opened).toBe(1);
    expect(current.attempt).toBeUndefined();
    expect(service.isDeckFreezeOptedIn(current, 2)).toBe(true);
    expect(legacyDeckFreezeOptIn(record.id, 2)).toBe(false);
  });

  test("a refused hand-over restores the run and keeps the legacy preference of another seat", async () => {
    const { service, record } = await setup();
    writeLegacyDeckFreezeOptIn(record.id, 2);
    const { result } = await runDeckEditTransaction({
      service,
      scope: visits().scope(),
      before: record,
      targetOf: () => "builder",
      open: () => false,
    });
    expect(result.status).toBe("refused");
    const stored = await service.load(record.id);
    expect(stored?.attempt, "the composed attempt is back").toBeDefined();
    expect(service.isDeckFreezeOptedIn(stored!, 2)).toBe(false);
    expect(legacyDeckFreezeOptIn(record.id, 2), "the preference was not lost").toBe(true);
  });

  test("a deferred write, then Back and a reopened visit: nothing hands over to the old deck, and the write is compensated", async () => {
    const { storage, service, record } = await setup();
    writeLegacyDeckFreezeOptIn(record.id, 1);
    const v = visits();
    const scope = v.scope();
    // The write is held until the player has gone Back and the screen has been opened again.
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    const put = storage.putIfRevision.bind(storage);
    storage.putIfRevision = async (next, expected) => {
      await held;
      return put(next, expected);
    };
    let opened = 0;
    const running = runDeckEditTransaction({
      service,
      scope,
      before: record,
      targetOf: () => "builder",
      open: () => {
        opened++;
      },
    });
    v.reopen();
    release();
    const { result } = await running;
    storage.putIfRevision = put;
    expect(opened, "the reopened visit is never navigated to the old deck").toBe(0);
    expect(result.status === "refused" || result.status === "cancelled").toBe(true);
    const stored = await service.load(record.id);
    expect(stored?.attempt, "the run is back as it was").toBeDefined();
    expect(legacyDeckFreezeOptIn(record.id, 1), "the preference survives").toBe(true);
  });

  test("a write that fails changes nothing and reports the failed step", async () => {
    const { storage, service, record } = await setup();
    writeLegacyDeckFreezeOptIn(record.id, 1);
    const put = storage.putIfRevision.bind(storage);
    storage.putIfRevision = () => Promise.reject(new Error("quota"));
    const { result } = await runDeckEditTransaction({
      service,
      scope: visits().scope(),
      before: record,
      targetOf: () => "builder",
      open: () => true,
    });
    storage.putIfRevision = put;
    expect(result.status).toBe("failed");
    expect(legacyDeckFreezeOptIn(record.id, 1)).toBe(true);
    expect((await service.load(record.id))?.attempt).toBeDefined();
  });

  test("a refused hand-over does not revert a newer update written after the deck edit: it is kept and the failed restore is reported", async () => {
    const { storage, service, record } = await setup();
    writeLegacyDeckFreezeOptIn(record.id, 1);
    let newer: typeof record | undefined;
    const { result } = await runDeckEditTransaction({
      service,
      scope: visits().scope(),
      before: record,
      targetOf: () => "builder",
      open: async () => {
        // Another operation of a later visit writes the same run while this hand-over is still pending, then the hand-over is refused.
        const stored = (await service.load(record.id))!;
        newer = { ...stored, name: "Updated by a later visit", updatedAt: stored.updatedAt + 5 };
        await storage.put(newer);
        return false;
      },
    });
    expect(result.status).toBe("refused");
    if (result.status === "refused") expect(result.compensationErrors.map((e) => e.step)).toEqual(["begin-deck-edit"]);
    expect((await service.load(record.id))?.name, "the newer update is not silently reverted").toBe(
      "Updated by a later visit",
    );
    expect(legacyDeckFreezeOptIn(record.id, 1), "the migrated preference is left in the run, not deleted").toBe(true);
  });

  test("a run that changed since it was read: the conditional write does not happen, nothing is compensated and the newer run stands", async () => {
    const { storage, service, record } = await setup();
    // Another visit updates the run after this one read it.
    const stored = (await service.load(record.id))!;
    await storage.put({ ...stored, name: "Updated by another visit" });
    let opened = 0;
    const { result } = await runDeckEditTransaction({
      service,
      scope: visits().scope(),
      before: record,
      targetOf: () => "builder",
      open: () => {
        opened++;
      },
    });
    expect(result.status).toBe("failed");
    if (result.status === "failed") {
      expect(result.failedStep).toBe("begin-deck-edit");
      expect(result.compensationErrors, "nothing was written, so nothing is compensated").toEqual([]);
    }
    expect(opened).toBe(0);
    const after = await service.load(record.id);
    expect(after?.name).toBe("Updated by another visit");
    expect(after?.attempt, "the attempt was not discarded").toBeDefined();
  });

  test("a refused hand-over of a no-op edit (no attempt, nothing to migrate) runs no compensating write and reports no rollback error", async () => {
    const { storage, service, record } = await setup();
    // A run with no composed attempt and no legacy opt-in: opening the editor changes nothing.
    const idle = await service.discardAttempt(record);
    let writes = 0;
    const putIf = storage.putIfRevision.bind(storage);
    const put = storage.put.bind(storage);
    storage.putIfRevision = (...args) => {
      writes++;
      return putIf(...args);
    };
    storage.put = (...args) => {
      writes++;
      return put(...args);
    };
    const revision = (await service.load(idle.id))!.revision;
    const { result } = await runDeckEditTransaction({
      service,
      scope: visits().scope(),
      before: idle,
      targetOf: () => "builder",
      open: () => false,
    });
    storage.putIfRevision = putIf;
    storage.put = put;
    expect(result.status).toBe("refused");
    if (result.status === "refused") expect(result.compensationErrors, "no false rollback error").toEqual([]);
    expect(writes, "no write at all, forward or compensating").toBe(0);
    expect((await service.load(idle.id))!.revision, "the revision did not move (so no sync is triggered)").toBe(
      revision,
    );
  });

  test("a no-op edit whose input is stale (the run moved on since it was read) is a conflict: nothing is written and no editor is built", async () => {
    const { storage, service, record } = await setup();
    const idle = await service.discardAttempt(record);
    const stored = (await service.load(idle.id))!;
    await storage.put({ ...stored, name: "Moved on" });
    let built = 0;
    const { result } = await runDeckEditTransaction({
      service,
      scope: visits().scope(),
      before: idle,
      targetOf: () => {
        built++;
        return "builder";
      },
      open: () => true,
    });
    expect(result.status).toBe("failed");
    expect(built, "the target is not built from a stale record").toBe(0);
    expect((await service.load(idle.id))?.name).toBe("Moved on");
  });
});
