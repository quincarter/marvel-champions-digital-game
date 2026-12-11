import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../live/room-state.js";

let tell: (state: RoomState) => void = () => undefined;
let now: RoomState = { ...NO_ROOM, mySeats: ["s1"] };
const off = vi.fn();
vi.mock("../platform/room.js", () => ({
  onRoomState: (listener: (state: RoomState) => void) => {
    tell = listener;
    listener(now);
    return off;
  },
}));
vi.mock("../platform/seat-play.js", () => ({}));
vi.mock("../ui/transitions.js", () => ({}));
vi.mock("./replay-entry.js", () => ({}));

import { seatsGone } from "./seat-drop.js";

beforeEach(() => {
  vi.useFakeTimers();
  off.mockClear();
  now = { ...NO_ROOM, mySeats: ["s1"] };
});
afterEach(() => vi.useRealTimers());

describe("seatsGone", () => {
  it("waits for the room to say the seats are free", async () => {
    const done = vi.fn();
    void seatsGone(["s1"]).then(done);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).not.toHaveBeenCalled();
    tell({ ...NO_ROOM, mySeats: [] });
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalled();
    expect(off).toHaveBeenCalledOnce();
  });

  it("is over at once when they are free already, and gives up waiting after a while", async () => {
    now = { ...NO_ROOM };
    await seatsGone(["s1"]);
    expect(off).toHaveBeenCalledOnce();
    now = { ...NO_ROOM, mySeats: ["s1"] };
    const done = vi.fn();
    void seatsGone(["s1"], 5000).then(done);
    await vi.advanceTimersByTimeAsync(5000);
    expect(done).toHaveBeenCalled();
  });
});
