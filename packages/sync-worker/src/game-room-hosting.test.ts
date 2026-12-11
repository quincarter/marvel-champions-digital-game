import { describe, expect, it } from "vitest";
import {
  claimBasis,
  claimableSeats,
  hostingDueAt,
  lastCheckpointOf,
  offerOrderOf,
  teammatesOf,
  withHostPresent,
  withTried,
  withVacant,
  hostStateView,
  isEligible,
  rankClaims,
  rootSlotOf,
  successorsOf,
  tokenOpensSlot,
  withOrder,
  type HostSlot,
  type SeatFacts,
} from "./game-room-hosting.js";

const seat = (id: string, over: Partial<SeatFacts> = {}): SeatFacts => ({ id, table: "t1", connected: true, ...over });

describe("withOrder", () => {
  it("carries the order, absent seats included, and leaves it out when empty", () => {
    expect(hostStateView("t1", { gen: 0, order: ["s2", "s3"] })).toMatchObject({ order: ["s2", "s3"] });
    expect(hostStateView("t1", { gen: 0, order: [] })).not.toHaveProperty("order");
  });

  it("creates the row at generation 0 and keeps the rest of it", () => {
    const made = withOrder(undefined, "t1", ["s2"], "s1")!;
    expect(made.t1).toEqual({ gen: 0, order: ["s2"], hostSeat: "s1" });
    const kept = withOrder({ t1: { gen: 3, tokenHash: "h", order: ["s2"], vacantAt: 5 } }, "t1", ["s3"], undefined)!;
    expect(kept.t1).toEqual({ gen: 3, tokenHash: "h", order: ["s3"], vacantAt: 5 });
  });

  it("returns the same map when nothing changes, and clears an empty order", () => {
    const hosting = { t1: { gen: 1, order: ["s2"] } };
    expect(withOrder(hosting, "t1", ["s2"], undefined)).toBe(hosting);
    expect(withOrder(undefined, "t1", [], undefined)).toBeUndefined();
    expect(withOrder(hosting, "t1", [], undefined)!.t1).toEqual({ gen: 1 });
  });

  it("clears a stale hostSeat when the host holds no seat now, and does not skip the save for it", () => {
    const hosting = { t1: { gen: 1, order: ["s2"], hostSeat: "s1" } };
    expect(withOrder(hosting, "t1", ["s2"], undefined)!.t1).toEqual({ gen: 1, order: ["s2"] });
    expect(withOrder(hosting, "t1", ["s2"], "s1")).toBe(hosting);
    expect(withOrder(hosting, "t1", ["s2"], "s4")!.t1!.hostSeat).toBe("s4");
  });
});

describe("tokenOpensSlot", () => {
  it("uses the original hash until the slot has its own, then only that one", () => {
    expect(tokenOpensSlot(undefined, "orig", "orig")).toBe(true);
    expect(tokenOpensSlot({ gen: 0 }, "orig", "orig")).toBe(true);
    expect(tokenOpensSlot({ gen: 1, tokenHash: "new" }, "orig", "orig")).toBe(false);
    expect(tokenOpensSlot({ gen: 1, tokenHash: "new" }, "orig", "new")).toBe(true);
    expect(tokenOpensSlot(undefined, undefined, "x")).toBe(false);
  });
});

describe("hostStateView", () => {
  it("derives present, offered and vacant from the row, and defaults to present at gen 0", () => {
    expect(hostStateView("t1", undefined)).toEqual({ slot: "t1", gen: 0, state: "present" });
    expect(hostStateView("t1", { gen: 2, vacantAt: 9, hostSeat: "s1" })).toMatchObject({
      state: "vacant",
      gen: 2,
      hostSeat: "s1",
    });
    const offered: HostSlot = {
      gen: 2,
      vacantAt: 9,
      offer: { seat: "s2", until: 50 },
      tried: [{ seat: "s3", why: "no-pack" }],
    };
    expect(hostStateView("t1", offered)).toMatchObject({
      state: "offered",
      offerUntil: 50,
      tried: [{ seat: "s3", why: "no-pack" }],
    });
  });

  it("never carries the token hash", () => {
    expect(JSON.stringify(hostStateView("t1", { gen: 1, tokenHash: "secret" }))).not.toContain("secret");
  });
});

