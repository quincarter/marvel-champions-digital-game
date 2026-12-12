import { describe, expect, it } from "vitest";
import { en } from "../i18n/en.js";
import { es } from "../i18n/es.js";
import { NO_ROOM, NO_SEAT_MOVE, type RoomSeat, type RoomState, type SeatMoveState } from "../live/room-state.js";
import {
  boardMustFollowSeat,
  canMoveSeat,
  seatMoveNotice,
  seatMoveNoticeKey,
  seatNoticeOpens,
} from "./seat-move-model.js";
import { lobbyOpensGame } from "./room-game-over.js";

const room = (seatMove: Partial<SeatMoveState>, over: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  connection: "connected",
  roomId: "room00000001",
  seatMove: { ...NO_SEAT_MOVE, available: true, ...seatMove },
  ...over,
});
const PC = { platform: "windows", form: "desktop" } as const;
const mine = { id: "s1", mine: true, player: "p1", mismatch: false, takenOver: false } as unknown as RoomSeat;

describe("what a device is told about the player's seat (#886)", () => {
  it("says nothing outside a room or with nothing to tell", () => {
    expect(seatMoveNotice(NO_ROOM)).toBeNull();
    expect(seatMoveNotice(room({}))).toBeNull();
    expect(seatMoveNoticeKey(room({}))).toBeNull();
  });

  it("offers Continue here, then Take it back only where this device can do it", () => {
    expect(seatMoveNotice(room({ elsewhere: { seats: ["s1"], device: PC } }))).toMatchObject({
      kind: "elsewhere",
      claim: "Continue here",
    });
    const moved = { seats: ["s1"], device: PC };
    expect(seatMoveNotice(room({ moved, elsewhere: { seats: ["s1"] } }))).toMatchObject({
      kind: "moved",
      claim: "Take it back",
    });
    expect(seatMoveNotice(room({ moved }))).toMatchObject({ kind: "moved", claim: null });
  });

  it("offers a refused claim again only when trying again could work", () => {
    const elsewhere = { seats: ["s1"] };
    const problem = (reason: "claimed" | "mods" | "build-mismatch") =>
      seatMoveNotice(room({ elsewhere, problem: { what: "claim", reason, seq: 1 } }));
    expect(problem("claimed")).toMatchObject({ kind: "problem", claim: "Continue here" });
    expect(problem("mods")!.claim).toBeNull();
    expect(problem("build-mismatch")!.claim).toBeNull();
  });

  it("names each notice once, and a later move again", () => {
    const moved = room({ moved: { seats: ["s1"] } });
    const known = seatMoveNoticeKey(moved);
    expect(seatMoveNoticeKey(room({ moved: { seats: ["s1"] }, elsewhere: { seats: ["s1"] } }))).toBe(known);
    expect(seatMoveNoticeKey(room({ moved: { seats: ["s1"] }, claiming: true }))).toBeNull();
    const first = seatMoveNoticeKey(room({ problem: { what: "claim", reason: "none", seq: 1 } }));
    expect(seatMoveNoticeKey(room({ problem: { what: "claim", reason: "none", seq: 2 } }))).not.toBe(first);
  });

  it("offers the move to a holder in a room that can do it", () => {
    expect(canMoveSeat(room({}, { mySeats: ["s1"] }))).toBe(true);
    expect(canMoveSeat(room({}))).toBe(false);
    expect(canMoveSeat(room({ available: false }, { mySeats: ["s1"] }))).toBe(false);
    expect(canMoveSeat(NO_ROOM)).toBe(false);
  });

  it("has every word in both languages", () => {
    const keys = Object.keys(en).filter((key) => key.startsWith("seatMove."));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) expect((es as Record<string, string>)[key], key).toBeTruthy();
  });
});

describe("which view of the game the board shows", () => {
  const playing = { started: true, gameOver: false, seats: [mine] };
  it("turns a watch into the player's seat when it arrives, and back when it leaves", () => {
    const here = room({}, { ...playing, mySeats: ["s1"] });
    expect(boardMustFollowSeat(here, "watch")).toBe(true);
    expect(boardMustFollowSeat(here, "seat")).toBe(false);
    const gone = room({ moved: { seats: ["s1"] } }, { ...playing, seats: [{ ...mine, mine: false }] });
    expect(boardMustFollowSeat(gone, "seat")).toBe(true);
    expect(boardMustFollowSeat(gone, "watch")).toBe(false);
    // Off the air when it moved: only the player's other device is known.
    const away = room({ elsewhere: { seats: ["s1"] } }, { ...playing, seats: [{ ...mine, mine: false }] });
    expect(boardMustFollowSeat(away, "seat")).toBe(true);
    // Moved by a claim code meanwhile: only the lobby says that somebody else has it.
    const lost = room({ lost: ["s1"] }, { ...playing, seats: [{ ...mine, mine: false }] });
    expect(boardMustFollowSeat(lost, "seat")).toBe(true);
    expect(seatMoveNotice(lost)).toMatchObject({ kind: "moved", claim: null });
    expect(seatMoveNoticeKey(lost)).toMatch(/:lost:s1$/);
    // Its own identity's other device has it: that one can be taken back.
    expect(seatMoveNotice(room({ lost: ["s1"], elsewhere: { seats: ["s1"] } }, playing))?.claim).not.toBeNull();
  });

  it("leaves a seat alone that the host took over or that is only reconnecting, and a host's own board", () => {
    const taken = room({}, { ...playing, seats: [{ ...mine, takenOver: true }], mySeats: ["s1"] });
    expect(boardMustFollowSeat(taken, "seat")).toBe(false);
    expect(boardMustFollowSeat(room({}, { ...playing, seats: [] }), "seat")).toBe(false);
    expect(boardMustFollowSeat(room({}, { ...playing, role: "host" }), "watch")).toBe(false);
    expect(boardMustFollowSeat(room({}, { ...playing, gameOver: true }), "watch")).toBe(false);
  });

  it("opens a sheet for a new notice, but not for what stood behind a refusal just closed", () => {
    expect(seatNoticeOpens(null, "r:moved:s1")).toBe(true);
    expect(seatNoticeOpens("r:elsewhere:s1", "r:problem:1")).toBe(true);
    expect(seatNoticeOpens("r:problem:1", "r:problem:2")).toBe(true);
    expect(seatNoticeOpens("r:problem:1", "r:elsewhere:s1")).toBe(false);
    expect(seatNoticeOpens("r:moved:s1", null)).toBe(false);
  });

  it("does not open the game from the lobby while the seat is still on its way", () => {
    expect(lobbyOpensGame(room({ claiming: true }, playing))).toBe(false);
    expect(lobbyOpensGame(room({}, playing))).toBe(true);
  });
});
