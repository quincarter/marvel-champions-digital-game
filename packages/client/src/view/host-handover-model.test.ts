import { describe, expect, it } from "vitest";
import { NO_ROOM, type HostSlotView, type RoomSeat, type RoomState } from "../live/room-state.js";
import {
  canArrangeHosts,
  coHostChange,
  CO_HOST_PENDING_MS,
  shownCoHostOrder,
  competitiveHostNotice,
  hostBannerView,
  hostCandidates,
  hostChangedText,
  mayClaim,
  presentOrder,
  takingOverNotice,
  toggleCoHost,
  triedLine,
  whyWords,
} from "./host-handover-model.js";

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
  gen: 1,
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
    seats: [
      seat("s1", { mine: true }),
      seat("s2"),
      seat("s3", { holderConnected: false }),
      seat("s4", { holder: null }),
    ],
    participants: [{ id: "p-s2", name: "Ana", role: "watcher", me: false, buildMatches: true }],
    ...over,
  } as RoomState;
}

describe("co-host and hand-over candidates", () => {
  it("lists other seated players who are connected, never my seat, an absent one or an empty one", () => {
    expect(hostCandidates(room())).toEqual([{ seat: "s2", name: "Name s2" }]);
  });

  it("arranges hosts only for a connected host of a room with succession", () => {
    expect(canArrangeHosts(room({ role: "host" }))).toBe(true);
    expect(canArrangeHosts(room())).toBe(false);
    expect(canArrangeHosts(room({ role: "host", succession: false }))).toBe(false);
  });

  it("toggles seats in and out of the order and stops at three", () => {
    expect(toggleCoHost([], "a")).toEqual(["a"]);
    expect(toggleCoHost(["a", "b"], "a")).toEqual(["b"]);
    expect(toggleCoHost(["a", "b", "c"], "d")).toEqual(["a", "b", "c"]);
  });

  it("numbers only the seats that are candidates, without dropping the others from the order", () => {
    expect(presentOrder(["s2", "gone"], [{ seat: "s2", name: "x" }])).toEqual(["s2"]);
  });
});

describe("the reasons a successor was skipped", () => {
  it("puts known codes in words and an unknown one in a plain line", () => {
    expect(whyWords("mods")).toBe("is missing a pack");
    expect(whyWords("mods-mismatch")).toBe("is missing a pack");
    expect(whyWords("zzz")).toBe("could not take over");
  });

  it("names the seat's holder, and the departed host's no-show names no one", () => {
    expect(triedLine(room(), { seat: "s2", why: "timeout" })).toBe("Name s2: did not answer in time");
    expect(triedLine(room(), { seat: "s2", why: "no-show" })).toBe("the host did not come back");
  });
});

describe("the hand-over line", () => {
  it("is absent without succession or while the host is present", () => {
    expect(hostBannerView(room({ succession: false }), null, 0)).toBeNull();
    expect(hostBannerView(room({ hostSlots: { t1: slot() } }), null, 0)).toBeNull();
  });

  it("says Handing over for everyone, the host too", () => {
    const view = hostBannerView(room({ role: "host", hostSlots: { t1: slot({ state: "handing-over" }) } }), null, 0);
    expect(view?.kind).toBe("handing-over");
    expect(view?.heading).toBe("Handing over hosting…");
  });

  it("says the host left with the claim time, the tried reasons and whether this device may claim", () => {
    const hostSlots = { t1: slot({ state: "vacant", claimsFrom: 5000, tried: [{ seat: "s2", why: "build" }] }) };
    const view = hostBannerView(room({ hostSlots }), null, 1000)!;
    expect(view).toMatchObject({ kind: "vacant", heading: "The host left.", claimsFrom: 5000, mayClaim: true });
    expect(view.reasons).toEqual(["Name s2: plays another version of the game"]);
  });

  it("holds the claim back while an earlier successor is still to be offered, unless this seat was offered", () => {
    const hostSlots = { t1: slot({ state: "vacant", claimsFrom: 0, successorsPending: true }) };
    expect(mayClaim(room({ hostSlots }))).toBe(false);
    const offer = { slot: "t1", gen: 1, count: 1, epoch: 0, gid: "g", collect: false, until: 9 };
    expect(mayClaim(room({ hostSlots, hostOffer: offer }))).toBe(true);
  });

  it("does not let a watcher without a seat claim", () => {
    const hostSlots = { t1: slot({ state: "vacant", claimsFrom: 0 }) };
    expect(mayClaim(room({ hostSlots, seats: [seat("s2")] }))).toBe(false);
  });

  it("shows an offer aimed at this device first, with the slot and generation Decline names", () => {
    const offer = { slot: "t1", gen: 3, count: 1, epoch: 0, gid: "g", collect: false, until: 9 };
    const view = hostBannerView(room({ hostOffer: offer, hostSlots: { t1: slot({ state: "offered" }) } }), null, 0)!;
    expect(view.kind).toBe("offer");
    expect(view.heading).toBe("Take over hosting?");
    expect(view.offer).toEqual({ slot: "t1", gen: 3 });
    expect(takingOverNotice(room({ hostOffer: offer }))).toBe("Taking over…");
    expect(takingOverNotice(room())).toBeNull();
  });

  it("shows the change note until it expires", () => {
    const note = { text: "Ana is hosting now.", until: 100 };
    expect(hostBannerView(room({ hostSlots: { t1: slot() } }), note, 50)?.heading).toBe("Ana is hosting now.");
    expect(hostBannerView(room({ hostSlots: { t1: slot() } }), note, 100)).toBeNull();
  });

  it("words the change for me or for another host by participant name", () => {
    expect(hostChangedText(room(), { host: "x", mine: true })).toBe("You're hosting now.");
    expect(hostChangedText(room(), { host: "p-s2", hostSeat: "s2", mine: false })).toBe("Ana is hosting now.");
    expect(hostChangedText(room(), { host: "gone", hostSeat: "s2", mine: false })).toBe("Name s2 is hosting now.");
  });
});

