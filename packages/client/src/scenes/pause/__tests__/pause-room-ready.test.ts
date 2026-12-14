import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  NO_ROOM,
  type ReadyCheckState,
  type RoomParticipant,
  type RoomSeat,
  type RoomState,
} from "../../../live/room-state";

const send = vi.hoisted(() => ({ startReadyCheck: vi.fn() }));
vi.mock("../../../platform/room.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../platform/room.js")>()),
  startReadyCheck: send.startReadyCheck,
}));

import {
  pauseRoomAvailable,
  pauseRoomHostOf,
  pauseRoomKey,
  pauseRoomHostPress,
  pauseRoomStops,
} from "../pause-room-host";

const person = (id: string, over: Partial<RoomParticipant> = {}): RoomParticipant => ({
  id,
  name: id.toUpperCase(),
  role: "watcher",
  me: false,
  buildMatches: true,
  seats: [],
  readyCheck: true,
  ...over,
});
const seat = (id: string, holder: string | null): RoomSeat =>
  ({ id, holder, holderName: holder?.toUpperCase() ?? null, holderConnected: true, mine: false }) as RoomSeat;
const check: ReadyCheckState = { id: 1, durationMs: 30_000, leftMs: 20_000, answers: { s2: "ready" } };

const room = (over: Partial<RoomState> = {}): RoomState =>
  ({
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    readyCheckOffered: true,
    participants: [person("h", { role: "host", me: true }), person("a"), person("b")],
    seats: [seat("s1", "h"), seat("s2", "a"), seat("s3", "b")],
    ...over,
  }) as RoomState;
const none = { coHostsSent: null, handOverTo: null };

describe("Pause's Room section, Ready check row", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows for the host of a room that offers it, even without hand-over, and leaves the hand-over groups empty", () => {
    const r = room();
    expect(pauseRoomAvailable(r)).toBe(true);
    const input = pauseRoomHostOf(r, none, 0)!;
    expect(input.hosting).toBe(false);
    expect(input.ready!.row).toMatchObject({ stop: "room:ready", title: "Ready check", disabled: false });
    expect(input.ready!.note).toBe("Asks everyone seated if they're ready. It changes nothing in the game.");
    expect(input.coHosts.rows).toEqual([]);
    expect(pauseRoomStops(input)).toEqual(["room:ready"]);
  });

  it("is absent for a guest and in a room that does not offer it", () => {
    expect(pauseRoomHostOf(room({ readyCheckOffered: false }), none, 0)).toBeNull();
    const guest = room({ role: "guest", participants: [person("h", { me: true })] });
    expect(pauseRoomHostOf(guest, none, 0)).toBeNull();
  });

  it("keeps the hand-over rows when the room offers both, with the Ready check first", () => {
    const r = room({ succession: true, hostSlots: { t1: { state: "hosted", gen: 1, tried: [], order: [] } } } as never);
    const input = pauseRoomHostOf(r, none, 0)!;
    expect(input.hosting).toBe(true);
    expect(pauseRoomStops(input)[0]).toBe("room:ready");
    expect(input.handOver.rows.length).toBeGreaterThan(0);
  });

  it("shows the live count and Ask again while a check runs, and is off with its reason when nobody else is seated", () => {
    const running = pauseRoomHostOf(room({ readyCheck: { check, receivedAt: Date.now() } }), none, Date.now())!;
    expect(running.ready!.row.title).toBe("Ask again");
    expect(running.ready!.row.detail).toMatch(/^2 of 3 ready · \d+ s left$/);
    const alone = pauseRoomHostOf(room({ seats: [seat("s1", "h")] }), none, 0)!;
    expect(alone.ready!.row).toMatchObject({ disabled: true, detail: "Nobody else is seated to ask." });
  });

  it("its key changes each second while a check runs, so Pause's tick redraws the countdown", () => {
    const at = 1_000_000;
    const r = room({ readyCheck: { check, receivedAt: at } });
    const key = (now: number): string => pauseRoomKey(r, none, now);
    expect(key(at + 1000)).not.toBe(key(at + 2000));
    expect(key(at + 2000)).toBe(key(at + 2000));
  });

  it("a press sends the ready check and changes nothing Pause remembers", () => {
    const next = pauseRoomHostPress(room(), { coHostsSent: null, handOverTo: "x" }, "ready-check", 0);
    expect(send.startReadyCheck).toHaveBeenCalledOnce();
    expect(next).toEqual({ coHostsSent: null, handOverTo: "x" });
  });
});
