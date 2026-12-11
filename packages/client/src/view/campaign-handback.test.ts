import { describe, expect, it } from "vitest";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";
import {
  announceHandBack,
  createHandBack,
  HANDBACK_UNSEEN_MS,
  nextSeatOf,
  onHandBack,
  ownGenOf,
} from "./campaign-handback.js";

const seat = (id: string, over: Partial<RoomSeat> = {}): RoomSeat =>
  ({ id, label: "", holder: `p-${id}`, holderName: id, holderConnected: true, mine: false, ...over }) as RoomSeat;

/** A room as device `me` sees it, hosting at `gen` as `hostSeat`; `slotState` is the slot's state. */
const roomFor = (
  me: string,
  over: { gen?: number; hostSeat?: string; slotState?: string; order?: readonly string[]; roomId?: string } = {},
  seats = ["s1", "s2", "s3"],
): RoomState =>
  ({
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    succession: true,
    roomId: over.roomId ?? "room-a",
    settings: { campaign: { runId: "run1" } },
    seats: seats.map((id) => seat(id, { mine: id === me })),
    hostSlots: {
      t1: {
        state: over.slotState ?? "present",
        gen: over.gen ?? 4,
        hostSeat: over.hostSeat ?? me,
        tried: [],
        order: over.order ?? [],
      },
    },
  }) as unknown as RoomState;

describe("choosing the next seat", () => {
  it("starts after this device's own place in the order and goes round, skipping tried seats", () => {
    const room = roomFor("s2", { order: ["s1", "s2", "s3"] });
    expect(nextSeatOf(room, new Set())).toBe("s3");
    expect(nextSeatOf(room, new Set(["s3"]))).toBe("s1");
    expect(nextSeatOf(room, new Set(["s3", "s1"]))).toBeNull();
  });

  it("uses the room's successor order before the other seats, and never an absent or own seat", () => {
    const base = roomFor("s1", { order: ["s3"] }, ["s1", "s2", "s3"]);
    const room = {
      ...base,
      seats: [base.seats[0]!, base.seats[1]!, seat("s3", { holderConnected: false })],
    } as RoomState;
    expect(nextSeatOf(room, new Set())).toBe("s2");
    expect(nextSeatOf(roomFor("s1", {}, ["s1"]), new Set())).toBeNull();
  });

  it("reads the generation from the slot only while its host seat is this device's", () => {
    expect(ownGenOf(roomFor("s1", { gen: 7 }))).toBe(7);
    expect(ownGenOf(roomFor("s1", { gen: 7, hostSeat: "s2" }))).toBeNull();
  });
});

