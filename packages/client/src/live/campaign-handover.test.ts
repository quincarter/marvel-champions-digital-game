/**
 * A campaign room changes hands (docs/host-migration.md 2.14, piece P12): the successor's run, promoted once the token is in,
 * and where the between-scenarios steps stood. Run against the real in-memory campaign storage.
 */
import { describe, expect, test } from "vitest";
import { TRORS_CAMPAIGN } from "@mc/content";
import { createCampaignLog } from "@mc/engine";
import { TRORS_CAMPAIGN_DEFINITION } from "@mc/cards";
import type { CampaignStamp, OnlineCopyMark } from "../campaign/campaign-stamp.js";
import {
  CAMPAIGN_STORAGE_SCHEMA,
  MemoryCampaignStorage,
  stampOfRecord,
  type CampaignRecord,
} from "../engine/campaign-storage.js";
import {
  betweenResumeOf,
  checkSuccessorRun,
  createHandoverTrigger,
  handoverPhaseOf,
  promoteSuccessorRun,
  refreshedHandover,
  type CampaignHandover,
  type HandoverDeps,
  type HandoverRefusal,
  type HandoverRoomView,
  type RoomBetweenRow,
  type RoomCopy,
} from "./campaign-handover.js";

const ID = "r1";
const baseRecord = (over: Partial<CampaignRecord> = {}): CampaignRecord => ({
  ...createCampaignLog(TRORS_CAMPAIGN_DEFINITION, {
    id: ID,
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

/** The host's run at `rev` on its own line, as the room relays it (every write down to the first is proven). */
const lineAt = (rev: number, branch = ID, tip = `w${rev}`): CampaignStamp => ({
  branch,
  rev,
  writeId: tip,
  recent: Array.from({ length: rev }, (_, i) => ({ rev: rev - i, id: i === 0 ? tip : `w${rev - i}` })),
  ancestry: [],
});
const hostRun = (rev: number, tip?: string): CampaignRecord => {
  const stamp = lineAt(rev, ID, tip);
  return baseRecord({
    revision: rev,
    writeId: stamp.writeId,
    line: { rev, writeId: stamp.writeId, recent: stamp.recent! },
  });
};
const roomCopyOf = (rev: number, tip?: string): RoomCopy => ({
  runId: ID,
  rev,
  record: JSON.stringify(hostRun(rev, tip)),
});
const copyMark = (stamp: CampaignStamp): OnlineCopyMark => ({
  role: "copy",
  stamp,
  runId: ID,
  hostName: "Old",
  receivedAt: 1,
});

function rig(over: Partial<HandoverDeps> = {}) {
  const storage = new MemoryCampaignStorage();
  const deps: HandoverDeps = {
    load: (id) => storage.load(id),
    store: (record, mark) => storage.storeCopy(record, mark),
    promote: (id, expected) => storage.promoteCopy(id, "successor", expected),
    hydrate: (record) => record,
    hostable: () => true,
    now: () => 77,
    ...over,
  };
  return { storage, deps };
}

describe("the successor's run during a scenario", () => {
  test("the room's relayed copy is newer than the stored one: it is stored, then promoted onto a new branch", async () => {
    const { storage, deps } = rig();
    await storage.storeCopy(hostRun(2), copyMark(lineAt(2)));
    const result = await promoteSuccessorRun(deps, {
      runId: ID,
      roomCopy: roomCopyOf(4),
      hostName: "Old host",
      seatNumber: 2,
    });
    expect(result).toMatchObject({ ok: true, source: "room", promoted: true });
    if (!result.ok) throw new Error("unreachable");
    // The promoted run is on a branch of its own whose parent is the room's line; its stamp is still the room's.
    expect(result.record.online).toMatchObject({ role: "run", branch: "successor", seatNumber: 2 });
    expect(result.stamp).toMatchObject({ branch: ID, rev: 4 });
    const held = await storage.load(ID);
    expect(held?.online?.role).toBe("run");
    expect(stampOfRecord(held!)).toEqual(result.stamp);
  });

  test("with no copy of its own it stores the room's and promotes it", async () => {
    const { storage, deps } = rig();
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(3) });
    expect(result).toMatchObject({ ok: true, source: "room", promoted: true });
    expect((await storage.load(ID))?.online?.role).toBe("run");
  });

  test("its own copy is the newest when the room's relay lagged: it is promoted as it is", async () => {
    const { storage, deps } = rig();
    await storage.storeCopy(hostRun(5), copyMark(lineAt(5)));
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) });
    expect(result).toMatchObject({ ok: true, source: "own", promoted: true });
    if (result.ok) expect(result.stamp).toMatchObject({ rev: 5 });
  });

  test("an equal copy is promoted without a second store", async () => {
    const stores: unknown[] = [];
    const { storage, deps } = rig({
      store: async (record, mark) => {
        stores.push(mark);
        return storage.storeCopy(record, mark);
      },
    });
    await storage.storeCopy(hostRun(4), copyMark(lineAt(4)));
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) });
    expect(result).toMatchObject({ ok: true, source: "own", promoted: true });
    expect(stores).toEqual([]);
  });

  test("only the room's copy and a copy this build cannot read: refused as mods, nothing stored", async () => {
    const { storage, deps } = rig({ hostable: () => false });
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) });
    expect(result).toEqual({ ok: false, reason: "mods" });
    expect(await storage.load(ID)).toBeNull();
  });

  test("a stored copy of another line than the room's is never replaced or promoted", async () => {
    const { storage, deps } = rig();
    // A fork: the same rev on the same branch with another write id.
    await storage.storeCopy(hostRun(4, "zz"), copyMark(lineAt(4, ID, "zz")));
    const before = await storage.load(ID);
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "diverged",
    });
    expect(await storage.load(ID)).toEqual(before);
  });

  test("a run the device holds itself that is behind the room's is not replaced by a copy", async () => {
    // The storage's own writes restamp a line, so the held run is read as the host's line at rev 2.
    const { storage, deps } = rig({ load: async () => hostRun(2) });
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(6) });
    expect(result).toEqual({ ok: false, reason: "own-run-behind" });
    expect(await storage.load(ID)).toBeNull();
  });

  test("a run the device holds itself that is the newest is hosted as it is, with no promotion", async () => {
    const { deps } = rig({ load: async () => hostRun(5) });
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) });
    expect(result).toMatchObject({ ok: true, source: "own", promoted: false });
  });

  test("a run the device owns that diverged from the room's line is refused, and preflight agrees", async () => {
    const own = hostRun(4, "zz");
    const { deps } = rig({ load: async () => own });
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "diverged",
    });
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "diverged",
    });
  });

  test("preflight: an owned run behind the room is refused, an equal or newer one is hostable, nothing is written", async () => {
    const { storage, deps } = rig({ load: async () => hostRun(2) });
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(6) })).toEqual({
      ok: false,
      reason: "own-run-behind",
    });
    expect(await storage.load(ID)).toBeNull();
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(2) })).toMatchObject({
      ok: true,
      source: "own",
    });
    // No room copy known yet: the claim waits for it, whatever the own run is.
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: null })).toEqual({ ok: false, reason: "no-copy" });
  });

  test("the chosen stamp is checked again at the commit: a run that moved on meanwhile is `changed`", async () => {
    let calls = 0;
    const { deps } = rig({ load: async () => hostRun(calls++ === 0 ? 5 : 6) });
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "changed",
    });
  });

  test("a copy that moves on between the plan and the promotion is not promoted: the row is untouched, `changed`", async () => {
    const { storage, deps } = rig();
    await storage.storeCopy(hostRun(4), copyMark(lineAt(4)));
    // A newer copy arrives after the plan judged rev 4.
    const racing: HandoverDeps = {
      ...deps,
      promote: async (id, expected) => {
        await storage.storeCopy(hostRun(6), copyMark(lineAt(6)));
        return deps.promote(id, expected);
      },
    };
    expect(await promoteSuccessorRun(racing, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "changed",
    });
    const after = await storage.load(ID);
    expect(after?.online?.role).toBe("copy");
    expect(stampOfRecord(after!)).toMatchObject({ rev: 6 });
  });

  test("a supplied room copy that does not read is refused even when the device holds a run", async () => {
    const { deps } = rig({ load: async () => hostRun(5) });
    for (const roomCopy of [
      { runId: ID, rev: 9, record: "{" },
      { ...roomCopyOf(2), runId: "other" },
    ]) {
      expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy })).toEqual({ ok: false, reason: "unreadable" });
      expect(await checkSuccessorRun(deps, { runId: ID, roomCopy })).toEqual({ ok: false, reason: "unreadable" });
    }
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: null })).toEqual({ ok: false, reason: "no-copy" });
    // The post-claim promotion still hosts an owned run with no copy known (an ordinary host or reload).
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: null })).toMatchObject({ ok: true });
  });

  test("preflight: a stored copy kept against the cloud's run, or a full store, is refused before the claim", async () => {
    const cloud = rig();
    await cloud.storage.storeCopy(hostRun(4), copyMark(lineAt(4)));
    cloud.storage.flagCloudRun(ID);
    expect(await checkSuccessorRun(cloud.deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "cloud-run",
    });
    // Flagged and the room is ahead: the replacement keeps the flag, so it is refused too.
    expect(await checkSuccessorRun(cloud.deps, { runId: ID, roomCopy: roomCopyOf(6) })).toEqual({
      ok: false,
      reason: "cloud-run",
    });
    const full = rig();
    const deps = { ...full.deps, copyCount: async () => 20 };
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({ ok: false, reason: "cap" });
    // A copy already stored for this run is no new row: the cap does not apply.
    await full.storage.storeCopy(hostRun(4), copyMark(lineAt(4)));
    expect(await checkSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) })).toMatchObject({ ok: true });
  });

  test("a won copy is not promoted, and a copy kept against the cloud's run is refused", async () => {
    const won = rig();
    await won.storage.storeCopy({ ...hostRun(4), status: "won" }, copyMark(lineAt(4)));
    expect(await promoteSuccessorRun(won.deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "not-active",
    });
    const cloud = rig();
    await cloud.storage.storeCopy(hostRun(4), copyMark(lineAt(4)));
    cloud.storage.flagCloudRun(ID);
    expect(await promoteSuccessorRun(cloud.deps, { runId: ID, roomCopy: roomCopyOf(4) })).toEqual({
      ok: false,
      reason: "cloud-run",
    });
  });

  test("no copy anywhere, or a copy that does not read, is no run", async () => {
    const { deps } = rig();
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: null })).toEqual({ ok: false, reason: "no-run" });
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: { runId: ID, rev: 1, record: "{" } })).toEqual({
      ok: false,
      reason: "unreadable",
    });
    // A copy of another run is not this run's.
    expect(await promoteSuccessorRun(deps, { runId: ID, roomCopy: { ...roomCopyOf(2), runId: "other" } })).toEqual({
      ok: false,
      reason: "unreadable",
    });
  });
});

