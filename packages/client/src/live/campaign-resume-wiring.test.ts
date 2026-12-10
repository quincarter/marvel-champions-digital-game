import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { CampaignStamp, OnlineCopyMark } from "../campaign/campaign-stamp.js";
import type { CampaignRecord, StoreCopyOutcome } from "../engine/campaign-storage.js";
import { createResumeWiring, seatNumberOfId, type StoredRun, type WiringRoom } from "./campaign-resume-wiring.js";

const stamp = (rev: number, branch = "run"): CampaignStamp => ({ branch, rev, writeId: `w${rev}`, ancestry: [] });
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
    ...over,
  };
}

function rig(stored: StoredRun = { stamp: null }, answer?: (r: CampaignRecord) => StoreCopyOutcome) {
  const haves: { runId: string; stamp: CampaignStamp | null; hint?: string }[] = [];
  const seatsAsked: string[] = [];
  const marks: OnlineCopyMark[] = [];
  const deleted: string[] = [];
  const wiring = createResumeWiring({
    store: async (record, mark) => {
      marks.push(mark);
      return answer ? answer(record) : { status: "stored", record };
    },
    deleteCopy: async (id) => {
      deleted.push(id);
      return true;
    },
    stored: async () => stored,
    sendHave: (runId, s, hint) => haves.push({ runId, stamp: s, ...(hint === undefined ? {} : { hint }) }),
    requestSeat: (id) => seatsAsked.push(id),
    now: () => Date.now(),
    after: (ms, run) => {
      const t = setTimeout(run, ms);
      return () => clearTimeout(t);
    },
  });
  return { wiring, haves, seatsAsked, marks, deleted };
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

  test("Replace swaps the diverged copy for the table's", async () => {
    let first = true;
    const { wiring, marks, deleted } = rig({ stamp: null }, (record) => {
      if (first) {
        first = false;
        return { status: "kept", reason: "diverged" };
      }
      return { status: "stored", record };
    });
    wiring.observe(room({ mySeats: ["h1"], campaignCopy: { runId: "run", rev: 4, record: copyJson(4) } }));
    await flush(3000);
    expect(wiring.notKept()?.outcome).toBe("diverged");
    expect(await wiring.replaceWithTable("run")).toBe(true);
    expect(deleted).toEqual(["run"]);
    expect(marks).toHaveLength(2);
    expect(wiring.keepReport()?.outcome).toBe("stored");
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
