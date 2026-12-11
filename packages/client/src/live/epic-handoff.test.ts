import { describe, expect, it } from "vitest";
import { EpicCoordinator, MemoryEpicLogStore } from "./epic-coordinator.js";
import { MAX_LOG_HANDOFF_CHARS } from "@mc/sync-worker/room-protocol";
import type { EpicLogRecord } from "./epic-coordinator.js";
import { LogHandoffReceiver, logRecordParts, snapshotId, splitLogRecord } from "./epic-handoff.js";

const record = (entries: number): EpicLogRecord => ({
  roomId: "room1",
  setup: { groups: [{ groupId: "t1", podId: "pa", players: 2 }], shared: { n: 1 } } as never,
  log: Array.from({ length: entries }, (_, i) => ({ kind: "x", i, text: 'é"\\ '.repeat(10) })) as never,
  savedAt: 5,
  epoch: 99,
});

describe("the organizer hand-off's record on the wire", () => {
  it("splits into parts under the cap and puts them back together in any order, once", () => {
    const original = record(300);
    const parts = splitLogRecord(original, 4)!;
    expect(parts.length).toBeGreaterThan(3);
    for (const p of parts) {
      expect(p.data.length).toBeLessThanOrEqual(MAX_LOG_HANDOFF_CHARS);
      expect(p.gen).toBe(4);
      expect(p.parts).toBe(parts.length);
    }
    const receiver = new LogHandoffReceiver();
    const shuffled = [...parts].reverse();
    let result = null;
    for (const p of shuffled) result = receiver.add(p) ?? result;
    const snap = parts[0]!.snap;
    expect(result).toEqual({ gen: 4, snap, record: original });
    // A repeated part changes nothing.
    expect(receiver.add(parts[0]!)).toEqual({ gen: 4, snap, record: original });
    expect(receiver.completeGen).toBe(4);
  });

  it("a coordinator with nothing yet is one part that says so", () => {
    const parts = splitLogRecord(null, 0)!;
    expect(parts).toHaveLength(1);
    expect(new LogHandoffReceiver().add(parts[0]!)).toEqual({ gen: 0, snap: parts[0]!.snap, record: null });
  });

  it("an incomplete record is not a result, and a newer generation starts over", () => {
    const old = splitLogRecord(record(300), 1)!;
    const next = splitLogRecord(record(10), 2)!;
    const receiver = new LogHandoffReceiver();
    expect(receiver.add(old[0]!)).toBeNull();
    expect(receiver.completeGen).toBeNull();
    for (const p of next.slice(0, -1)) expect(receiver.add(p)).toBeNull();
    expect(receiver.add(next.at(-1)!)).toEqual({ gen: 2, snap: next[0]!.snap, record: record(10) });
    // A late part of the old generation is dropped.
    expect(receiver.add(old[1]!)).toBeNull();
    expect(receiver.completeGen).toBe(2);
  });

  it("starts over when the snapshot changes: the organizer reloaded mid-hand-off and cut the record again", () => {
    // Two snapshots of one offer (the same generation) with the same number of parts: mixing them would corrupt the record.
    const first = splitLogRecord(record(300), 7)!;
    const second = splitLogRecord({ ...record(300), savedAt: 6 }, 7)!;
    expect(second).toHaveLength(first.length);
    expect(second[0]!.snap).not.toBe(first[0]!.snap);
    const receiver = new LogHandoffReceiver();
    // Half of the first, then the second sent from its start: only the second's parts count.
    for (const p of first.slice(0, 2)) expect(receiver.add(p)).toBeNull();
    let result = null;
    for (const p of second) result = receiver.add(p) ?? result;
    expect(result).toEqual({ gen: 7, snap: second[0]!.snap, record: { ...record(300), savedAt: 6 } });
    // A late part of the first snapshot restarts on that one (never joined to the second's).
    expect(receiver.add(first[2]!)).toBeNull();
    expect(receiver.snap).toBe(first[0]!.snap);
    expect(receiver.completeGen).toBeNull();
    // Parts that stray across snapshots never complete: the first snapshot's missing parts finish only the first.
    const rest = first.filter((_, i) => i !== 2);
    for (const p of rest.slice(0, -1)) receiver.add(p);
    expect(receiver.add(rest.at(-1)!)).toEqual({ gen: 7, snap: first[0]!.snap, record: record(300) });
  });

  it("names how many parts a record takes, and a digest that follows the content", () => {
    expect(logRecordParts(null)).toBe(1);
    expect(logRecordParts(record(300))).toBe(splitLogRecord(record(300), 0)!.length);
    expect(snapshotId("abc")).toBe(snapshotId("abc"));
    expect(snapshotId("abc")).not.toBe(snapshotId("abd"));
  });

  it("refuses a record that is not a coordinator record, and one too large to send", () => {
    const receiver = new LogHandoffReceiver();
    expect(receiver.add({ gen: 0, snap: "s", part: 0, parts: 1, data: JSON.stringify({ hello: 1 }) })).toBeNull();
    expect(receiver.add({ gen: 1, snap: "s", part: 0, parts: 1, data: "not json" })).toBeNull();
    const huge = { ...record(1), log: ["x".repeat(MAX_LOG_HANDOFF_CHARS * 600)] } as never;
    expect(splitLogRecord(huge, 0)).toBeNull();
  });
});

