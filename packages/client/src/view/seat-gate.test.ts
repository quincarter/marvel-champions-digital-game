import { describe, expect, it } from "vitest";
import type { GameEvent, PlayerId } from "@mc/engine";
import { NO_ROOM, NO_SEAT_MOVE, type RoomSeat, type RoomState } from "../live/room-state.js";
import { optionNoticesOf } from "./option-notice.js";
import { heldElsewhere, narrationViewer, seatsHere, tableScenePlaysHere } from "./seat-gate.js";

const seat = (over: Partial<RoomSeat> = {}): RoomSeat => ({
  id: "s1",
  label: "Spider-Man (Justice) - Core Set deck",
  holder: "h",
  holderName: "Mara",
  holderConnected: true,
  mismatch: false,
  mine: false,
  player: "p1",
  takenOver: false,
  away: false,
  requests: [],
  requestedByMe: false,
  deck: null,
  deckProblem: null,
  ...over,
});
const p = (id: string): PlayerId => id as PlayerId;

// A host (Spider-Man, p1) and two guests: Ava (Captain Marvel, p2, this device) and Bea (Iron Man, p3).
const guestRoom: RoomState = {
  ...NO_ROOM,
  role: "guest",
  connection: "connected",
  seats: [
    seat(),
    seat({ id: "s2", player: "p2", holder: "g1", holderName: "Ava", mine: true }),
    seat({ id: "s3", player: "p3", holder: "g2", holderName: "Bea" }),
  ],
};

describe("heldElsewhere through a reconnect (#886)", () => {
  // The welcome has come and the lobby not yet: the seat is still under the last connection's id, which is gone.
  const gap = (settling: readonly string[]): RoomState => ({
    ...guestRoom,
    seats: guestRoom.seats.map((s) => (s.id === "s2" ? { ...s, mine: false, away: true } : s)),
    seatMove: { ...NO_SEAT_MOVE, settling },
  });

  it("keeps the decision here until the room has shown what became of the seat", () => {
    expect(heldElsewhere(gap(["s2"]), "p2", true)).toBe(false);
    expect(heldElsewhere(gap([]), "p2", true)).toBe(true);
  });

  it("gives this device nobody else's, nor its own once the host plays it", () => {
    expect(heldElsewhere(gap(["s2"]), "p3", true)).toBe(true);
    const room = gap(["s2"]);
    const taken = { ...room, seats: room.seats.map((s) => (s.id === "s2" ? { ...s, takenOver: true } : s)) };
    expect(heldElsewhere(taken, "p2", true)).toBe(true);
  });
});

describe("narrationViewer (#1017)", () => {
  it("reads another seat's decision through this device's own hero, not as 'you'", () => {
    expect(narrationViewer(guestRoom, p("p1"), true)).toBe("p2");
    expect(narrationViewer(guestRoom, p("p3"), true)).toBe("p2");
  });

  it("keeps the perspective when the hero on screen is this device's own", () => {
    expect(narrationViewer(guestRoom, p("p2"), true)).toBe("p2");
  });

  it("reads a guest's decision on the host's screen through the host's own hero", () => {
    const hostRoom: RoomState = {
      ...guestRoom,
      role: "host",
      seats: guestRoom.seats.map((s) => ({ ...s, mine: s.id === "s1" })),
    };
    expect(narrationViewer(hostRoom, p("p2"), false)).toBe("p1");
  });

  it("changes nothing in single player", () => {
    expect(narrationViewer(null, p("p1"), false)).toBe("p1");
    expect(narrationViewer(guestRoom, null, true)).toBeNull();
  });
});

describe("whose option notices a co-op room shows (#1655)", () => {
  // The room's seats carry no team, as in every room that is not Competitive.
  const lost = (chooserId: string): GameEvent => ({
    type: "noOptionAvailable",
    unavailable: { chooserId: p(chooserId), sourceInstanceId: null, abilityId: null, options: [] },
  });
  const shown = (chooserId: string) =>
    optionNoticesOf(
      [lost(chooserId)],
      {} as never,
      seatsHere([p("p1"), p("p2"), p("p3")], guestRoom, true),
      {} as never,
    );

  it("this device's own hero's, and nobody else's", () => {
    expect(shown("p2")).toHaveLength(1);
    expect(shown("p1")).toEqual([]);
  });
});

describe("seatsHere (#1019 review)", () => {
  const hostRoom = (takenOver: boolean): RoomState => ({
    ...guestRoom,
    role: "host",
    seats: [
      seat({ mine: true }),
      seat({ id: "s2", player: "p2", holder: "g1", holderName: "Ava", away: takenOver, takenOver }),
      seat({ id: "s3", player: "p3", holder: "g2", holderName: "Bea" }),
    ],
  });

  it("gives the host Act for a guest's hero it took over during the turn, and takes it away when given back", () => {
    const engine = [p("p2"), p("p3")];
    expect(seatsHere(engine, hostRoom(true), false)).toEqual(["p2"]);
    expect(seatsHere(engine, hostRoom(false), false)).toEqual([]);
  });

  it("gives a guest Act only for its own hero, and changes nothing in single player", () => {
    expect(seatsHere([p("p1"), p("p2"), p("p3")], guestRoom, true)).toEqual(["p2"]);
    expect(seatsHere([p("p1"), p("p2")], null, false)).toEqual(["p1", "p2"]);
    expect(seatsHere([p("p1"), p("p2")], NO_ROOM, false)).toEqual(["p1", "p2"]);
  });
});

describe("tableScenePlaysHere (#1655)", () => {
  const plays = (room: RoomState, seatGame: boolean): boolean[] =>
    [p("p1"), p("p2"), p("p3")].map((user) => tableScenePlaysHere({ room, seatGame }, user));

  it("shows a guest following the host only the scenes of its own heroes, however many it holds", () => {
    expect(plays(guestRoom, true)).toEqual([false, true, false]);
    const both = guestRoom.seats.map((s) => ({ ...s, mine: s.id !== "s1" }));
    expect(plays({ ...guestRoom, seats: both }, true)).toEqual([false, true, true]);
  });

  it("shows everyone's in single player, on the host, and to a guest who sets its own pace", () => {
    expect(tableScenePlaysHere(null, p("p1"))).toBe(true);
    expect(plays({ ...guestRoom, role: "host" }, false)).toEqual([true, true, true]);
    const each = { ...guestRoom, settings: { villainPacing: "each" } } as unknown as RoomState;
    expect(plays(each, true)).toEqual([true, true, true]);
  });
});