describe("eligibility and successors", () => {
  it("needs a connected, non-watching, not-left seat at the slot's table", () => {
    expect(isEligible(seat("s2"), "t1")).toBe(true);
    expect(isEligible(seat("s2", { connected: false }), "t1")).toBe(false);
    expect(isEligible(seat("s2", { watchOnly: true }), "t1")).toBe(false);
    expect(isEligible(seat("s2", { left: true }), "t1")).toBe(false);
    expect(isEligible(seat("s2", { hosts: true }), "t1")).toBe(false); // one device hosts one slot
    expect(isEligible(seat("s2", { table: "t2" }), "t1")).toBe(false);
    expect(isEligible(seat("s2", { table: "t2" }), "@organizer")).toBe(true);
  });

  it("walks the order, skipping absent, tried and the departing host's own seat", () => {
    const seats = [seat("s1"), seat("s2", { connected: false }), seat("s3"), seat("s4")];
    const row: HostSlot = {
      gen: 0,
      hostSeat: "s1",
      order: ["s1", "s2", "s3", "s4"],
      tried: [{ seat: "s4", why: "x" }],
    };
    expect(successorsOf(row, "t1", seats)).toEqual(["s3"]);
    expect(successorsOf(undefined, "t1", seats)).toEqual([]);
  });

  it("lists every eligible untried seat once the order is exhausted", () => {
    const seats = [seat("s1"), seat("s2"), seat("s3", { left: true }), seat("s4")];
    expect(claimableSeats({ gen: 0, hostSeat: "s1", tried: [{ seat: "s4", why: "x" }] }, "t1", seats)).toEqual(["s2"]);
  });
});

describe("Competitive successors (P15, answer 2A)", () => {
  const reg = (id: string, over: Partial<SeatFacts> = {}) => seat(id, { team: "registration", ...over });
  const res = (id: string, over: Partial<SeatFacts> = {}) => seat(id, { team: "resistance", ...over });
  // A 2v2: the host's seat s1 and its teammate s3 are Registration; s2 and s4 are Resistance.
  const seats = [reg("s1"), res("s2"), reg("s3"), res("s4")];
  const row: HostSlot = { gen: 1, hostSeat: "s1" };

  it("offers the departing host's teammate first when the host named no order", () => {
    expect(teammatesOf(row, "t1", seats)).toEqual(["s3"]);
    expect(successorsOf(row, "t1", seats)).toEqual(["s3"]);
    expect(claimableSeats(row, "t1", seats)).toEqual(["s3", "s2", "s4"]);
    expect(offerOrderOf(row, "t1", seats)).toEqual(["s3", "s2", "s4"]);
  });

  it("keeps an explicit order first, then the teammates", () => {
    const named: HostSlot = { ...row, order: ["s2"] };
    expect(successorsOf(named, "t1", seats)).toEqual(["s2", "s3"]);
    expect(offerOrderOf(named, "t1", seats)).toEqual(["s2", "s3", "s4"]);
  });

  it("moves on to any seated player once the teammate is tried or absent", () => {
    const tried: HostSlot = { ...row, tried: [{ seat: "s3", why: "declined" }] };
    expect(successorsOf(tried, "t1", seats)).toEqual([]);
    expect(claimableSeats(tried, "t1", seats)).toEqual(["s2", "s4"]);
    const away = [reg("s1"), res("s2"), reg("s3", { connected: false }), res("s4")];
    expect(successorsOf(row, "t1", away)).toEqual([]);
  });

  it("has no teammate when the host held no seat (a referee) or a seat on no team", () => {
    expect(teammatesOf({ gen: 1 }, "t1", seats)).toEqual([]);
    expect(teammatesOf({ gen: 1, hostSeat: "s9" }, "t1", seats)).toEqual([]);
    expect(successorsOf({ gen: 1 }, "t1", seats)).toEqual([]);
    expect(claimableSeats({ gen: 1 }, "t1", seats)).toEqual(["s1", "s2", "s3", "s4"]);
  });

  it("changes nothing in a room without teams", () => {
    const plain = [seat("s1"), seat("s2"), seat("s3")];
    expect(successorsOf(row, "t1", plain)).toEqual([]);
    expect(claimableSeats(row, "t1", plain)).toEqual(["s2", "s3"]);
  });

  it("lets the teammate claim when the grace ends, and the other team only once the teammates are used up", () => {
    const vacant: HostSlot = { ...row, vacantAt: 1000 };
    const after = 1000 + 60_000;
    const pending = successorsOf(vacant, "t1", seats);
    expect(claimBasis(vacant, false, ["s3"], after - 1, true, pending)).toEqual({ ok: false, reason: "host-present" });
    expect(claimBasis(vacant, false, ["s3"], after, true, pending)).toEqual({ ok: true, seat: "s3" });
    expect(claimBasis(vacant, false, ["s2"], after, true, pending)).toEqual({ ok: false, reason: "not-eligible" });
    // The teammate declined: nothing pending, so the other team may take over.
    const used: HostSlot = { ...vacant, tried: [{ seat: "s3", why: "declined" }] };
    expect(claimBasis(used, false, ["s2"], after, false, successorsOf(used, "t1", seats))).toEqual({
      ok: true,
      seat: "s2",
    });
  });
});

