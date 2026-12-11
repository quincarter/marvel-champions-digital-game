import { describe, expect, it } from "vitest";
import { NO_ROOM, type RoomSeat, type RoomState } from "../../../live/room-state";
import { pauseRoomAvailable, pauseRoomHostOf, pauseRoomStops } from "../pause-room-host";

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

function room(over: Partial<RoomState> = {}): RoomState {
  return {
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    succession: true,
    seats: [seat("s1", { mine: true }), seat("s2"), seat("s3")],
    hostSlots: { t1: { state: "hosted", gen: 1, tried: [], order: ["s3"] } },
    ...over,
  } as RoomState;
}

const none = { coHostsSent: null, handOverTo: null };

describe("Pause's Room section", () => {
  it("is absent for a guest and in a room without succession", () => {
    expect(pauseRoomHostOf(room({ role: "guest" }), none, 0)).toBeNull();
    expect(pauseRoomHostOf(room({ succession: false }), none, 0)).toBeNull();
    expect(pauseRoomAvailable(room())).toBe(true);
  });

  it("lists the other seated players for both groups and numbers the co-hosts", () => {
    const input = pauseRoomHostOf(room(), none, 0)!;
    expect(input.coHosts.rows.map((r) => [r.stop, r.detail, r.selected])).toEqual([
      ["room:cohost:s2", "Not a co-host", false],
      ["room:cohost:s3", "Co-host 1", true],
    ]);
    expect(input.handOver.rows.map((r) => r.action)).toEqual([
      { type: "room-host", id: "handover:s2" },
      { type: "room-host", id: "handover:s3" },
    ]);
    expect(input.handOver.confirm).toBeNull();
    expect(pauseRoomStops(input)).toEqual(["room:cohost:s2", "room:cohost:s3", "room:handover:s2", "room:handover:s3"]);
  });

  it("shows the order just sent until the room answers", () => {
    const sent = { from: ["s3"], order: ["s3", "s2"], until: 100 };
    const input = pauseRoomHostOf(room(), { coHostsSent: sent, handOverTo: null }, 10)!;
    expect(input.coHosts.rows.map((r) => r.detail)).toEqual(["Co-host 2", "Co-host 1"]);
  });

  it("asks to confirm once a player is picked, and adds the two answers to the stops", () => {
    const input = pauseRoomHostOf(room(), { coHostsSent: null, handOverTo: "s2" }, 0)!;
    expect(input.handOver.rows[0]!.selected).toBe(true);
    expect(input.handOver.confirm).toMatchObject({
      title: "Hand over hosting?",
      body: "Name s2 will host this game. You stay seated as a guest.",
      yes: { stop: "room:handover-yes", label: "Hand over" },
      cancel: { stop: "room:handover-cancel", label: "Cancel" },
    });
    expect(pauseRoomStops(input).slice(-2)).toEqual(["room:handover-yes", "room:handover-cancel"]);
  });

  it("says Handing over and locks the rows while the room hands over", () => {
    const handing = room({ hostSlots: { t1: { state: "handing-over", gen: 1, tried: [], order: [] } } });
    const input = pauseRoomHostOf(handing, { coHostsSent: null, handOverTo: "s2" }, 0)!;
    expect(input.handOver).toMatchObject({ note: "Handing over…", busy: true, confirm: null });
    expect(input.handOver.rows.every((r) => r.disabled)).toBe(true);
  });

  it("says nobody is seated when there is no one to pick", () => {
    const input = pauseRoomHostOf(room({ seats: [seat("s1", { mine: true })] }), none, 0)!;
    expect(input.coHosts.note).toBe("Nobody else is seated yet.");
    expect(input.handOver.note).toBe("Nobody else is seated to take over.");
    expect(input.handOver.rows).toEqual([]);
  });
});