describe("between scenarios", () => {
  test("the room's stored row says where the steps stood, and whether the successor's run is at it", () => {
    const row = { runId: ID, rev: 4, step: "aftermath" as const, seq: 12 };
    expect(betweenResumeOf(row, ID, 4)).toEqual({ step: "aftermath", rev: 4, seq: 12, matches: true });
    // The row is newer than the run (the guests saw a state this device's copy lacks).
    expect(betweenResumeOf(row, ID, 3)).toMatchObject({ matches: false });
    expect(betweenResumeOf({ ...row }, "other", 4)).toBeNull();
    expect(betweenResumeOf({ ...row, step: "done" }, ID, 4)).toBeNull();
    expect(betweenResumeOf(null, ID, 4)).toBeNull();
  });

  test("a game on the table is a scenario; a finished game with a between row is between scenarios; neither is the lobby", () => {
    const between = betweenResumeOf({ runId: ID, rev: 4, step: "edit" }, ID, 4);
    expect(handoverPhaseOf({ started: true, gameOver: false }, null)).toBe("scenario");
    expect(handoverPhaseOf({ started: true, gameOver: true }, between)).toBe("between");
    expect(handoverPhaseOf({ started: false, gameOver: false }, between)).toBe("between");
    expect(handoverPhaseOf({ started: false, gameOver: false }, null)).toBe("lobby");
  });

  test("the successor resumes from the promoted run: its first write continues the room's rev counter", async () => {
    const { storage, deps } = rig();
    const result = await promoteSuccessorRun(deps, { runId: ID, roomCopy: roomCopyOf(4) });
    if (!result.ok) throw new Error("unreachable");
    const written = await storage.put({ ...result.record, updatedAt: 5 });
    expect(stampOfRecord(written)).toMatchObject({ branch: "successor", rev: 5 });
  });
});

