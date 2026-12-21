import { describe, expect, it, vi } from "vitest";
import type { RoomState } from "../../live/room-state.js";
import type { LiveListEntry } from "../../view/online-model.js";
import {
  DEFAULT_QUICK_PICKS,
  MAX_ROOMS_TRIED,
  runQuickMatch,
  seatInRoom,
  type QuickDeps,
  type RoomTry,
  type SeatDeps,
} from "./quick-match.js";

const room = (code: string): LiveListEntry => ({
  code,
  host: "Ann",
  mode: "strict",
  seatsTaken: 1,
  seatsTotal: 2,
  started: false,
  updatedAt: 1,
});

describe("runQuickMatch", () => {
  it("passes the picks, tries the rooms in order and stops at the first that seats the player", async () => {
    const tried: string[] = [];
    const candidates = vi.fn(async () => [room("AAAAAA"), room("BBBBBB"), room("CCCCCC")]);
    const deps: QuickDeps = {
      candidates,
      tryRoom: async (r) => {
        tried.push(r.code);
        return r.code === "BBBBBB" ? "seated" : "failed";
      },
    };
    const picks = { scenario: "rhino", difficulty: "expert" as const, kind: "standard" as const };
    const answer = await runQuickMatch(deps, picks).done;
    expect(candidates).toHaveBeenCalledWith(picks);
    expect(tried).toEqual(["AAAAAA", "BBBBBB"]);
    expect(answer).toMatchObject({ result: "seated", room: { code: "BBBBBB" } });
  });

  it("answers none when every room turns the player away, or none is listed", async () => {
    const failing: QuickDeps = {
      candidates: async () => [room("AAAAAA"), room("BBBBBB")],
      tryRoom: async () => "failed",
    };
    expect(await runQuickMatch(failing, DEFAULT_QUICK_PICKS).done).toEqual({ result: "none" });
    const empty: QuickDeps = { candidates: async () => [], tryRoom: vi.fn() };
    expect(await runQuickMatch(empty, DEFAULT_QUICK_PICKS).done).toEqual({ result: "none" });
    expect(empty.tryRoom).not.toHaveBeenCalled();
  });

  it("tries at most MAX_ROOMS_TRIED rooms", async () => {
    const codes = ["AAAAAA", "BBBBBB", "CCCCCC", "DDDDDD", "EEEEEE", "FFFFFF"];
    const tryRoom = vi.fn(async () => "failed" as const);
    const answer = await runQuickMatch({ candidates: async () => codes.map(room), tryRoom }, DEFAULT_QUICK_PICKS).done;
    expect(tryRoom).toHaveBeenCalledTimes(MAX_ROOMS_TRIED);
    expect(answer).toEqual({ result: "none" });
  });

  it("stops at once when cancelled, trying no further room", async () => {
    let release: (r: RoomTry) => void = () => undefined;
    const tryRoom = vi.fn(() => new Promise<RoomTry>((resolve) => (release = resolve)));
    const run = runQuickMatch(
      { candidates: async () => [room("AAAAAA"), room("BBBBBB")], tryRoom },
      DEFAULT_QUICK_PICKS,
    );
    await Promise.resolve();
    await Promise.resolve();
    run.cancel();
    expect(await run.done).toEqual({ result: "cancelled" });
    release("failed");
    await Promise.resolve();
    expect(tryRoom).toHaveBeenCalledOnce();
  });
});

const seat = (id: string, holder: string | null = null) => ({ id, holder });
const state = (over: Record<string, unknown>): RoomState =>
  ({
    connection: "connected",
    locked: false,
    settings: {},
    mySeats: [],
    started: false,
    seats: [seat("s1"), seat("s2")],
    ...over,
  }) as unknown as RoomState;

function session() {
  let listener: (s: RoomState) => void = () => undefined;
  const timers: (() => void)[] = [];
  const deps: SeatDeps = {
    join: vi.fn(),
    onState: (l) => {
      listener = l;
      return () => undefined;
    },
    requestSeat: vi.fn(),
    leave: vi.fn(),
    setTimer: (run) => timers.push(run),
    clearTimer: vi.fn(),
  };
  return { deps, send: (s: RoomState) => listener(s), timers };
}

