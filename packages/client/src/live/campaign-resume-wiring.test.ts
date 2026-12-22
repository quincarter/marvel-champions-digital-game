import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { lineStamp, type CampaignStamp, type OnlineCopyMark } from "../campaign/campaign-stamp.js";
import type { CampaignRecord, StoreCopyOutcome } from "../engine/campaign-storage.js";
import type { ReplaceCopyResult } from "../campaign/campaign-service.js";
import type { CampaignSeat } from "./campaign-seat-memory.js";
import { NO_SEAT_MOVE } from "./room-state.js";
import {
  createResumeWiring,
  LATE_SEATS_MS,
  seatNumberOfId,
  type RoomVersion,
  type RunReplacement,
  type SeatLook,
  type StoredRun,
  type WiringRoom,
} from "./campaign-resume-wiring.js";

const stamp = (rev: number, branch = "run"): CampaignStamp => lineStamp(branch, rev);
const copyJson = (rev: number): string =>
  JSON.stringify({ id: "run", revision: rev, writeId: `w${rev}`, line: { rev, writeId: `w${rev}` } });

function room(over: Partial<WiringRoom> = {}): WiringRoom {
  return {
    role: "guest",
    connection: "connected",
    roomId: "room-1",
    me: { id: "me", name: "Me" },
    participants: [{ id: "host", name: "Hosty", role: "host" }] as unknown as WiringRoom["participants"],
    seats: [
      { id: "h1", holder: null },
      { id: "h2", holder: null },
    ] as unknown as WiringRoom["seats"],
    mySeats: [],
    settings: { campaign: { runId: "run" } } as unknown as WiringRoom["settings"],
    campaignCopy: null,
    seatMove: NO_SEAT_MOVE,
    buildMatches: true,
    ...over,
  };
}

type ReplaceCall = { runId: string; expected: CampaignStamp; record: CampaignRecord; mark: OnlineCopyMark };
type RunCall = ReplaceCall;
/** `off`: this device is on no sync identity, so nothing it is told to remember is kept. */
type Synced = { seat: CampaignSeat | null; fresh?: Promise<SeatLook>; off?: boolean; missesMods?: boolean };

function rig(
  stored: StoredRun | (() => Promise<StoredRun>) = { stamp: null },
  answer?: (r: CampaignRecord) => StoreCopyOutcome,
  replace?: (call: ReplaceCall) => ReplaceCopyResult,
  /** Holds a store or a replace in flight until the promise settles. */
  gates: { store?: Promise<void>; replace?: Promise<void> } = {},
  replaceRun?: (call: RunCall) => RunReplacement,
  /** What sync says of the player's seat, read when asked, and the look it takes to be up to date. */
  synced: Synced = { seat: null },
) {
  const haves: { runId: string; stamp: CampaignStamp | null; hint?: string }[] = [];
  const seatsAsked: string[] = [];
  const seatsRemembered: string[] = [];
  const marks: OnlineCopyMark[] = [];
  const replaced: ReplaceCall[] = [];
  const runsReplaced: RunCall[] = [];
  const wiring = createResumeWiring({
    replaceRun: async (runId, expected, record, mark) => {
      const call = { runId, expected, record, mark };
      runsReplaced.push(call);
      return replaceRun ? replaceRun(call) : { status: "replaced", record };
    },
    store: async (record, mark) => {
      marks.push(mark);
      await gates.store;
      return answer ? answer(record) : { status: "stored", record };
    },
    replaceCopy: async (runId, expected, record, mark) => {
      const call = { runId, expected, record, mark };
      replaced.push(call);
      await gates.replace;
      return replace ? replace(call) : { status: "replaced", record };
    },
    stored: async () => (typeof stored === "function" ? stored() : stored),
    sendHave: (runId, s, hint) => haves.push({ runId, stamp: s, ...(hint === undefined ? {} : { hint }) }),
    requestSeat: (id) => seatsAsked.push(id),
    missesMods: () => synced.missesMods === true,
    syncedSeat: (runId) => (synced.seat?.run === runId ? synced.seat : null),
    rememberSeat: (runId, seatNumber) => {
      if (synced.off) return null;
      seatsRemembered.push(`${runId}:${seatNumber}`);
      return (synced.seat = { run: runId, seat: seatNumber, at: Date.now() });
    },
    freshSeats: async () => (synced.off ? "off" : (synced.fresh ?? "ready")),
    now: () => Date.now(),
    after: (ms, run) => {
      const t = setTimeout(run, ms);
      return () => clearTimeout(t);
    },
  });
  return { wiring, haves, seatsAsked, seatsRemembered, marks, replaced, runsReplaced };
}

