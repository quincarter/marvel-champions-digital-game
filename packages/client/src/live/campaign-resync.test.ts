import { describe, expect, test, vi } from "vitest";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { createCopyResync, RESYNC_SETTLE_MS, type ResyncRoom } from "./campaign-resync.js";

const record = (revision: number, id = "run-1"): CampaignRecord => ({ id, revision }) as unknown as CampaignRecord;
const hosted: ResyncRoom = { role: "host", connection: "connected", roomId: "r1", boundRunId: "run-1", copy: null };

function setup(initial: ResyncRoom, saved: CampaignRecord | null, loadOverride?: () => Promise<CampaignRecord | null>) {
  let room = initial;
  let newest: CampaignRecord | null = null;
  const timers: (() => void)[] = [];
  const publish = vi.fn();
  const adopt = vi.fn();
  const load = vi.fn(loadOverride ?? (async () => saved));
  const resync = createCopyResync({
    room: () => room,
    load,
    newest: () => newest,
    publish,
    adopt,
    after: (ms, run) => {
      expect(ms).toBe(RESYNC_SETTLE_MS);
      timers.push(run);
      const index = timers.length - 1;
      return () => {
        timers[index] = () => undefined;
      };
    },
  });
  const set = (next: Partial<ResyncRoom>) => {
    room = { ...room, ...next };
    resync.observe();
  };
  const settle = async () => {
    timers.pop()?.();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  };
  resync.observe();
  const write = (record: CampaignRecord) => (newest = record);
  return { set, settle, publish, adopt, load, write };
}

describe("createCopyResync", () => {
  test("a reload before the publish: the room has no copy of the run, so the saved one is published", async () => {
    const t = setup(hosted, record(7));
    await t.settle();
    expect(t.publish).toHaveBeenCalledWith(expect.objectContaining({ revision: 7 }));
    expect(t.adopt).not.toHaveBeenCalled();
  });

  test("the room's copy is older: published; equal or newer: not sent again, only adopted for the lobby summary", async () => {
    const older = setup({ ...hosted, copy: { runId: "run-1", rev: 6 } }, record(7));
    await older.settle();
    expect(older.publish).toHaveBeenCalledTimes(1);
    const equal = setup({ ...hosted, copy: { runId: "run-1", rev: 7 } }, record(7));
    await equal.settle();
    expect(equal.publish).not.toHaveBeenCalled();
    expect(equal.adopt).toHaveBeenCalledTimes(1);
    const other = setup({ ...hosted, copy: { runId: "run-0", rev: 99 } }, record(1));
    await other.settle();
    expect(other.publish).toHaveBeenCalledTimes(1);
  });

  test("compares the stamp's rev, not the local revision: a promoted run at local 6 is rev 14", async () => {
    const parent = { branch: "a", rev: 12, writeId: "w", ancestry: [] };
    const promoted = {
      id: "run-1",
      revision: 6,
      writeId: "y",
      online: { role: "run", branch: "b", parent, startLocal: 4 },
    } as unknown as CampaignRecord;
    const equal = setup({ ...hosted, copy: { runId: "run-1", rev: 14 } }, promoted);
    await equal.settle();
    expect(equal.publish).not.toHaveBeenCalled();
    const older = setup({ ...hosted, copy: { runId: "run-1", rev: 13 } }, promoted);
    await older.settle();
    expect(older.publish).toHaveBeenCalledTimes(1);
  });

  test("waits for the room's copy to arrive before comparing", async () => {
    const t = setup(hosted, record(7));
    t.set({ copy: { runId: "run-1", rev: 7 } });
    await t.settle();
    expect(t.publish).not.toHaveBeenCalled();
  });

  test("checks again after a reconnect, not on every state, and never as a guest or unbound", async () => {
    const t = setup(hosted, record(7));
    await t.settle();
    t.set({ copy: null });
    expect(t.load).toHaveBeenCalledTimes(1);
    t.set({ connection: "reconnecting" });
    t.set({ connection: "connected" });
    await t.settle();
    expect(t.load).toHaveBeenCalledTimes(2);
    t.set({ role: "guest" });
    t.set({ role: "host", boundRunId: null });
    await t.settle();
    expect(t.load).toHaveBeenCalledTimes(2);
    t.set({ boundRunId: "run-1" });
    await t.settle();
    expect(t.load).toHaveBeenCalledTimes(3);
  });

  test("a drop while the run loads sends nothing", async () => {
    const t = setup(hosted, record(7));
    const pending = t.settle();
    t.set({ connection: "reconnecting" });
    await pending;
    expect(t.publish).not.toHaveBeenCalled();
  });

  test("a newer write that arrives while the load is pending makes the loaded run stale", async () => {
    let release: (r: CampaignRecord) => void = () => undefined;
    const t = setup(hosted, null, () => new Promise((resolve) => (release = resolve)));
    const pending = t.settle();
    t.write(record(8));
    release(record(7));
    await pending;
    await Promise.resolve();
    expect(t.publish).not.toHaveBeenCalled();
    expect(t.adopt).not.toHaveBeenCalled();
  });

  test("a load that rejects sends nothing", async () => {
    const t = setup(hosted, null, () => Promise.reject(new Error("storage")));
    await t.settle();
    expect(t.publish).not.toHaveBeenCalled();
    expect(t.adopt).not.toHaveBeenCalled();
  });

  test("no saved run, or a load that fails, sends nothing", async () => {
    const none = setup(hosted, null);
    await none.settle();
    expect(none.publish).not.toHaveBeenCalled();
    expect(none.adopt).not.toHaveBeenCalled();
  });
});