describe("rankClaims", () => {
  // The room's checksums at its checkpoints (every 10 commands), here up to its last one at 20.
  const sums: Record<number, string> = { 0: "z", 10: "a", 20: "b" };
  const sumAt = (n: number) => sums[n];
  it("drops a diverged sum, then ranks by count, then order, then seat id", () => {
    const ranked = rankClaims(
      [
        { seat: "s4", count: 20, sum: "b" },
        { seat: "s3", count: 20, sum: "b" },
        { seat: "s2", count: 20, sum: "WRONG" },
        { seat: "s5", count: 10, sum: "a" },
      ],
      ["s4", "s3"],
      sumAt,
    );
    expect(ranked.map((c) => c.seat)).toEqual(["s4", "s3", "s5"]);
    expect(
      rankClaims(
        [
          { seat: "s6", count: 20, sum: "b" },
          { seat: "s5", count: 20, sum: "b" },
        ],
        [],
        sumAt,
      ).map((c) => c.seat),
    ).toEqual(["s5", "s6"]);
  });
});

describe("rankClaims past the room's own log", () => {
  const sums: Record<number, string> = { 0: "z", 10: "a", 20: "b" };
  const sumAt = (n: number) => sums[n];
  it("ranks a longer log first when its checkpoint is one the room can prove", () => {
    const ranked = rankClaims(
      [
        { seat: "s2", count: 20, sum: "b" },
        { seat: "s3", count: 27, sum: "b" },
      ],
      ["s2"],
      sumAt,
    );
    expect(ranked.map((c) => c.seat)).toEqual(["s3", "s2"]);
  });

  it("drops a longer log whose checkpoint the room has no checksum for, or whose sum disagrees", () => {
    const ranked = rankClaims(
      [
        { seat: "s2", count: 35, sum: "c" },
        { seat: "s3", count: 27, sum: "WRONG" },
        { seat: "s4", count: 12, sum: "a" },
      ],
      [],
      sumAt,
    );
    expect(ranked.map((c) => c.seat)).toEqual(["s4"]);
  });
});