describe("seatInRoom", () => {
  it("joins, asks for the first free seat once in the lobby, and is seated when the room says so", async () => {
    const { deps, send } = session();
    const attempt = seatInRoom("ABC234", "https://sync.test", deps);
    expect(deps.join).toHaveBeenCalledWith("ABC234", "https://sync.test");
    send(state({ connection: "connecting", settings: null }));
    expect(deps.requestSeat).not.toHaveBeenCalled();
    send(state({ seats: [seat("s1", "p1"), seat("s2")] }));
    expect(deps.requestSeat).toHaveBeenCalledExactlyOnceWith("s2");
    send(state({ seats: [seat("s1", "p1"), seat("s2", "me")], mySeats: ["s2"] }));
    expect(await attempt.done).toBe("seated");
    expect(deps.leave).not.toHaveBeenCalled();
  });

  it("leaves quietly when no seat is free, the game started, a password is asked or the room ends", async () => {
    for (const bad of [
      state({ seats: [seat("s1", "p1"), seat("s2", "p2")] }),
      state({ started: true }),
      state({ roomPasswordAsk: "ask" }),
      state({ connection: "ended" }),
      state({ locked: true }),
    ]) {
      const { deps, send } = session();
      const attempt = seatInRoom("ABC234", null, deps);
      send(bad);
      expect(await attempt.done).toBe("failed");
      expect(deps.leave).toHaveBeenCalledOnce();
    }
  });

  it("gives a room that never seats the player a few seconds, then leaves", async () => {
    const { deps, send, timers } = session();
    const attempt = seatInRoom("ABC234", null, deps);
    send(state({}));
    timers[0]!();
    expect(await attempt.done).toBe("failed");
    expect(deps.leave).toHaveBeenCalledOnce();
  });

  it("leaves an ask-to-sit room without sending a request", async () => {
    const { deps, send } = session();
    const attempt = seatInRoom("ABC234", null, deps);
    send(state({ settings: { askToSit: true } }));
    expect(await attempt.done).toBe("failed");
    expect(deps.requestSeat).not.toHaveBeenCalled();
    expect(deps.leave).toHaveBeenCalledOnce();
  });

  it("asks for one seat at a time, the next only once the first is refused or taken", async () => {
    const { deps, send } = session();
    seatInRoom("ABC234", null, deps);
    send(state({}));
    expect(deps.requestSeat).toHaveBeenCalledExactlyOnceWith("s1");
    send(state({ rev: 2 }));
    expect(deps.requestSeat).toHaveBeenCalledOnce();
    send(state({ refusal: { reason: "seat-taken", seat: "s1", seq: 1 } }));
    expect(deps.requestSeat).toHaveBeenCalledTimes(2);
    expect(deps.requestSeat).toHaveBeenLastCalledWith("s2");
    send(state({ seats: [seat("s1"), seat("s2")], refusal: { reason: "seat-taken", seat: "s1", seq: 1 } }));
    expect(deps.requestSeat).toHaveBeenCalledTimes(2);
  });

  it("fails the room at once when every open seat has been asked and refused", async () => {
    const { deps, send } = session();
    const attempt = seatInRoom("ABC234", null, deps);
    send(state({}));
    send(state({ refusal: { reason: "seat-taken", seat: "s1", seq: 1 } }));
    expect(deps.leave).not.toHaveBeenCalled();
    send(state({ refusal: { reason: "seat-taken", seat: "s2", seq: 2 } }));
    expect(await attempt.done).toBe("failed");
    expect(deps.leave).toHaveBeenCalledOnce();
  });

  it("moves on when the next seat's holder took the first", () => {
    const { deps, send } = session();
    seatInRoom("ABC234", null, deps);
    send(state({}));
    send(state({ seats: [seat("s1", "p1"), seat("s2")] }));
    expect(deps.requestSeat).toHaveBeenLastCalledWith("s2");
  });

  it("times out a join that never connects", async () => {
    const { deps, send, timers } = session();
    const attempt = seatInRoom("ABC234", null, deps);
    send(state({ connection: "reconnecting", settings: null }));
    timers[0]!();
    expect(await attempt.done).toBe("failed");
    expect(deps.leave).toHaveBeenCalledOnce();
  });

  it("leaves when cancelled", async () => {
    const { deps } = session();
    const attempt = seatInRoom("ABC234", null, deps);
    attempt.cancel();
    expect(await attempt.done).toBe("cancelled");
    expect(deps.leave).toHaveBeenCalledOnce();
  });
});