const flush = async (ms = 0): Promise<void> => {
  await vi.advanceTimersByTimeAsync(ms);
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("seatNumberOfId", () => {
  test("reads a campaign seat id", () => {
    expect(seatNumberOfId("h3")).toBe(3);
    expect(seatNumberOfId("p1")).toBeNull();
  });
});

describe("guest side", () => {
  test("a seat holder stores the room's copy once it is quiet, with the host's name and its seat", async () => {
    const { wiring, marks, haves } = rig();
    wiring.observe(room({ mySeats: ["h2"], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
    await flush(2999);
    expect(marks).toEqual([]);
    await flush(1);
    expect(marks).toHaveLength(1);
    expect(marks[0]).toMatchObject({ role: "copy", runId: "run", hostName: "Hosty", seatNumber: 2 });
    // The stored stamp goes to the room (after the join's own have, within the room's rate).
    await flush(2000);
    expect(haves.at(-1)).toMatchObject({ runId: "run", stamp: { branch: "run", rev: 4 }, hint: "h2" });
    expect(wiring.keepReport()?.outcome).toBe("stored");
    expect(wiring.notKept()).toBeNull();
  });

  test("a watcher stores nothing and sends no have", async () => {
    const { wiring, marks, haves } = rig();
    wiring.observe(room({ campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
    await flush(10000);
    expect(marks).toEqual([]);
    expect(haves).toEqual([]);
  });

  test("a copy that arrived before the seat is stored once the seat is held", async () => {
    const { wiring, marks } = rig();
    const copy = { runId: "run", rev: 4, record: copyJson(4) };
    wiring.observe(room({ campaignCopy: copy }));
    wiring.observe(room({ campaignCopy: copy, mySeats: ["h1"] }));
    await flush(3000);
    expect(marks).toHaveLength(1);
  });

  test("leaving stores the waiting copy at once, and ends the session", async () => {
    const { wiring, marks } = rig();
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 5, record: copyJson(5) } }));
    expect(marks).toEqual([]);
    wiring.observe(room({ role: "none", connection: "idle", mySeats: [] }));
    await flush();
    expect(marks).toHaveLength(1);
    await flush(10000);
    expect(marks).toHaveLength(1);
  });

  test("a room that closed stores the waiting copy", async () => {
    const { wiring, marks } = rig();
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 5, record: copyJson(5) } }));
    wiring.observe(room({ connection: "ended", mySeats: ["h1"] }));
    await flush();
    expect(marks).toHaveLength(1);
  });

  test("a refused store is exposed for the lobby's no-copy line and sends no have", async () => {
    const { wiring, haves } = rig({ stamp: null }, () => ({ status: "cap" }));
    const seen: (string | null)[] = [];
    wiring.onKeep((r) => seen.push(r?.outcome ?? null));
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
    await flush(3000);
    expect(wiring.notKept()?.outcome).toBe("cap");
    expect(seen).toEqual(["cap"]);
    // Only the join's own have went out (no copy: null).
    await flush(10000);
    expect(haves).toEqual([{ runId: "run", stamp: null, hint: "h1" }]);
  });

  test("an unreadable copy is ignored", async () => {
    const { wiring, marks } = rig();
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 4, record: "{nope" } }));
    await flush(5000);
    expect(marks).toEqual([]);
  });

  test("joining says the stored stamp and the seat hint once a seat is held, and again after a reconnect", async () => {
    const held = stamp(3);
    const { wiring, haves } = rig({
      stamp: held,
      online: { role: "copy", stamp: held, runId: "run", receivedAt: 1, seatNumber: 2 },
    });
    wiring.observe(room({ mySeats: ["h2"] }));
    await flush();
    expect(haves).toEqual([{ runId: "run", stamp: held, hint: "h2" }]);
    wiring.observe(room({ mySeats: ["h2"] }));
    await flush(5000);
    expect(haves).toHaveLength(1);
    wiring.observe(room({ mySeats: ["h2"], connection: "reconnecting" }));
    wiring.observe(room({ mySeats: ["h2"] }));
    await flush(5000);
    expect(haves).toHaveLength(2);
  });

  test("releasing the last seat and taking one again says the have afresh, with no new campaign write", async () => {
    const held = stamp(3);
    const { wiring, haves } = rig({ stamp: held });
    wiring.observe(room({ mySeats: ["h2"] }));
    await flush();
    expect(haves).toHaveLength(1);
    // The room drops the have with the seat; the device is a watcher for a while.
    wiring.observe(room({ mySeats: [] }));
    await flush(5000);
    expect(haves).toHaveLength(1);
    wiring.observe(room({ mySeats: ["h1"] }));
    await flush(5000);
    expect(haves).toHaveLength(2);
    expect(haves[1]).toMatchObject({ runId: "run", stamp: held, hint: "h1" });
  });

  test("a have lookup begun before the seat was released says nothing after it", async () => {
    let answer: ((held: StoredRun) => void) | null = null;
    const { wiring, haves } = rig(
      () =>
        new Promise<StoredRun>((resolve) => {
          answer = resolve;
        }),
    );
    wiring.observe(room({ mySeats: ["h2"] }));
    wiring.observe(room({ mySeats: [] }));
    answer!({ stamp: stamp(3) });
    await flush(5000);
    expect(haves).toEqual([]);
  });

  test("a copy still being stored when the seat is released sends no have afterwards", async () => {
    let open!: () => void;
    const store = new Promise<void>((resolve) => (open = resolve));
    const { wiring, haves, marks } = rig({ stamp: null }, undefined, undefined, { store });
    const copy = { runId: "run", rev: 4, record: copyJson(4) };
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: copy }));
    await flush(3000);
    expect(marks).toHaveLength(1);
    const sent = haves.length;
    wiring.observe(room({ mySeats: [], campaignCopy: copy }));
    open();
    await flush(5000);
    expect(wiring.keepReport()?.outcome).toBe("stored");
    expect(haves).toHaveLength(sent);
  });

  test("the table's copy is offered and stored again when a seat is retaken after being lost", async () => {
    const { wiring, marks } = rig();
    const copy = { runId: "run", rev: 4, record: copyJson(4) };
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: copy }));
    await flush(3000);
    expect(marks).toHaveLength(1);
    wiring.observe(room({ mySeats: [], campaignCopy: copy }));
    await flush(5000);
    expect(marks).toHaveLength(1);
    // Same copy, same stamp: a seat taken again still offers it (the storage writes nothing for an equal copy).
    wiring.observe(room({ mySeats: ["h2"], campaignCopy: copy }));
    await flush(3000);
    expect(marks).toHaveLength(2);
    expect(marks[1]).toMatchObject({ seatNumber: 2 });
  });

  test("a device with a remembered seat asks for it when it is free, once", async () => {
    const held = stamp(3);
    const { wiring, seatsAsked } = rig({
      stamp: held,
      online: { role: "copy", stamp: held, runId: "run", receivedAt: 1, seatNumber: 2 },
    });
    wiring.observe(room());
    await flush();
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual(["h2"]);
  });

  test("it does not ask for a seat that is taken, or when it already holds one", async () => {
    const held = stamp(3);
    const online = { role: "copy", stamp: held, runId: "run", receivedAt: 1, seatNumber: 2 } as const;
    const a = rig({ stamp: held, online });
    a.wiring.observe(
      room({
        seats: [
          { id: "h1", holder: null },
          { id: "h2", holder: "other" },
        ] as unknown as WiringRoom["seats"],
      }),
    );
    await flush();
    expect(a.seatsAsked).toEqual([]);
    const b = rig({ stamp: held, online });
    b.wiring.observe(room({ mySeats: ["h1"] }));
    await flush();
    expect(b.seatsAsked).toEqual([]);
  });

  test("a device with no copy of the run says so (null) and has nothing to ask for", async () => {
    const { wiring, haves, seatsAsked } = rig({ stamp: null });
    wiring.observe(room({ mySeats: ["h1"] }));
    await flush();
    expect(haves).toEqual([{ runId: "run", stamp: null, hint: "h1" }]);
    expect(seatsAsked).toEqual([]);
  });

  test("a seat taken, or held by this device, while the storage was read is not requested", async () => {
    const held = stamp(3);
    const online = { role: "copy", stamp: held, runId: "run", receivedAt: 1, seatNumber: 2 } as const;
    const taken = rig({ stamp: held, online });
    taken.wiring.observe(room());
    // The room changes before the lookup answers (it is a microtask away).
    taken.wiring.observe(
      room({
        seats: [
          { id: "h1", holder: null },
          { id: "h2", holder: "other" },
        ] as unknown as WiringRoom["seats"],
      }),
    );
    await flush();
    expect(taken.seatsAsked).toEqual([]);
    const mine = rig({ stamp: held, online });
    mine.wiring.observe(room());
    mine.wiring.observe(room({ mySeats: ["h1"] }));
    await flush();
    expect(mine.seatsAsked).toEqual([]);
  });

  describe("Replace", () => {
    const heldCopy = (rev = 2): StoredRun => ({
      stamp: stamp(rev, "other"),
      online: { role: "copy", stamp: stamp(rev, "other"), runId: "run", receivedAt: 1 },
    });
    const arrive = async (r: ReturnType<typeof rig>) => {
      r.wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
      await flush(3000);
    };

    test("swaps the diverged copy for the table's in one replace, naming the copy the player agreed to discard", async () => {
      const r = rig(heldCopy(), () => ({ status: "kept", reason: "diverged" }));
      await arrive(r);
      expect(r.wiring.notKept()?.outcome).toBe("diverged");
      expect(await r.wiring.replaceWithTable("run")).toBe(true);
      expect(r.replaced).toHaveLength(1);
      expect(r.replaced[0]).toMatchObject({ runId: "run", expected: stamp(2, "other") });
      expect(r.replaced[0]!.mark).toMatchObject({ role: "copy", runId: "run", seatNumber: 1, hostName: "Hosty" });
      expect(r.replaced[0]!.mark.stamp).toMatchObject({ branch: "run", rev: 4 });
      expect(r.wiring.keepReport()?.outcome).toBe("stored");
    });

    test("the stamp the lobby showed is the one expected, not whatever is stored now", async () => {
      const r = rig(heldCopy(3));
      await arrive(r);
      await r.wiring.replaceWithTable("run", stamp(2, "other"));
      expect(r.replaced[0]!.expected).toEqual(stamp(2, "other"));
    });

    test("a storage failure is false, reported failed, and the old copy is left to the storage's rollback", async () => {
      const r = rig(heldCopy(), undefined, () => {
        throw new Error("QuotaExceededError");
      });
      await arrive(r);
      expect(await r.wiring.replaceWithTable("run")).toBe(false);
      expect(r.wiring.keepReport()?.outcome).toBe("failed");
    });

    test("losing the seat while the stored copy is read replaces nothing", async () => {
      const waiting: ((held: StoredRun) => void)[] = [];
      const r = rig(() => new Promise<StoredRun>((resolve) => waiting.push(resolve)));
      r.wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
      await flush(3000);
      const pending = r.wiring.replaceWithTable("run");
      // The seat goes (the host released it) before the storage answers.
      r.wiring.observe(room({ mySeats: [], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
      for (const release of waiting) release(heldCopy());
      expect(await pending).toBe(false);
      expect(r.replaced).toEqual([]);
    });

    test("a replace still in flight when the seat is released commits but sends no have", async () => {
      let open!: () => void;
      const replace = new Promise<void>((resolve) => (open = resolve));
      const r = rig(heldCopy(), () => ({ status: "kept", reason: "diverged" }), undefined, { replace });
      await arrive(r);
      const sent = r.haves.length;
      const pending = r.wiring.replaceWithTable("run");
      await flush();
      expect(r.replaced).toHaveLength(1);
      r.wiring.observe(room({ mySeats: [], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
      open();
      expect(await pending).toBe(true);
      await flush(5000);
      expect(r.haves).toHaveLength(sent);
    });

    test("a row that changed under the player is not replaced", async () => {
      const r = rig(heldCopy(), undefined, () => ({ status: "kept", reason: "changed" }));
      await arrive(r);
      expect(await r.wiring.replaceWithTable("run")).toBe(false);
      expect(r.replaced).toHaveLength(1);
    });

    test("a run this device holds is never replaced", async () => {
      const r = rig({
        stamp: stamp(2),
        online: { role: "run", branch: "b", parent: stamp(1) },
      });
      await arrive(r);
      expect(await r.wiring.replaceWithTable("run")).toBe(false);
      expect(r.replaced).toEqual([]);
      const own = rig({ stamp: stamp(2) });
      await arrive(own);
      expect(await own.wiring.replaceWithTable("run")).toBe(false);
      expect(own.replaced).toEqual([]);
    });

    test("a refused table copy (not hostable, too big) is false", async () => {
      const r = rig(heldCopy(), undefined, () => ({ status: "refused", reason: "too-big" }));
      await arrive(r);
      expect(await r.wiring.replaceWithTable("run")).toBe(false);
    });

    test("without a table copy waiting there is nothing to replace with", async () => {
      const r = rig(heldCopy());
      r.wiring.observe(room({ mySeats: ["h1"] }));
      expect(await r.wiring.replaceWithTable("run")).toBe(false);
      expect(r.replaced).toEqual([]);
    });
  });
});

describe("host side", () => {
  const hostRoom = (over: Partial<WiringRoom> = {}): WiringRoom =>
    room({ role: "host", me: { id: "host", name: "Hosty" }, ...over });

  test("the host says its own copy as soon as the run is bound, and after each write within the rate", async () => {
    const { wiring, haves } = rig({ stamp: stamp(2) });
    wiring.observe(hostRoom());
    await flush();
    expect(haves).toEqual([{ runId: "run", stamp: stamp(2) }]);
    wiring.hostHave("run", stamp(3));
    wiring.hostHave("run", stamp(4));
    expect(haves).toHaveLength(1);
    await flush(2000);
    expect(haves).toHaveLength(2);
    expect(haves[1]!.stamp).toEqual(stamp(4));
    expect(wiring.hostStamp("run")).toEqual(stamp(4));
    expect(wiring.hostStamp("other")).toBeUndefined();
  });

  test("the host stores nothing and asks for no seat", async () => {
    const { wiring, marks, seatsAsked } = rig({ stamp: stamp(2) });
    wiring.observe(hostRoom({ campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
    await flush(10000);
    expect(marks).toEqual([]);
    expect(seatsAsked).toEqual([]);
  });

  test("a room with no bound run does nothing", async () => {
    const { wiring, haves } = rig({ stamp: stamp(2) });
    wiring.observe(hostRoom({ settings: { campaign: null } as unknown as WiringRoom["settings"] }));
    await flush(5000);
    expect(haves).toEqual([]);
  });
});

describe("a storage read that fails", () => {
  test("says nothing, tries again on a backoff, and sends the have once the read answers", async () => {
    let calls = 0;
    const { wiring, haves } = rig(async () => {
      calls += 1;
      if (calls <= 2) throw new Error("storage unavailable");
      return { stamp: stamp(6) };
    });
    // No unhandled rejection: vitest fails the run on one.
    wiring.observe(room({ mySeats: ["h1"] }));
    await flush(0);
    expect(calls).toBe(1);
    // Never a null have for a read that failed (Start would go ahead past a newer copy).
    expect(haves).toEqual([]);
    await flush(999);
    expect(calls).toBe(1);
    await flush(1);
    expect(calls).toBe(2);
    expect(haves).toEqual([]);
    // The second failure waits twice as long.
    await flush(1999);
    expect(calls).toBe(2);
    await flush(1);
    expect(calls).toBe(3);
    expect(haves).toHaveLength(1);
    expect(haves[0]).toMatchObject({ runId: "run", stamp: { branch: "run", rev: 6 }, hint: "h1" });
    // Answered: no further tries.
    await flush(60_000);
    expect(calls).toBe(3);
  });

  test("a failure after the session ended is dropped, and a failed seat lookup is not an unhandled rejection", async () => {
    const { wiring, haves, seatsAsked } = rig(async () => {
      throw new Error("storage unavailable");
    });
    wiring.observe(room());
    await flush(0);
    await wiring.stop();
    await flush(60_000);
    expect(haves).toEqual([]);
    expect(seatsAsked).toEqual([]);
  });
});

// Host migration (docs/host-migration.md 2.14, owner's answer 5A): the original host's own run, now behind the room's.
describe("the room's version, offered to the original host", () => {
  // The room's copy: the successor's line, which grew out of the run's own line at rev 2 (its ancestry names that write).
  const successor = lineStamp("b2", 4, {
    ancestry: [
      {
        branch: "run",
        atRev: 2,
        id: "w2",
        recent: [
          { rev: 2, id: "w2" },
          { rev: 1, id: "w1" },
        ],
      },
    ],
  });
  const roomCopyJson = (): string =>
    JSON.stringify({
      id: "run",
      revision: 9,
      writeId: "x",
      line: { rev: 4, writeId: "w4", recent: successor.recent },
      online: { role: "run", branch: "b2", parent: lineStamp("run", 2) },
    });
  const ownRun = (rev: number, branch = "run"): StoredRun => ({ stamp: lineStamp(branch, rev) });
  const joined = (): WiringRoom =>
    room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 4, record: roomCopyJson() } });

  test("a run behind the room's line is offered as newer, with the stamp the player would discard", async () => {
    const r = rig(ownRun(2));
    const seen: (RoomVersion | null)[] = [];
    r.wiring.onRoomVersion((v) => seen.push(v));
    r.wiring.observe(joined());
    await flush();
    const offer = r.wiring.roomVersion();
    expect(offer).toMatchObject({ kind: "newer", runId: "run", mine: { branch: "run", rev: 2 } });
    expect(seen).toHaveLength(1);
    // Nothing is replaced by being offered.
    expect(r.runsReplaced).toEqual([]);
  });

  test("a run equal to the room's, a stored copy, and a device with no run offer nothing", async () => {
    for (const stored of [
      ownRun(4, "b2"),
      { stamp: null },
      { stamp: lineStamp("run", 2), online: { role: "copy", stamp: lineStamp("run", 2), runId: "run", receivedAt: 1 } },
    ] as StoredRun[]) {
      const r = rig(stored);
      r.wiring.observe(joined());
      await flush();
      expect(r.wiring.roomVersion()).toBeNull();
    }
  });

  test("taken only on the explicit call, naming the stamp it was shown; then the offer is gone and the room hears the new stamp", async () => {
    const r = rig(ownRun(2));
    r.wiring.observe(joined());
    await flush();
    expect(r.runsReplaced).toEqual([]);
    const taken = await r.wiring.takeRoomVersion("run");
    expect(taken).toEqual({ ok: true });
    expect(r.runsReplaced).toHaveLength(1);
    expect(r.runsReplaced[0]!.expected).toMatchObject({ branch: "run", rev: 2 });
    expect(r.runsReplaced[0]!.mark).toMatchObject({ role: "copy", runId: "run", seatNumber: 1, hostName: "Hosty" });
    expect(r.runsReplaced[0]!.mark.stamp).toMatchObject({ branch: "b2", rev: 4 });
    expect(r.wiring.roomVersion()).toBeNull();
    await flush(2000);
    expect(r.haves.at(-1)).toMatchObject({ runId: "run", stamp: { branch: "b2", rev: 4 } });
  });

  test("refused when the run's stamp changed since the offer, without asking the storage", async () => {
    let held = ownRun(2);
    const r = rig(async () => held);
    r.wiring.observe(joined());
    await flush();
    held = ownRun(3); // the player wrote meanwhile
    expect(await r.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "changed" });
    expect(r.runsReplaced).toEqual([]);
  });

  test("refused when the storage's own guard says the run moved or the room is not ahead", async () => {
    for (const [reason, want] of [
      ["changed", "changed"],
      ["not-newer", "not-newer"],
      ["missing", "changed"],
    ] as const) {
      const r = rig(ownRun(2), undefined, undefined, {}, () => ({ status: "kept", reason }));
      r.wiring.observe(joined());
      await flush();
      expect(await r.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: want });
      // The offer stays: nothing was replaced.
      expect(r.wiring.roomVersion()).not.toBeNull();
    }
  });

  test("a storage failure or a refused copy leaves the run and the offer as they were", async () => {
    const failing = rig(ownRun(2), undefined, undefined, {}, () => {
      throw new Error("QuotaExceededError");
    });
    failing.wiring.observe(joined());
    await flush();
    expect(await failing.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "failed" });
    expect(failing.wiring.roomVersion()).not.toBeNull();
    const refused = rig(ownRun(2), undefined, undefined, {}, () => ({ status: "refused", reason: "too-big" }));
    refused.wiring.observe(joined());
    await flush();
    expect(await refused.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "refused" });
  });

  test("a run that forked from the room's line is never offered as a swap and never taken", async () => {
    // The run's own line grew on its own after the successor branched off: neither line contains the other.
    const r = rig(ownRun(3));
    r.wiring.observe(joined());
    await flush();
    expect(r.wiring.roomVersion()).toMatchObject({ kind: "diverged", runId: "run" });
    expect(await r.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "diverged" });
    expect(await r.wiring.takeRoomVersion("run", lineStamp("run", 3))).toEqual({ ok: false, reason: "diverged" });
    expect(r.runsReplaced).toEqual([]);
  });

  test("only a seat holder takes it, and nothing is on offer to a host or after the session ends", async () => {
    const watcher = rig(ownRun(2));
    watcher.wiring.observe(room({ campaignCopy: { runId: "run", rev: 4, record: roomCopyJson() } }));
    await flush();
    expect(watcher.wiring.roomVersion()).not.toBeNull();
    expect(await watcher.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "no-seat" });
    const left = rig(ownRun(2));
    left.wiring.observe(joined());
    await flush();
    left.wiring.observe(room({ role: "none", connection: "idle" }));
    await flush();
    expect(left.wiring.roomVersion()).toBeNull();
    expect(await left.wiring.takeRoomVersion("run")).toEqual({ ok: false, reason: "no-offer" });
    const host = rig(ownRun(2));
    host.wiring.observe(joined());
    await flush();
    host.wiring.observe(room({ role: "host", mySeats: [], campaignCopy: null }));
    expect(host.wiring.roomVersion()).toBeNull();
  });
});

