import { afterEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../../../live/room-state";
import { removablePeople } from "../../../view/room-remove-model";

const removeParticipant = vi.fn();
vi.mock("../../../platform/room.js", async (original) => ({
  ...(await original<typeof import("../../../platform/room.js")>()),
  removeParticipant: (...args: unknown[]) => removeParticipant(...args),
}));

const { pauseRemoveAskOf, pauseRoomAvailable, pauseRoomHostOf, pauseRoomStops } = await import("../pause-room-host");

const person = (id: string, over: Record<string, unknown> = {}) => ({
  id,
  name: `Name ${id}`,
  role: "guest",
  me: false,
  seats: [],
  buildMatches: true,
  ...over,
});

function room(over: Partial<RoomState> = {}): RoomState {
  return {
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    canRemove: true,
    participants: [person("me", { role: "host", me: true }), person("a"), person("b", { seats: ["s2"] })],
    ...over,
  } as unknown as RoomState;
}

const none = { coHostsSent: null, handOverTo: null };

afterEach(() => removeParticipant.mockClear());

describe("Pause's Remove rows (#1598)", () => {
  it("lists everyone but me, with a remove-person stop each, even in a room without hand-over", () => {
    expect(pauseRoomAvailable(room())).toBe(true);
    const input = pauseRoomHostOf(room(), none, 0)!;
    expect(input.hosting).toBe(false);
    expect(input.people!.rows.map((r) => [r.stop, r.title, r.action])).toEqual([
      ["remove-person:a", "Remove Name a from the room", { type: "room-host", id: "remove:a" }],
      ["remove-person:b", "Remove Name b from the room", { type: "room-host", id: "remove:b" }],
    ]);
    expect(pauseRoomStops(input)).toEqual(["remove-person:a", "remove-person:b"]);
  });

  it("offers nothing to a guest, without the remove capability, or while reconnecting", () => {
    for (const over of [{ role: "guest" }, { canRemove: false }, { connection: "reconnecting" }] as const) {
      expect(removablePeople(room(over as Partial<RoomState>))).toEqual([]);
      expect(pauseRoomHostOf(room(over as Partial<RoomState>), none, 0)).toBeNull();
    }
  });

  it("leaves out an Epic organizer, and keeps other hosts in an Epic room", () => {
    const epic = room({
      epic: { organizer: true } as RoomState["epic"],
      participants: [
        person("me", { role: "host", me: true, organizer: true }),
        person("co", { role: "host" }),
        person("org", { role: "host", organizer: true }),
      ] as unknown as RoomState["participants"],
    });
    expect(removablePeople(epic).map((p) => p.id)).toEqual(["co"]);
    expect(removablePeople(room({ epic: { organizer: false } as RoomState["epic"] }))).toEqual([]);
  });

  it("says the lobby's words and removes, or removes and keeps out", () => {
    const ask = pauseRemoveAskOf(room(), "a")!;
    expect(ask.title).toBe("Remove Name a?");
    expect(ask.confirm).toBe("Remove");
    expect(ask.keepOut).toBe("Remove and keep out");
    ask.remove();
    expect(removeParticipant).toHaveBeenLastCalledWith("a", false);
    ask.removeAndBlock();
    expect(removeParticipant).toHaveBeenLastCalledWith("a", true);
    expect(pauseRemoveAskOf(room(), "me")).toBeNull();
    expect(pauseRemoveAskOf(room(), "gone")).toBeNull();
  });
});
