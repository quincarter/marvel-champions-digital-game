import { describe, expect, it } from "vitest";
import { NO_ROOM, type HostSlotView, type RoomSeat, type RoomState } from "../live/room-state.js";
import { hostNoticeOf } from "./host-notice-model.js";

const seat = (id: string, over: Partial<RoomSeat> = {}): RoomSeat =>
  ({
    id,
    label: "",
    holder: `p-${id}`,
    holderName: `Name ${id}`,
    holderConnected: true,
    mine: false,
    ...over,
  }) as RoomSeat;
const slot = (over: Partial<HostSlotView> = {}): HostSlotView => ({
  state: "present",
  gen: 4,
  tried: [],
  order: [],
  ...over,
});

function room(over: Partial<RoomState> = {}): RoomState {
  return {
    ...NO_ROOM,
    role: "guest",
    connection: "connected",
    succession: true,
    seats: [seat("s1", { mine: true }), seat("s2")],
    ...over,
  } as RoomState;
}

describe("the table's host notice", () => {
  it("is absent without succession, and while the host is present with nothing to say", () => {
    expect(hostNoticeOf(room({ succession: false }), null, 0)).toBeNull();
    expect(hostNoticeOf(room({ hostSlots: { t1: slot() } }), null, 0)).toBeNull();
  });

  it("offers Host this game on a vacant slot a seated device may claim, naming the generation", () => {
    const notice = hostNoticeOf(room({ hostSlots: { t1: slot({ state: "vacant", claimsFrom: 5000 }) } }), null, 1000)!;
    expect(notice.model).toMatchObject({
      kind: "vacant",
      heading: "The host left.",
      claimsFrom: 5000,
      claim: "Host this game",
      decline: null,
    });
    expect(notice.claim).toEqual({ slot: "t1", gen: 4 });
  });

  it("offers no claim to a watcher with no seat", () => {
    const watcher = room({ seats: [seat("s2")], hostSlots: { t1: slot({ state: "vacant", claimsFrom: 0 }) } });
    const notice = hostNoticeOf(watcher, null, 1)!;
    expect(notice.model.claim).toBeNull();
    expect(notice.claim).toBeNull();
  });

  it("reads an offer to this device as Taking over, with Decline naming the offer", () => {
    const offer = { slot: "t1", gen: 7, count: 1, epoch: 0, gid: "g", collect: false, until: 9 };
    const notice = hostNoticeOf(room({ hostOffer: offer, hostSlots: { t1: slot({ state: "offered" }) } }), null, 0)!;
    expect(notice.model).toMatchObject({
      kind: "offer",
      heading: "Take over hosting?",
      detail: "Taking over…",
      decline: "Decline",
    });
    expect(notice.decline).toEqual({ slot: "t1", gen: 7 });
  });

  it("says Handing over for everyone and the kept note after a change", () => {
    const handing = hostNoticeOf(room({ role: "host", hostSlots: { t1: slot({ state: "handing-over" }) } }), null, 0)!;
    expect(handing.model.heading).toBe("Handing over hosting…");
    const changed = hostNoticeOf(room({ hostSlots: { t1: slot() } }), { text: "Ana is hosting now.", until: 10 }, 5)!;
    expect(changed.model).toMatchObject({ kind: "changed", heading: "Ana is hosting now." });
    expect(hostNoticeOf(room({ hostSlots: { t1: slot() } }), { text: "x", until: 10 }, 10)).toBeNull();
  });

  it("puts the team in the one line in a Competitive room", () => {
    const seats = [seat("s1", { mine: true, team: "registration" }), seat("s2", { team: "resistance" })] as RoomSeat[];
    const hostSlots = { t1: slot({ state: "offered", nextSeat: "s2" }) };
    const notice = hostNoticeOf(room({ mode: "competitive", seats, hostSlots }), null, 0)!;
    expect(notice.model.heading).toMatch(/^The host left\. .+ is taking over…$/);
    expect(notice.model.detail).toBeNull();
  });
});