describe("the hand-back's bookkeeping (#1445)", () => {
  it("offers the table once per room, run and generation: a stale or repeated refusal does nothing", () => {
    const h = createHandBack();
    expect(h.refused(roomFor("s1"), "run1", 0)).toEqual({ kind: "handoff", slot: "t1", to: "s2" });
    expect(h.refused(roomFor("s1"), "run1", 1)).toEqual({ kind: "skip" });
    // A refusal that arrives after the table moved on (another generation hosted by someone else) is not this device's.
    expect(createHandBack().refused(roomFor("s1", { hostSeat: "s2" }), "run1", 0)).toEqual({ kind: "skip" });
    expect(createHandBack().refused({ ...roomFor("s1"), role: "guest" } as RoomState, "run1", 0)).toEqual({
      kind: "skip",
    });
  });

  it("keeps rooms apart: the same generation in another room is still acted on", () => {
    const h = createHandBack();
    expect(h.refused(roomFor("s1"), "run1", 0)).toMatchObject({ kind: "handoff" });
    expect(h.refused(roomFor("s1", { roomId: "room-b" }), "run1", 0)).toMatchObject({ kind: "handoff" });
  });

  it("a device handed the table again at a new generation tries once more, to seats it has not tried", () => {
    const h = createHandBack();
    expect(h.refused(roomFor("s1", { gen: 4 }), "run1", 0)).toEqual({ kind: "handoff", slot: "t1", to: "s2" });
    expect(h.refused(roomFor("s1", { gen: 6 }), "run1", 1)).toEqual({ kind: "handoff", slot: "t1", to: "s3" });
    // Everybody offered: the device stays host.
    expect(h.refused(roomFor("s1", { gen: 8 }), "run1", 2)).toEqual({ kind: "stay" });
  });

  it("an offer that is declined (seen, then back to present) moves on to the next seat, then stays", () => {
    const h = createHandBack();
    h.refused(roomFor("s1"), "run1", 0);
    expect(h.observe(roomFor("s1", { slotState: "handing-over" }), 10)).toBeNull();
    expect(h.observe(roomFor("s1", { slotState: "present" }), 20)).toEqual({ kind: "handoff", slot: "t1", to: "s3" });
    expect(h.observe(roomFor("s1", { slotState: "handing-over" }), 30)).toBeNull();
    expect(h.observe(roomFor("s1", { slotState: "present" }), 40)).toEqual({ kind: "stay" });
    expect(h.observe(roomFor("s1", { slotState: "present" }), 50)).toBeNull();
  });

  it("an offer the room never showed counts as refused after its window, and not before", () => {
    const h = createHandBack();
    h.refused(roomFor("s1"), "run1", 0);
    // The window starts at the first look in a connected room, not at the command (a slow link must not skip a seat).
    expect(h.observe(roomFor("s1"), 5000)).toBeNull();
    expect(h.observe(roomFor("s1"), 5000 + HANDBACK_UNSEEN_MS - 1)).toBeNull();
    expect(h.observe(roomFor("s1"), 5000 + HANDBACK_UNSEEN_MS)).toEqual({ kind: "handoff", slot: "t1", to: "s3" });
    expect(h.waiting()).toBe(true);
  });

  it("a dropped connection keeps the offer: B declines during the drop and A, back as host at the same generation, offers the next seat", () => {
    const h = createHandBack();
    h.refused(roomFor("s1"), "run1", 0);
    expect(h.observe(roomFor("s1", { slotState: "handing-over" }), 10)).toBeNull();
    const dropped = { ...roomFor("s1"), connection: "reconnecting", hostSlots: {} } as unknown as RoomState;
    expect(h.observe(dropped, 20)).toBeNull();
    expect(h.waiting()).toBe(true);
    // B declined while A was away; A is back as host at the same generation with the slot present again.
    expect(h.observe(roomFor("s1", { slotState: "present" }), 30)).toEqual({ kind: "handoff", slot: "t1", to: "s3" });
  });

  it("a device back as a guest, or a room that ended, drops the offer", () => {
    const h = createHandBack();
    h.refused(roomFor("s1"), "run1", 0);
    expect(h.observe({ ...roomFor("s1"), role: "guest" } as RoomState, 10)).toBeNull();
    expect(h.waiting()).toBe(false);
    h.reset();
    h.refused(roomFor("s1"), "run1", 0);
    expect(h.observe({ ...roomFor("s1"), role: "none" } as RoomState, 10)).toBeNull();
    expect(h.waiting()).toBe(false);
  });

  it("an accepted offer (the slot has a new host) ends the wait without offering anything", () => {
    const h = createHandBack();
    h.refused(roomFor("s1"), "run1", 0);
    expect(h.observe(roomFor("s1", { gen: 5, hostSeat: "s2" }), 10)).toBeNull();
    expect(h.observe(roomFor("s1"), 99_999)).toBeNull();
  });

  it("A, B and C that cannot promote do not ping-pong: C is tried, and the last device stays", () => {
    const seats = ["sA", "sB", "sC"];
    const order = ["sA", "sB", "sC"];
    const devices = { sA: createHandBack(), sB: createHandBack(), sC: createHandBack() };
    const say = (me: keyof typeof devices, gen: number) =>
      devices[me].refused(roomFor(me, { gen, order }, seats), "run1", 0);
    // A hands to B, B (after its own place) to C, C round to A.
    expect(say("sA", 1)).toEqual({ kind: "handoff", slot: "t1", to: "sB" });
    expect(say("sB", 2)).toEqual({ kind: "handoff", slot: "t1", to: "sC" });
    expect(say("sC", 3)).toEqual({ kind: "handoff", slot: "t1", to: "sA" });
    // A is handed the table again: B was its offer, so C is next; B and C then have only each other left, and so on until
    // every device has offered every seat once and the last one stays.
    expect(say("sA", 4)).toEqual({ kind: "handoff", slot: "t1", to: "sC" });
    expect(say("sC", 5)).toEqual({ kind: "handoff", slot: "t1", to: "sB" });
    expect(say("sB", 6)).toEqual({ kind: "handoff", slot: "t1", to: "sA" });
    expect(say("sA", 7)).toEqual({ kind: "stay" });
  });

  it("forgets everything when the room ends", () => {
    const h = createHandBack();
    h.refused(roomFor("s1"), "run1", 0);
    h.reset();
    expect(h.refused(roomFor("s1"), "run1", 0)).toMatchObject({ kind: "handoff", to: "s2" });
  });

  it("carries its events to the table's note", () => {
    const seen: string[] = [];
    const stop = onHandBack((kind) => seen.push(kind));
    announceHandBack("offered");
    announceHandBack("clear");
    stop();
    announceHandBack("stay");
    expect(seen).toEqual(["offered", "clear"]);
  });
});