describe("handover trigger (state-based)", () => {
  type View = HandoverRoomView & { readonly marker?: string };
  const hostIn = (roomId: string, over: Partial<View> = {}): View => ({
    role: "host",
    connection: "connected",
    roomId,
    runId: "r1",
    ...over,
  });
  function make(
    opts: {
      stored?: "copy" | "run" | "missing";
      results?: (HandoverRefusal | null)[];
      checkOwnRun?: (state: View) => Promise<HandoverRefusal | null>;
      roomCopyKey?: (state: View) => string | null;
    } = {},
  ) {
    let now = 0;
    let hosting = false;
    const results = [...(opts.results ?? [null])];
    const calls: { roomId: string | null; last: boolean }[] = [];
    const final: { roomId: string | null; reason: HandoverRefusal }[] = [];
    const trigger = createHandoverTrigger<View>({
      stored: async () => opts.stored ?? "copy",
      handOver: async (state, last) => {
        calls.push({ roomId: state.roomId, last });
        return results.shift() ?? null;
      },
      ...(opts.checkOwnRun ? { checkOwnRun: opts.checkOwnRun } : {}),
      ...(opts.roomCopyKey ? { roomCopyKey: opts.roomCopyKey } : {}),
      hosting: () => hosting,
      now: () => now,
      onFinalRefusal: (state, reason) => final.push({ roomId: state.roomId, reason }),
    });
    return {
      trigger,
      calls,
      final,
      advance: (ms: number) => (now += ms),
      setHosting: (value: boolean) => (hosting = value),
    };
  }

  test("a final refusal is reported, not repeated on later states, and again at a new host generation", async () => {
    const t = make({ results: ["diverged", "diverged"] });
    t.trigger.arm("A");
    t.trigger.observe({ ...hostIn("A"), hostGen: 4 });
    await t.trigger.idle();
    t.trigger.observe({ ...hostIn("A"), hostGen: 4 });
    await t.trigger.idle();
    expect(t.final).toEqual([{ roomId: "A", reason: "diverged" }]);
    // Handed the table again (demoted, then re-promoted): the promotion is tried afresh and its refusal reported again.
    t.trigger.observe({ ...hostIn("A"), hostGen: null });
    t.trigger.observe({ ...hostIn("A"), hostGen: 6 });
    await t.trigger.idle();
    expect(t.final).toHaveLength(2);
  });

  test("unreadable and no-run wait for the room's copy and are never handed back", async () => {
    for (const reason of ["unreadable", "no-run"] as const) {
      const t = make({ results: [reason, reason, reason] });
      t.trigger.arm("A");
      t.trigger.observe(hostIn("A"));
      await t.trigger.idle();
      expect(t.final).toEqual([]);
    }
  });

  test("a changed refusal is retried first and only handed back once its tries are used", async () => {
    const t = make({ results: ["changed", "changed", "changed", "changed", "changed", "changed"] });
    t.trigger.arm("A");
    for (let i = 0; i < 3; i++) {
      t.trigger.observe(hostIn("A"));
      await t.trigger.idle();
      expect(t.final).toHaveLength(i < 2 ? 0 : 1);
    }
    expect(t.final).toEqual([{ roomId: "A", reason: "changed" }]);
  });

  test("a promotion that succeeds reports nothing", async () => {
    const t = make({ results: [null] });
    t.trigger.arm("A");
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.final).toEqual([]);
  });

  test("promotes after the token, once the host session is up", async () => {
    const t = make();
    t.trigger.arm("A");
    t.trigger.observe({ role: "guest", connection: "connected", roomId: "A", runId: "r1" });
    await t.trigger.idle();
    expect(t.calls).toHaveLength(0);
    t.trigger.observe(hostIn("A"));
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.calls).toEqual([{ roomId: "A", last: false }]);
  });

  test("promotes after a reload with no token event, and when the stored row is missing", async () => {
    for (const stored of ["copy", "missing"] as const) {
      const t = make({ stored });
      t.trigger.observe(hostIn("A"));
      await t.trigger.idle();
      expect(t.calls).toHaveLength(1);
    }
  });

  test("a run this device already writes is not promoted, but its lineage is judged", async () => {
    const checked: (string | null)[] = [];
    const t = make({ stored: "run", checkOwnRun: async (s) => (checked.push(s.roomId), "own-run-behind") });
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.calls).toHaveLength(0);
    expect(checked).toEqual(["A"]);
  });

  test("an own run checked before any room copy is known is checked again when the copy arrives", async () => {
    let copy: string | null = null;
    const checked: (string | null)[] = [];
    const t = make({
      stored: "run",
      checkOwnRun: async () => (checked.push(copy), copy ? "own-run-behind" : null),
      roomCopyKey: () => copy,
    });
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(checked).toEqual([null, null]);
    copy = "r1@6";
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(checked).toEqual([null, null, "r1@6"]);
  });

  test("a refused promotion is retried when a valid room copy arrives, and not looped on the same one", async () => {
    let copy = "bad";
    const t = make({ results: ["unreadable", "unreadable", null], roomCopyKey: () => copy });
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.calls).toHaveLength(1);
    copy = "good";
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.calls).toHaveLength(2);
  });

  test("a changed answer is retried once in a run, and only a bounded number of runs on unchanged inputs", async () => {
    const t = make({ results: Array.from({ length: 40 }, () => "changed" as const) });
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.calls.map((c) => c.last)).toEqual([false, true]);
    for (let i = 0; i < 10; i++) {
      t.trigger.observe(hostIn("A"));
      await t.trigger.idle();
    }
    expect(t.calls).toHaveLength(6);
  });

  test("a changed answer followed by success stops after the retry", async () => {
    const t = make({ results: ["changed", null] });
    t.trigger.observe(hostIn("A"));
    await t.trigger.idle();
    expect(t.calls.map((c) => c.last)).toEqual([false, true]);
  });

  test("only one promotion runs at a time", async () => {
    const t = make();
    t.trigger.observe(hostIn("A"));
    t.trigger.observe(hostIn("A"));
    t.trigger.observe(hostIn("A", { marker: "again" }));
    await t.trigger.idle();
    expect(t.calls).toHaveLength(1);
  });

  test("a token for room A never runs on room B that the device hosts itself", async () => {
    const t = make();
    t.trigger.arm("A");
    t.trigger.observe({ role: "guest", connection: "ended", roomId: "A", runId: null });
    t.advance(10_000);
    t.setHosting(true);
    t.trigger.observe(hostIn("B"));
    await t.trigger.idle();
    expect(t.calls).toHaveLength(0);
  });
});

describe("refreshedHandover", () => {
  const ready: CampaignHandover = {
    status: "ready",
    runId: ID,
    phase: "lobby",
    source: "room",
    promoted: true,
    stamp: lineAt(3),
    between: null,
  };
  const room = (row: RoomBetweenRow | null) => ({ started: false, gameOver: false, campaignBetween: row });

  test("a late campaign-between row turns the lobby phase into the between phase", () => {
    const next = refreshedHandover(ready, room({ runId: ID, rev: 3, step: "recap" as never, seq: 4 }), 3);
    expect(next).toMatchObject({ phase: "between", between: { rev: 3, seq: 4, matches: true } });
  });

  test("a row ahead of the run does not match, and an unchanged row keeps the same object", () => {
    const row = { runId: ID, rev: 5, step: "recap" as never, seq: 1 };
    const first = refreshedHandover(ready, room(row), 3);
    expect(first).toMatchObject({ between: { matches: false } });
    expect(refreshedHandover(first, room(row), 3)).toBe(first);
  });

  test("a non-ready handover is untouched", () => {
    const idle: CampaignHandover = { status: "idle" };
    expect(refreshedHandover(idle, room(null), 3)).toBe(idle);
  });
});
