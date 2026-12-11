import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomSeat, type RoomState } from "../live/room-state.js";

let tell: (state: RoomState) => void = () => undefined;
let now: RoomState = NO_ROOM;
const off = vi.fn();
const releaseSeat = vi.hoisted(() => vi.fn());
vi.mock("../platform/room.js", () => ({
  onRoomState: (listener: (state: RoomState) => void) => {
    tell = listener;
    listener(now);
    return off;
  },
  releaseSeat,
}));
vi.mock("../platform/seat-play.js", () => ({}));
vi.mock("../ui/transitions.js", () => ({}));
vi.mock("./replay-entry.js", () => ({}));

import { giveUpSeats } from "./seat-drop.js";

/** The room as `me` sees it, with s1 held by `holder`. */
const room = (me: string, holder: string | null, holderConnected = holder !== null): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  roomId: "room00000001",
  connection: "connected",
  me: { id: me, name: "Ann" },
  mySeats: holder === me ? ["s1"] : [],
  seats: [{ id: "s1", holder, holderConnected, mine: holder === me } as RoomSeat],
});

beforeEach(() => {
  vi.useFakeTimers();
  off.mockClear();
  releaseSeat.mockClear();
  now = room("a1", "a1");
});
afterEach(() => vi.useRealTimers());

describe("giveUpSeats", () => {
  it("releases once and waits for the room to say the seat is free", async () => {
    const done = vi.fn();
    void giveUpSeats(["s1"]).then(done);
    tell(now);
    await vi.advanceTimersByTimeAsync(100);
    expect(releaseSeat).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
    tell(room("a1", null));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(true);
    expect(off).toHaveBeenCalledOnce();
  });

  it("does not take a reconnect for that, and releases again what the lost socket never sent", async () => {
    const done = vi.fn();
    void giveUpSeats(["s1"]).then(done);
    tell({ ...now, connection: "reconnecting" });
    // The welcome names this device anew over the old lobby, with and without the old socket still in the roster.
    tell(room("a2", "a1", false));
    tell(room("a2", "a1", true));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).not.toHaveBeenCalled();
    tell(room("a2", "a2"));
    expect(releaseSeat).toHaveBeenCalledTimes(2);
    tell(room("a2", null));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(true);
  });

  it("knows its old self on the new connection when it was already reconnecting at the press", async () => {
    const done = vi.fn();
    now = { ...room("a1", "a1"), connection: "reconnecting" };
    void giveUpSeats(["s1"]).then(done);
    expect(releaseSeat).not.toHaveBeenCalled();
    tell(room("a2", "a1", true));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).not.toHaveBeenCalled();
    tell(room("a2", "a2"));
    expect(releaseSeat).toHaveBeenCalledTimes(1);
    tell(room("a2", null));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(true);
  });

  it.each([
    ["another room", { ...room("b1", "b1"), roomId: "room00000002" }],
    ["no room", NO_ROOM],
    ["the room's end", { ...room("a1", "a1"), connection: "ended" as const }],
  ])("stops at once at %s, and releases nothing there", async (_name, next) => {
    const done = vi.fn();
    void giveUpSeats(["s1"]).then(done);
    releaseSeat.mockClear();
    tell(next);
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(false);
    tell(room("a3", "a3"));
    expect(releaseSeat).not.toHaveBeenCalled();
  });

  it("leaves the board to the take-over when this device is made the host", async () => {
    const done = vi.fn();
    const visit = new AbortController();
    void giveUpSeats(["s1"], visit.signal).then(done);
    releaseSeat.mockClear();
    tell({ ...room("a2", "a2"), role: "host" });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).not.toHaveBeenCalled();
    visit.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(false);
    expect(releaseSeat).not.toHaveBeenCalled();
  });

  it("stops when the table is left", async () => {
    const done = vi.fn();
    const visit = new AbortController();
    void giveUpSeats(["s1"], visit.signal).then(done);
    visit.abort();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(false);
    expect(off).toHaveBeenCalledOnce();
  });

  it("is over when someone else has the seat, the player's other device included", async () => {
    const done = vi.fn();
    void giveUpSeats(["s1"]).then(done);
    tell(room("a1", "pc"));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith(true);
  });

  it("says so when the room never answers", async () => {
    const done = vi.fn();
    void giveUpSeats(["s1"], undefined, 5000).then(done);
    await vi.advanceTimersByTimeAsync(5000);
    expect(done).toHaveBeenCalledWith(false);
    expect(off).toHaveBeenCalledOnce();
  });
});