describe("Competitive rooms (answer 2A)", () => {
  const comp = (over: Partial<RoomState> = {}): RoomState =>
    room({
      mode: "competitive",
      seats: [
        seat("s1", { team: "registration" }),
        seat("s2", { team: "resistance", mine: true }),
        seat("s3", { team: "registration" }),
        seat("s4", { team: "resistance" }),
      ],
      participants: [{ id: "p-s3", name: "Ana", role: "watcher", me: false, buildMatches: true, seats: [] }],
      ...over,
    });

  it("tells both teams who hosts now and for which team", () => {
    const text = hostChangedText(comp(), { host: "p-s3", hostSeat: "s3", mine: false });
    expect(text).toBe("Ana (Registration) is hosting now.");
    // A host change that names no seat still finds the holder's team.
    expect(hostChangedText(comp(), { host: "p-s3", mine: false })).toBe("Ana (Registration) is hosting now.");
    // The other team's device reads the same line.
    expect(
      hostChangedText(comp({ seats: comp().seats.map((s) => ({ ...s, mine: s.id === "s4" })) }), {
        host: "p-s3",
        hostSeat: "s3",
        mine: false,
      }),
    ).toBe("Ana (Registration) is hosting now.");
  });

  it("names the departing host's team as the one taking over while its teammates are asked first", () => {
    const offered = comp({ hostSlots: { t1: slot({ state: "offered", hostSeat: "s1", nextSeat: "s3" }) } });
    const view = hostBannerView(offered, null, 0)!;
    expect(view.heading).toBe("The host left.");
    expect(view.detail).toBe("Registration is taking over…");
    const vacant = comp({
      hostSlots: {
        t1: slot({ state: "vacant", hostSeat: "s1", claimsFrom: 500, successorsPending: true, nextSeat: "s3" }),
      },
    });
    expect(hostBannerView(vacant, null, 0)!.detail).toBe("Registration is taking over…");
    expect(competitiveHostNotice(vacant)).toBe("The host left. Registration is taking over…");
  });

  it("names the team of the seat the offer is going to, not the departing host's, when an order points at the other team", () => {
    const toOther = comp({ hostSlots: { t1: slot({ state: "offered", hostSeat: "s1", nextSeat: "s4" }) } });
    expect(hostBannerView(toOther, null, 0)!.detail).toBe("Resistance is taking over…");
    expect(competitiveHostNotice(toOther)).toBe("The host left. Resistance is taking over…");
  });

  it("uses the plain line in collect mode (no single seat is next)", () => {
    const collect = comp({ hostSlots: { t1: slot({ state: "offered", hostSeat: "s1" }) } });
    expect(hostBannerView(collect, null, 0)!.detail).toBe("Finding a new host…");
    expect(competitiveHostNotice(collect)).toBe("The host left.");
  });

  it("falls back to the plain take-over line when nobody on the host's team is left, or the host held no seat", () => {
    const open = comp({
      hostSlots: { t1: slot({ state: "vacant", hostSeat: "s1", claimsFrom: 0, successorsPending: false }) },
    });
    expect(hostBannerView(open, null, 1)!.detail).toBe("Nobody is hosting. Anyone seated can take over.");
    expect(competitiveHostNotice(open)).toBe("The host left.");
    const referee = comp({ hostSlots: { t1: slot({ state: "offered" }) } });
    expect(hostBannerView(referee, null, 0)!.detail).toBe("Finding a new host…");
  });

  it("adds nothing outside a Competitive room", () => {
    const std = room({ hostSlots: { t1: slot({ state: "offered", hostSeat: "s1" }) } });
    expect(competitiveHostNotice(std)).toBeNull();
    expect(hostBannerView(std, null, 0)!.detail).toBe("Finding a new host…");
    expect(hostChangedText(std, { host: "p-s2", mine: false })).toBe("Ana is hosting now.");
    expect(competitiveHostNotice(comp())).toBeNull();
  });
});

describe("the co-host order shown and sent", () => {
  const withOrder = (order: string[]) => room({ role: "host", hostSlots: { t1: slot({ order }) } });

  it("shows the room's order, or the one just sent until the room answers or the pending time passes", () => {
    const r = withOrder(["s2"]);
    expect(shownCoHostOrder(r, null, 0)).toEqual(["s2"]);
    const sent = { from: ["s2"], order: [], until: 100 };
    expect(shownCoHostOrder(r, sent, 50)).toEqual([]);
    expect(shownCoHostOrder(r, sent, 100)).toEqual(["s2"]);
    expect(shownCoHostOrder(withOrder(["s9"]), sent, 50)).toEqual(["s9"]);
  });

  it("toggles from what the room holds and says what to send and keep", () => {
    const r = withOrder(["gone"]);
    const change = coHostChange(r, null, "s2", 10)!;
    expect(change.order).toEqual(["gone", "s2"]);
    expect(change.sent).toEqual({ from: ["gone"], order: ["gone", "s2"], until: 10 + CO_HOST_PENDING_MS });
  });

  it("changes nothing when the order is full and the seat is not in it", () => {
    expect(coHostChange(withOrder(["a", "b", "c"]), null, "s2", 0)).toBeNull();
  });
});