describe("rankClaims with a proof at the room's checkpoint", () => {
  // The room holds 18 commands: its last checkpoint is 10.
  const sums: Record<number, string> = { 0: "z", 10: "a" };
  const sumAt = (n: number) => sums[n];
  it("ranks a longer log whose own checkpoint the room lacks by its full count when it proves the room's", () => {
    const ranked = rankClaims(
      [
        { seat: "b", count: 18, sum: "a" },
        { seat: "a", count: 25, sum: "x20", proof: { at: 10, sum: "a" } },
      ],
      ["b", "a"],
      sumAt,
      10,
    );
    expect(ranked.map((c) => c.seat)).toEqual(["a", "b"]);
  });

  it("drops a wrong proof, a proof at another checkpoint, and a claim without one", () => {
    const ranked = rankClaims(
      [
        { seat: "b", count: 18, sum: "a" },
        { seat: "w", count: 25, sum: "x20", proof: { at: 10, sum: "WRONG" } },
        { seat: "o", count: 25, sum: "x20", proof: { at: 0, sum: "z" } },
        { seat: "n", count: 25, sum: "x20" },
        { seat: "s", count: 9, sum: "x0", proof: { at: 10, sum: "a" } },
      ],
      [],
      sumAt,
      10,
    );
    expect(ranked.map((c) => c.seat)).toEqual(["b"]);
  });
});

describe("rootSlotOf", () => {
  it("is the organizer slot for Epic and the one table otherwise", () => {
    expect(rootSlotOf(true)).toBe("@organizer");
    expect(rootSlotOf(false)).toBe("t1");
  });
});

describe("vacancy (P7)", () => {
  it("claimBasis waits out the grace, then the successor order, then opens the take-over", () => {
    const row: HostSlot = { gen: 0, vacantAt: 1_000 };
    expect(claimBasis(row, false, ["s2"], 60_999)).toEqual({ ok: false, reason: "host-present" });
    expect(claimBasis(row, false, ["s2"], 61_000, true)).toEqual({ ok: false, reason: "not-eligible" });
    expect(claimBasis(row, false, ["s2"], 61_000)).toEqual({ ok: true, seat: "s2" });
    // Never marked vacant (a room that woke with no host): claimable as before.
    expect(claimBasis({ gen: 0 }, false, ["s2"], 5)).toEqual({ ok: true, seat: "s2" });
  });

  it("hostingDueAt is the earliest of the offer, the reattach window and the end of the grace", () => {
    expect(hostingDueAt(undefined, 0)).toBeUndefined();
    expect(hostingDueAt({ gen: 0, vacantAt: 1_000 }, 2_000)).toBe(61_000);
    expect(hostingDueAt({ gen: 0, vacantAt: 1_000 }, 61_000)).toBeUndefined();
    expect(hostingDueAt({ gen: 0, vacantAt: 1_000, offer: { seat: "s2", until: 80_000 } }, 61_000)).toBe(80_000);
    expect(
      hostingDueAt({ gen: 1, reattachUntil: 30_000, offer: { seat: "s2", until: 20_000, planned: true } }, 0),
    ).toBe(20_000);
  });

  it("withHostPresent clears the vacancy but keeps a planned offer; withVacant and withTried keep the rest", () => {
    const present = withHostPresent(
      { t1: { gen: 2, vacantAt: 5, reattachUntil: 9, tried: [{ seat: "s2", why: "x" }], order: ["s2"] } },
      "t1",
    );
    expect(present!.t1).toEqual({ gen: 2, order: ["s2"] });
    const planned = { t1: { gen: 0, offer: { seat: "s2", until: 9, planned: true as const } } };
    expect(withHostPresent(planned, "t1")).toBe(planned);
    expect(withVacant({ t1: { gen: 1, reattachUntil: 3, order: ["s2"] } }, "t1", 7).t1).toEqual({
      gen: 1,
      order: ["s2"],
      vacantAt: 7,
    });
    const once = withTried({ t1: { gen: 0 } }, "t1", { seat: "s2", why: "a" });
    expect(withTried(once, "t1", { seat: "s2", why: "b" }).t1!.tried).toEqual([{ seat: "s2", why: "a" }]);
  });

  it("lastCheckpointOf is the last checksum key at or below the count", () => {
    expect(lastCheckpointOf({ "0": "a", "10": "b", "20": "c" }, 15)).toBe(10);
    expect(lastCheckpointOf({ "0": "a" }, 3)).toBe(0);
  });
});
