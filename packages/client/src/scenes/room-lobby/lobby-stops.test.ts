import { describe, expect, it } from "vitest";
import type { FocusStop } from "../focus-route.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { isSeatStop } from "../../components/room-lobby/room-lobby.stops.js";
import { seatControlBelow } from "./lobby-stops.js";

const stop = (x: number, y: number, width = 60, height = 30): FocusStop => ({
  rect: { x, y, width, height },
  activate: () => {},
});

/** The host's lobby as the screenshot drew it: the count's buttons, then seat 1 (Take, Give to, Set deck), then seat 2. */
function lobby(without: readonly string[] = []): { order: string[]; stops: Map<string, FocusStop> } {
  const all: [string, FocusStop][] = [
    [LOBBY_STOP.setup, stop(20, 130, 700, 28)],
    [LOBBY_STOP.seatsLess, stop(20, 162, 34, 30)],
    [LOBBY_STOP.seatsMore, stop(675, 162, 34, 30)],
    [LOBBY_STOP.seat("s1"), stop(640, 210, 62, 28)],
    [LOBBY_STOP.give("s1"), stop(640, 240, 62, 28)],
    [LOBBY_STOP.deck("s1"), stop(28, 271, 672, 26)],
    [LOBBY_STOP.seat("s2"), stop(640, 315, 62, 28)],
    [LOBBY_STOP.deck("s2"), stop(28, 375, 672, 26)],
  ];
  const kept = all.filter(([key]) => !without.includes(key));
  return { order: kept.map(([key]) => key), stops: new Map(kept) };
}

describe("seatControlBelow", () => {
  it("is the first seat's Take for either count button", () => {
    const { order, stops } = lobby();
    for (const from of [LOBBY_STOP.seatsLess, LOBBY_STOP.seatsMore])
      expect(seatControlBelow(order, stops, stops.get(from)!)).toBe("seat:s1");
  });

  it("falls to the first seat's next control when it has no Take, and skips a covered (dropped) one", () => {
    const noTake = lobby([LOBBY_STOP.seat("s1")]);
    expect(seatControlBelow(noTake.order, noTake.stops, noTake.stops.get(LOBBY_STOP.seatsLess)!)).toBe("give:s1");
    const firstGone = lobby([LOBBY_STOP.seat("s1"), LOBBY_STOP.give("s1"), LOBBY_STOP.deck("s1")]);
    expect(seatControlBelow(firstGone.order, firstGone.stops, firstGone.stops.get(LOBBY_STOP.seatsLess)!)).toBe(
      "seat:s2",
    );
  });

  it("is null with no seat control below, even with the count buttons dropped from the order", () => {
    const none = lobby([
      LOBBY_STOP.seat("s1"),
      LOBBY_STOP.give("s1"),
      LOBBY_STOP.deck("s1"),
      LOBBY_STOP.seat("s2"),
      LOBBY_STOP.deck("s2"),
    ]);
    expect(seatControlBelow(none.order, none.stops, none.stops.get(LOBBY_STOP.seatsLess)!)).toBeNull();
    const dropped = lobby([LOBBY_STOP.seatsMore]);
    expect(seatControlBelow(dropped.order, dropped.stops, dropped.stops.get(LOBBY_STOP.seatsLess)!)).toBe("seat:s1");
  });
});

describe("seat-scoped stops, from the shared builders", () => {
  it("covers every seat family and nothing else", () => {
    for (const key of [
      LOBBY_STOP.seat("s1"),
      LOBBY_STOP.play("s1"),
      LOBBY_STOP.give("s1"),
      LOBBY_STOP.giveTo("s1", "p1"),
      LOBBY_STOP.deck("s1"),
      LOBBY_STOP.approve("s1", "p1"),
      LOBBY_STOP.deny("s1", "p1"),
      LOBBY_STOP.seatModStore("s1", "gwenpool"),
    ])
      expect(isSeatStop(key), key).toBe(true);
    for (const key of [
      LOBBY_STOP.setup,
      LOBBY_STOP.seatsLess,
      LOBBY_STOP.seatsMore,
      LOBBY_STOP.modStore("gwenpool"),
      LOBBY_STOP.tab("seats"),
      LOBBY_STOP.start,
      LOBBY_STOP.chatField,
    ])
      expect(isSeatStop(key), key).toBe(false);
  });

  it("goes to a request's Approve when it sits above the seat's Take, and to a mod-store link when it is topmost", () => {
    const withRequest = new Map<string, FocusStop>([
      [LOBBY_STOP.seatsLess, stop(20, 162, 34, 30)],
      [LOBBY_STOP.seatsMore, stop(675, 162, 34, 30)],
      [LOBBY_STOP.seat("s1"), stop(640, 260, 62, 28)],
      [LOBBY_STOP.approve("s1", "p1"), stop(500, 210, 62, 28)],
      [LOBBY_STOP.deny("s1", "p1"), stop(570, 210, 62, 28)],
      [LOBBY_STOP.deck("s1"), stop(28, 300, 672, 26)],
    ]);
    const from = withRequest.get(LOBBY_STOP.seatsLess)!;
    expect(seatControlBelow([...withRequest.keys()], withRequest, from)).toBe("approve:s1:p1");
    const withMod = new Map<string, FocusStop>([
      [LOBBY_STOP.seatsLess, stop(20, 162, 34, 30)],
      [LOBBY_STOP.seatsMore, stop(675, 162, 34, 30)],
      [LOBBY_STOP.seatModStore("s1", "gwenpool"), stop(100, 200, 200, 28)],
      [LOBBY_STOP.seat("s1"), stop(640, 260, 62, 28)],
      // The settings' own link is far to the right and not a seat control, even though it is lower than the count.
      [LOBBY_STOP.modStore("gwenpool"), stop(900, 170, 100, 28)],
    ]);
    expect(seatControlBelow([...withMod.keys()], withMod, withMod.get(LOBBY_STOP.seatsLess)!)).toBe(
      "modstore:s1:gwenpool",
    );
  });
});
