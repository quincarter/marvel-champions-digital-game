import { describe, expect, it } from "vitest";
import type { PlayerId } from "@mc/engine";
import { NO_ROOM, NO_SEAT_MOVE, type RoomSeat, type RoomState } from "../live/room-state.js";
import { heldElsewhere, narrationViewer, offTurnSeatsHere } from "./seat-gate.js";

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

describe("offTurnSeatsHere (#1019 review)", () => {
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
    expect(offTurnSeatsHere(engine, hostRoom(true), false)).toEqual(["p2"]);
    expect(offTurnSeatsHere(engine, hostRoom(false), false)).toEqual([]);
  });

  it("gives a guest Act only for its own hero, and changes nothing in single player", () => {
    expect(offTurnSeatsHere([p("p1"), p("p2"), p("p3")], guestRoom, true)).toEqual(["p2"]);
    expect(offTurnSeatsHere([p("p1"), p("p2")], null, false)).toEqual(["p1", "p2"]);
  });
});