describe("the hero a player last held on another of their devices (#1481)", () => {
  const seat = (number: number, run = "run"): CampaignSeat => ({ run, seat: number, at: 5 });
  const withSync = (synced: Synced, stored: StoredRun = { stamp: null }) =>
    rig(stored, undefined, undefined, {}, undefined, synced);
  const taken = [
    { id: "h1", holder: null },
    { id: "h2", holder: "other" },
  ] as unknown as WiringRoom["seats"];

  test("a device with no copy of the run asks for it", async () => {
    const { wiring, seatsAsked } = withSync({ seat: seat(2) });
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual(["h2"]);
    wiring.syncApplied();
    await flush();
    expect(seatsAsked).toEqual(["h2"]);
  });

  test("another run's seat asks for nothing", async () => {
    const { wiring, seatsAsked } = withSync({ seat: seat(2, "other-run") });
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual([]);
  });

  test("a hero the host gave to someone else is left with them, also when it opens later", async () => {
    const { wiring, seatsAsked } = withSync({ seat: seat(2) });
    wiring.observe(room({ seats: taken }));
    await flush();
    wiring.observe(room());
    wiring.syncApplied();
    await flush();
    expect(seatsAsked).toEqual([]);
  });

  test("the look waits for sync, and asks for nothing once the player took or asked for a hero themselves", async () => {
    for (const meanwhile of [
      [room({ mySeats: ["h1"] }), room()],
      [
        room({
          seats: [
            { id: "h1", holder: null, requestedByMe: true },
            { id: "h2", holder: null },
          ] as never,
        }),
      ],
    ]) {
      let arrive = (_: "ready"): void => undefined;
      const synced: Synced = { seat: null, fresh: new Promise((done) => (arrive = done)) };
      const { wiring, seatsAsked } = withSync(synced);
      wiring.observe(room());
      await flush();
      for (const state of meanwhile) wiring.observe(state);
      synced.seat = seat(2);
      arrive("ready");
      await flush();
      expect(seatsAsked).toEqual([]);
    }
  });

  test("a sync slower than the look still brings the hero back", async () => {
    const synced: { seat: CampaignSeat | null } = { seat: null };
    const { wiring, seatsAsked } = withSync(synced);
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual([]);
    synced.seat = seat(1);
    wiring.syncApplied();
    await flush();
    expect(seatsAsked).toEqual(["h1"]);
  });

  describe("with an older copy of the run on this device, and sync late", () => {
    const oldCopy: StoredRun = {
      stamp: stamp(3),
      online: { role: "copy", stamp: stamp(3), runId: "run", receivedAt: 1, seatNumber: 1 },
    };
    const late = (): Synced => ({ seat: null, fresh: Promise.resolve("late") });

    test("the hero sync brings is asked for, not the copy's", async () => {
      const synced = late();
      const { wiring, seatsAsked } = withSync(synced, oldCopy);
      wiring.observe(room());
      await flush(LATE_SEATS_MS - 1);
      expect(seatsAsked).toEqual([]);
      synced.seat = seat(2);
      wiring.syncApplied();
      await flush(LATE_SEATS_MS * 2);
      expect(seatsAsked).toEqual(["h2"]);
    });

    test("the copy decides once sync has had long enough, unless the room was left", async () => {
      const stays = withSync(late(), oldCopy);
      stays.wiring.observe(room());
      await flush(LATE_SEATS_MS);
      expect(stays.seatsAsked).toEqual(["h1"]);
      const leaves = withSync(late(), oldCopy);
      leaves.wiring.observe(room());
      await flush();
      leaves.wiring.observe(room({ role: "none", connection: "idle" }));
      await flush(LATE_SEATS_MS * 2);
      expect(leaves.seatsAsked).toEqual([]);
    });
  });

  test("a connection that is down when the look answers only delays the request", async () => {
    let arrive = (_: "ready"): void => undefined;
    const { wiring, seatsAsked } = withSync({ seat: seat(2), fresh: new Promise((done) => (arrive = done)) });
    wiring.observe(room());
    wiring.observe(room({ connection: "reconnecting" }));
    arrive("ready");
    await flush();
    expect(seatsAsked).toEqual([]);
    // Welcomed back, with the seats still those from before the drop: someone may have taken the hero meanwhile.
    wiring.observe(room({ lobbyStale: true }));
    await flush();
    expect(seatsAsked).toEqual([]);
    wiring.observe(room());
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual(["h2"]);
  });

  test("a hero guessed from an old copy while sync fails is not the player's newest choice until sync agrees", async () => {
    const oldCopy: StoredRun = {
      stamp: stamp(3),
      online: { role: "copy", stamp: stamp(3), runId: "run", receivedAt: 1, seatNumber: 1 },
    };
    for (const [brought, kept] of [
      [seat(2), []],
      [null, ["run:1"]],
    ] as const) {
      const synced: Synced = { seat: null, fresh: Promise.resolve("failed") };
      const { wiring, seatsAsked, seatsRemembered } = withSync(synced, oldCopy);
      wiring.observe(room());
      await flush();
      expect(seatsAsked).toEqual(["h1"]);
      wiring.observe(room({ mySeats: ["h1"] }));
      expect(seatsRemembered).toEqual([]);
      synced.seat = brought;
      wiring.caughtUp();
      wiring.observe(room({ mySeats: ["h1"] }));
      expect(seatsRemembered).toEqual(kept);
      // Another hero taken by hand is the player's choice.
      wiring.observe(room({ mySeats: ["h2"] }));
      expect(seatsRemembered).toEqual([...kept, "run:2"]);
    }
  });

  test("a guessed hero that was given up or refused, then taken by hand, is the player's choice", async () => {
    for (const between of [
      [room({ mySeats: ["h2"] }), room({ connection: "reconnecting" }), room({ mySeats: ["h2"] }), room()],
      [room({ seats: taken }), room()],
    ]) {
      const synced: Synced = { seat: seat(2), fresh: Promise.resolve("failed") };
      const { wiring, seatsAsked, seatsRemembered } = withSync(synced);
      wiring.observe(room());
      await flush();
      expect(seatsAsked).toEqual(["h2"]);
      for (const state of between) wiring.observe(state);
      expect(seatsRemembered).toEqual([]);
      wiring.observe(room({ mySeats: ["h2"] }));
      expect(seatsRemembered).toEqual(["run:2"]);
    }
  });

  test("a hero kept when the host switches the room to another run does not replace the one played in that run", async () => {
    const other = { campaign: { runId: "run-b" } } as unknown as WiringRoom["settings"];
    const synced: Synced = { seat: null, off: true };
    const switched = withSync(synced);
    switched.wiring.observe(room({ mySeats: ["h2"], settings: other }));
    synced.off = false;
    synced.seat = seat(1);
    switched.wiring.observe(room({ mySeats: ["h2"] }));
    await flush();
    expect(switched.seatsRemembered).toEqual([]);
    // Given the hero of this run, by the host or by hand.
    switched.wiring.observe(room({ mySeats: ["h1"] }));
    expect(switched.seatsRemembered).toEqual(["run:1"]);
    // Nothing known of this run: the hero they sit in is the one they play.
    const unknown = withSync({ seat: null });
    unknown.wiring.observe(room({ settings: other }));
    unknown.wiring.observe(room({ mySeats: ["h2"], settings: other }));
    unknown.wiring.observe(room({ mySeats: ["h2"] }));
    await flush();
    expect(unknown.seatsRemembered).toEqual(["run-b:2", "run:2"]);
    // Sync is failing: what the player's other devices know of this run is still to come.
    const later: Synced = { seat: null, fresh: Promise.resolve("failed") };
    const behind = withSync(later);
    behind.wiring.observe(room({ settings: other }));
    behind.wiring.observe(room({ mySeats: ["h2"], settings: other }));
    behind.wiring.observe(room({ mySeats: ["h2"] }));
    await flush();
    expect(behind.seatsRemembered).toEqual(["run-b:2"]);
    later.seat = seat(1);
    behind.wiring.syncApplied();
    expect(behind.seatsRemembered).toEqual(["run-b:2"]);
  });

  test("a device without the room's mods or on another build asks only once it could take the hero", async () => {
    const synced: Synced = { seat: seat(2), missesMods: true };
    const mods = withSync(synced);
    mods.wiring.observe(room());
    await flush();
    expect(mods.seatsAsked).toEqual([]);
    synced.missesMods = false;
    mods.wiring.observe(room());
    await flush();
    expect(mods.seatsAsked).toEqual(["h2"]);
    const build = withSync({ seat: seat(2) });
    build.wiring.observe(room({ buildMatches: false }));
    await flush();
    expect(build.seatsAsked).toEqual([]);
  });

  test("a request that is owed is dropped, storage unread, once the player has a hero", async () => {
    let reads = 0;
    const stored = async (): Promise<StoredRun> => {
      reads += 1;
      return { stamp: null };
    };
    let arrive = (_: "ready"): void => undefined;
    const synced: Synced = { seat: seat(2), fresh: new Promise((done) => (arrive = done)) };
    const { wiring, seatsAsked } = rig(stored, undefined, undefined, {}, undefined, synced);
    wiring.observe(room());
    wiring.observe(room({ connection: "reconnecting" }));
    arrive("ready");
    await flush();
    wiring.observe(room({ mySeats: ["h1"] }));
    await flush();
    const before = reads;
    for (let i = 0; i < 5; i += 1) wiring.observe(room({ mySeats: ["h1"] }));
    await flush();
    expect(reads).toBe(before);
    expect(seatsAsked).toEqual([]);
  });

  test("covering a second hero leaves the player's own remembered", async () => {
    const { wiring, seatsRemembered } = withSync({ seat: null });
    wiring.observe(room({ role: "host" }));
    wiring.observe(room({ role: "host", mySeats: ["h2"] }));
    wiring.observe(room({ role: "host", mySeats: ["h1", "h2"] }));
    expect(seatsRemembered).toEqual(["run:2"]);
    const back = withSync({ seat: seat(2) });
    back.wiring.observe(room({ role: "host", mySeats: ["h1", "h2"] }));
    await flush();
    expect(back.seatsRemembered).toEqual(["run:2"]);
  });

  test("nothing is asked for while the player sits in this room on another of their devices", async () => {
    const { wiring, seatsAsked } = withSync({ seat: seat(1) });
    wiring.observe(room({ seatMove: { ...NO_SEAT_MOVE, elsewhere: { seats: ["h2"] } } }));
    wiring.observe(room());
    wiring.syncApplied();
    await flush();
    expect(seatsAsked).toEqual([]);
  });

  test("a remembered hero that a sync wrote over or took away is said again, a later one is left alone", async () => {
    const synced: Synced = { seat: null };
    const { wiring, seatsRemembered } = withSync(synced);
    wiring.observe(room());
    wiring.observe(room({ mySeats: ["h2"] }));
    expect(seatsRemembered).toEqual(["run:2"]);
    synced.seat = seat(1);
    wiring.syncApplied();
    expect(seatsRemembered).toEqual(["run:2", "run:2"]);
    synced.seat = null;
    wiring.syncApplied();
    expect(seatsRemembered).toHaveLength(3);
    synced.seat = { run: "run", seat: 1, at: Date.now() + 1 };
    wiring.syncApplied();
    wiring.syncApplied();
    wiring.observe(room({ mySeats: ["h2"] }));
    expect(seatsRemembered).toHaveLength(3);
  });

  test("a hero the player asked for and was refused is not followed by a request for another", async () => {
    const synced: Synced = { seat: null, fresh: Promise.resolve("late") };
    const { wiring, seatsAsked } = withSync(synced);
    wiring.observe(room());
    await flush();
    const asked = [
      { id: "h1", holder: null, requestedByMe: true },
      { id: "h2", holder: null },
    ];
    wiring.observe(room({ seats: asked as never }));
    wiring.observe(room());
    synced.seat = seat(2);
    wiring.syncApplied();
    await flush(LATE_SEATS_MS * 2);
    expect(seatsAsked).toEqual([]);
  });

  test("nothing is asked for by a device that became the host meanwhile, or that only watches", async () => {
    let arrive = (_: "ready"): void => undefined;
    const promoted = withSync({ seat: seat(2), fresh: new Promise((done) => (arrive = done)) });
    promoted.wiring.observe(room());
    promoted.wiring.observe(room({ role: "host" }));
    arrive("ready");
    await flush();
    expect(promoted.seatsAsked).toEqual([]);
    const watcher = withSync({ seat: seat(2) });
    watcher.wiring.observe(room({ participants: [{ id: "me", name: "Me", role: "guest", watchOnly: true }] as never }));
    watcher.wiring.syncApplied();
    await flush();
    expect(watcher.seatsAsked).toEqual([]);
  });

  test("a reload does not make a guessed hero the player's own; one that sync names or knows nothing against is", async () => {
    for (const [known, fresh, kept] of [
      [null, "failed", []],
      [seat(1), "ready", []],
      [seat(2), "ready", ["run:2"]],
      [null, "ready", ["run:2"]],
    ] as const) {
      const { wiring, seatsRemembered } = withSync({ seat: known, fresh: Promise.resolve(fresh) });
      wiring.observe(room({ mySeats: ["h2"] }));
      await flush();
      wiring.observe(room({ mySeats: ["h2"] }));
      expect(seatsRemembered).toEqual(kept);
    }
  });

  test("a hero this device picked while sync was off is not written when sync is turned on", async () => {
    const synced: Synced = { seat: null, off: true };
    const { wiring, seatsAsked, seatsRemembered } = withSync(synced, {
      stamp: stamp(3),
      online: { role: "copy", stamp: stamp(3), runId: "run", receivedAt: 1, seatNumber: 1 },
    });
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual(["h1"]);
    wiring.observe(room({ mySeats: ["h1"] }));
    synced.off = false;
    wiring.syncApplied();
    wiring.observe(room({ mySeats: ["h1"] }));
    synced.seat = seat(2);
    wiring.syncApplied();
    await flush();
    expect(seatsRemembered).toEqual([]);
  });

  test("a hero held since before sync was turned on is written once sync turns out to know nothing of the run", async () => {
    const synced: Synced = { seat: null, off: true };
    const { wiring, seatsRemembered } = withSync(synced);
    wiring.observe(room({ mySeats: ["h1"] }));
    await flush();
    synced.off = false;
    wiring.syncApplied();
    await flush();
    expect(seatsRemembered).toEqual(["run:1"]);
  });

  test("a hero asked for by a sync's own news is confirmed by the look that follows it", async () => {
    let arrive = (_: "ready"): void => undefined;
    const synced: Synced = { seat: null, fresh: new Promise((done) => (arrive = done)) };
    const { wiring, seatsAsked, seatsRemembered } = withSync(synced, {
      stamp: stamp(3),
      online: { role: "copy", stamp: stamp(3), runId: "run", receivedAt: 1, seatNumber: 1 },
    });
    wiring.observe(room());
    wiring.syncApplied();
    await flush();
    expect(seatsAsked).toEqual(["h1"]);
    wiring.observe(room({ mySeats: ["h1"] }));
    expect(seatsRemembered).toEqual([]);
    arrive("ready");
    await flush();
    expect(seatsAsked).toEqual(["h1"]);
    expect(seatsRemembered).toEqual(["run:1"]);
  });

  test("the synced hero is asked for when this device's own copy cannot be read", async () => {
    const { wiring, seatsAsked } = rig(() => Promise.reject(new Error("idb")), undefined, undefined, {}, undefined, {
      seat: seat(2),
    });
    wiring.observe(room());
    await flush();
    expect(seatsAsked).toEqual(["h2"]);
  });

  test("a request lost with the connection is sent again, one the room answered is not", async () => {
    const lost = withSync({ seat: seat(2) });
    lost.wiring.observe(room());
    await flush();
    lost.wiring.observe(room());
    await flush();
    expect(lost.seatsAsked).toEqual(["h2"]);
    lost.wiring.observe(room({ connection: "reconnecting" }));
    lost.wiring.observe(room());
    await flush();
    expect(lost.seatsAsked).toEqual(["h2", "h2"]);
    const answered = withSync({ seat: seat(2) });
    answered.wiring.observe(room());
    await flush();
    answered.wiring.observe(room({ mySeats: ["h2"] }));
    answered.wiring.observe(room());
    answered.wiring.observe(room({ connection: "reconnecting" }));
    answered.wiring.observe(room());
    await flush();
    expect(answered.seatsAsked).toEqual(["h2"]);
  });

  test("a hero held before the player turned sync on is remembered once it is on", async () => {
    const synced: Synced = { seat: null, off: true };
    const { wiring, seatsRemembered } = withSync(synced);
    wiring.observe(room());
    wiring.observe(room({ mySeats: ["h2"] }));
    expect(seatsRemembered).toEqual([]);
    synced.off = false;
    wiring.syncApplied();
    wiring.syncApplied();
    wiring.observe(room({ mySeats: ["h2"] }));
    expect(seatsRemembered).toEqual(["run:2"]);
  });

  test("a held hero is remembered once, for the host and a guest alike, and again when it changes", async () => {
    for (const role of ["guest", "host"] as const) {
      const { wiring, seatsRemembered } = withSync({ seat: null });
      wiring.observe(room({ role }));
      wiring.observe(room({ role, mySeats: ["h2"] }));
      wiring.observe(room({ role, mySeats: ["h2"] }));
      wiring.observe(room({ role, mySeats: ["h1"] }));
      wiring.observe(room({ role }));
      await flush();
      expect(seatsRemembered).toEqual(["run:2", "run:1"]);
    }
  });

  test("a hosting device never asks for a hero by itself", async () => {
    const { wiring, seatsAsked } = withSync({ seat: seat(2) });
    wiring.observe(room({ role: "host" }));
    await flush();
    wiring.syncApplied();
    await flush();
    expect(seatsAsked).toEqual([]);
  });
});