describe("a coordinator handed over from its snapshot", () => {
  const SHARED = {
    villainHp: 120,
    villainDamage: 0,
    villainFlipAtRemaining: 60,
    villainFlipped: false,
    schemeThreat: 0,
    schemeTarget: 6,
    status: "playing",
  } as never;
  const groups = [
    { groupId: "t1", podId: "a", players: 2 },
    { groupId: "t2", podId: "a", players: 1 },
  ] as never;
  const options = (store: MemoryEpicLogStore) => ({
    roomId: "room",
    groups,
    send: () => true,
    store,
    now: () => 1_000_000,
    setTimer: () => 0,
    clearTimer: () => {},
  });

  it("the successor restores the very state, with a new epoch, and a table's re-sync is answered from it (no event lost or doubled)", async () => {
    const mine = new MemoryEpicLogStore();
    const old = await EpicCoordinator.restore(options(mine));
    expect(old.snapshot()).toBeNull();
    old.receive("t1", 0, { type: "podSync", inboundSeq: 0, shared: SHARED });
    old.receive("t2", 0, { type: "podSync", inboundSeq: 0, shared: SHARED });
    old.receive("t2", 1, { type: "sharedVillainDamaged", groupId: "t2", amount: 9 });
    await old.flushed();
    const snapshot = old.snapshot()!;
    expect(snapshot.log.length).toBeGreaterThan(0);
    // Through the wire and into the successor's own store.
    const receiver = new LogHandoffReceiver();
    let got = null;
    for (const p of splitLogRecord(snapshot, 3)!) got = receiver.add(p) ?? got;
    const theirs = new MemoryEpicLogStore();
    await theirs.save({ ...got!.record!, savedAt: 1_000_000 });
    const next = await EpicCoordinator.restore(options(theirs));
    expect(next.state?.log).toEqual(old.state?.log);
    expect(next.state?.shared).toEqual(old.state?.shared);
    expect(next.epoch).toBeGreaterThan(old.epoch);
    // A duplicate of an event the old organizer already applied changes nothing; a new one applies once.
    const before = next.state?.log.length;
    next.receive("t2", 1, { type: "sharedVillainDamaged", groupId: "t2", amount: 9 });
    expect(next.state?.log.length).toBe(before);
    next.receive("t2", 2, { type: "sharedVillainDamaged", groupId: "t2", amount: 1 });
    expect(next.state?.shared.villainDamage).toBe(10);
  });
});
