import { describe, expect, test } from "vitest";
import type { OnlineCopyMark } from "../campaign/campaign-stamp.js";
import {
  MemoryCampaignStorage,
  stampOfRecord,
  type CampaignRecord,
  type StoreCopyOutcome,
} from "../engine/campaign-storage.js";
import {
  KEEPER_QUIET_MS,
  MAX_HOST_NAME,
  clipHostName,
  createCopyKeeper,
  type KeepReport,
} from "./campaign-copy-keeper.js";

/** A run as a host that wrote its line `revision` times stores it (`extra` may replace the line, or set none). */
const run = (revision: number, extra: Record<string, unknown> = {}, id = "r"): CampaignRecord =>
  ({
    id,
    revision,
    writeId: `w${revision}`,
    line: {
      rev: revision,
      writeId: `w${revision}`,
      recent: Array.from({ length: revision }, (_, i) => ({ rev: revision - i, id: `w${revision - i}` })),
    },
    ...extra,
  }) as unknown as CampaignRecord;

function rig(
  answer: (record: CampaignRecord) => StoreCopyOutcome | Promise<StoreCopyOutcome> = (r) => ({
    status: "stored",
    record: r,
  }),
  maxBytes?: number,
) {
  let now = 0;
  let timer: { at: number; run: () => void } | null = null;
  const stored: { record: CampaignRecord; mark: OnlineCopyMark }[] = [];
  const reports: KeepReport[] = [];
  const keeper = createCopyKeeper({
    store: async (record, mark) => {
      stored.push({ record, mark });
      return answer(record);
    },
    now: () => now,
    after: (ms, fn) => {
      const mine = { at: now + ms, run: fn };
      timer = mine;
      return () => {
        if (timer === mine) timer = null;
      };
    },
    onReport: (r) => reports.push(r),
    ...(maxBytes ? { maxBytes } : {}),
  });
  const advance = async (ms: number): Promise<void> => {
    const target = now + ms;
    while (timer && timer.at <= target) {
      const due = timer;
      timer = null;
      now = due.at;
      due.run();
    }
    now = target;
    await settle();
  };
  return { keeper, stored, reports, advance, timerSet: () => timer !== null };
}

// The keeper's promise chain settles in microtasks; this waits for it.
const settle = async (): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe("createCopyKeeper", () => {
  test("stores once after 3 seconds of quiet, the newest of a burst", async () => {
    const t = rig();
    t.keeper.setSeat(2);
    t.keeper.offer({ record: run(1), hostName: "Host" });
    await t.advance(1000);
    t.keeper.offer({ record: run(2) });
    await t.advance(KEEPER_QUIET_MS - 1);
    await settle();
    expect(t.stored).toHaveLength(0);
    await t.advance(1);
    await settle();
    expect(t.stored).toHaveLength(1);
    expect(t.stored[0]!.record.revision).toBe(2);
    expect(t.stored[0]!.mark).toMatchObject({
      role: "copy",
      runId: "r",
      seatNumber: 2,
      stamp: { branch: "r", rev: 2 },
    });
    expect(t.reports).toEqual([{ runId: "r", stamp: expect.objectContaining({ rev: 2 }), outcome: "stored" }]);
  });

  test("a watcher or no seat stores nothing", async () => {
    const t = rig();
    t.keeper.offer({ record: run(1) });
    expect(t.timerSet()).toBe(false);
    t.keeper.setSeat(null);
    t.keeper.offer({ record: run(1) });
    await t.advance(10_000);
    await settle();
    expect(t.stored).toHaveLength(0);
  });

  test("losing the seat drops what is waiting", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(1) });
    t.keeper.setSeat(null);
    await t.advance(10_000);
    await settle();
    expect(t.stored).toHaveLength(0);
    expect(t.keeper.pending).toBe(false);
  });

  test("a store still in flight when the seat is given up does not mark its copy as tried", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const t = rig(async (r) => {
      await gate;
      return { status: "stored", record: r };
    });
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(2) });
    await t.advance(KEEPER_QUIET_MS);
    expect(t.stored).toHaveLength(1);
    // The seat goes while the store is still writing, then comes back and the table's copy arrives again.
    t.keeper.setSeat(null);
    t.keeper.setSeat(1);
    release();
    await settle();
    t.keeper.offer({ record: run(2) });
    await t.advance(KEEPER_QUIET_MS);
    expect(t.stored).toHaveLength(2);
  });

  test("leaving stores the waiting copy at once", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(4) });
    await t.keeper.leave();
    expect(t.stored.map((s) => s.record.revision)).toEqual([4]);
    await t.advance(10_000);
    await settle();
    expect(t.stored).toHaveLength(1);
  });

  test("leaving with nothing waiting stores nothing", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    await t.keeper.leave();
    expect(t.stored).toHaveLength(0);
  });

  test("an older copy arriving late does not displace a newer waiting one", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(5) });
    t.keeper.offer({ record: run(3) });
    await t.keeper.flush();
    expect(t.stored.map((s) => s.record.revision)).toEqual([5]);
  });

  test("the same copy is not stored twice", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(5) });
    await t.keeper.flush();
    t.keeper.offer({ record: run(5) });
    expect(t.keeper.pending).toBe(false);
    t.keeper.offer({ record: run(6) });
    await t.keeper.flush();
    expect(t.stored).toHaveLength(2);
  });

  test("a copy that is not newer than the stored one is reported and not retried until a newer one", async () => {
    const t = rig(() => ({ status: "kept", reason: "diverged" }));
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(5) });
    await t.keeper.flush();
    expect(t.reports.map((r) => r.outcome)).toEqual(["diverged"]);
    t.keeper.offer({ record: run(5) });
    expect(t.keeper.pending).toBe(false);
    t.keeper.offer({ record: run(6) });
    expect(t.keeper.pending).toBe(true);
  });

  test.each([
    [{ status: "kept", reason: "own-run" } as const, "own-run"],
    [{ status: "kept", reason: "newer" } as const, "newer"],
    [{ status: "cap" } as const, "cap"],
  ])("reports %j as %s", async (answer, outcome) => {
    const t = rig(() => answer);
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(1) });
    await t.keeper.flush();
    expect(t.reports[0]!.outcome).toBe(outcome);
  });

  test("a storage that throws is reported failed and the keeper carries on", async () => {
    let fail = true;
    const t = rig((r) => {
      if (fail) throw new Error("full");
      return { status: "stored", record: r };
    });
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(1) });
    await t.keeper.flush();
    expect(t.reports[0]!.outcome).toBe("failed");
    fail = false;
    t.keeper.offer({ record: run(2) });
    await t.keeper.flush();
    expect(t.reports[1]!.outcome).toBe("stored");
  });

  test("a record over the size limit is refused before the storage is asked", async () => {
    const t = rig(undefined, 200);
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(1, { log: "x".repeat(500) }) });
    await t.keeper.flush();
    expect(t.stored).toHaveLength(0);
    expect(t.reports[0]!.outcome).toBe("too-big");
  });

  test("hostName is clipped to 80 characters", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(1), hostName: "n".repeat(200) });
    await t.keeper.flush();
    expect(t.stored[0]!.mark.hostName).toHaveLength(MAX_HOST_NAME);
    expect(clipHostName("a😀b", 2)).toBe("a😀");
    expect(clipHostName("short")).toBe("short");
  });

  test("a resumed host's record is stamped from its own line", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    const parent = { branch: "r", rev: 4, writeId: "w4", ancestry: [] };
    const online = { role: "run", branch: "b2", parent, startLocal: 10, seatNumber: 1 };
    t.keeper.offer({ record: run(12, { online, line: undefined }) });
    await t.keeper.flush();
    expect(t.stored[0]!.mark.stamp).toMatchObject({
      branch: "b2",
      rev: 6,
      ancestry: [{ branch: "r", atRev: 4, id: "w4" }],
    });
  });

  test("a plain run's stamp reads its portable line, not the local revision", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    const record = run(3, { line: { rev: 50, writeId: "lw50" } });
    t.keeper.offer({ record });
    await t.keeper.flush();
    expect(t.stored[0]!.mark.stamp).toEqual(stampOfRecord(record));
    expect(t.stored[0]!.mark.stamp).toMatchObject({ branch: "r", rev: 50, writeId: "lw50" });
  });

  test("a promoted run with a line (and one with no startLocal) is stamped as the host stamps it", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    const parent = { branch: "r", rev: 4, writeId: "w4", ancestry: [] };
    const online = { role: "run", branch: "b2", parent, seatNumber: 1 };
    // No write since the promotion: still the parent's stamp.
    const resumed = run(9, { online, line: { rev: 4, writeId: "w4" } });
    t.keeper.offer({ record: resumed });
    await t.keeper.flush();
    expect(t.stored[0]!.mark.stamp).toEqual(stampOfRecord(resumed));
    expect(t.stored[0]!.mark.stamp).toMatchObject({ branch: "r", rev: 4 });
    // A write on the new line, whose `line.rev` differs from the local `revision`.
    const written = run(2, { online, line: { rev: 7, writeId: "lw7" } });
    t.keeper.offer({ record: written });
    await t.keeper.flush();
    expect(t.stored[1]!.mark.stamp).toEqual(stampOfRecord(written));
    expect(t.stored[1]!.mark.stamp).toMatchObject({
      branch: "b2",
      rev: 7,
      ancestry: [{ branch: "r", atRev: 4, id: "w4" }],
    });
  });

  test("cancel drops the waiting copy", async () => {
    const t = rig();
    t.keeper.setSeat(1);
    t.keeper.offer({ record: run(1) });
    t.keeper.cancel();
    await t.advance(10_000);
    await settle();
    expect(t.stored).toHaveLength(0);
  });
});

describe("a stale legacy host never overwrites a guest's later copy", () => {
  test("the host's no-line record reads as diverged against the guest's stored copy and nothing is replaced", async () => {
    const storage = new MemoryCampaignStorage();
    const t = rig();
    const keeper = createCopyKeeper({
      store: (record, mark) => storage.storeCopy(record, mark),
      now: () => 0,
      after: () => () => undefined,
      onReport: (r) => t.reports.push(r),
    });
    // The guest holds the run as of a later finished issue (rev 9 on the run's own line).
    const later = run(9, { name: "issue 3 done" });
    await storage.storeCopy(later, {
      role: "copy",
      stamp: stampOfRecord(later),
      runId: "r",
      receivedAt: 1,
    });
    // The host's saved run is an older backup written before lines existed: revision 3, no `line`.
    keeper.setSeat(1);
    // Its token came from another device, so the write it names is not on the guest's line.
    keeper.offer({ record: run(3, { name: "old backup", line: undefined, writeId: "other-device" }) });
    await keeper.flush();
    expect(t.reports.map((r) => r.outcome)).toEqual(["diverged"]);
    expect((await storage.load("r"))?.name).toBe("issue 3 done");
    // Even a legacy record whose local revision is higher is diverged, never newer.
    keeper.offer({ record: run(40, { name: "inflated backup", line: undefined, writeId: "other-device-2" }) });
    await keeper.flush();
    expect(t.reports.map((r) => r.outcome)).toEqual(["diverged", "diverged"]);
    expect((await storage.load("r"))?.name).toBe("issue 3 done");
  });
});
