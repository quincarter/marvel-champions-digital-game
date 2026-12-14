import { describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../../live/room-state.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { ROOM_NAME_KEY, ROOM_PASSWORD_KEY, ROOM_PASSWORD_REMOVE_KEY, roomDetailsGroups } from "./lobby-room-model.js";

function ctx(over: Partial<RoomState>, host = true) {
  const room = {
    ...NO_ROOM,
    role: host ? "host" : "guest",
    connection: "connected",
    roomPasswords: true,
    participants: [{ id: "h", role: "host", name: "Hosty", me: host }],
    ...over,
  } as RoomState;
  const api = { setRoomDetails: vi.fn() };
  const ops = { askRoomText: vi.fn() };
  const actions = new Map<string, () => void>();
  const st = { room, isHost: () => host };
  return { ctx: { st, api, ops, actions } as unknown as ModelCtx, api, ops, actions };
}

const detailOf = (c: ReturnType<typeof ctx>, key: string): string | undefined =>
  roomDetailsGroups(c.ctx)[0]!
    .items.map((i) => (i.kind === "choice" && i.stop === key ? i.detail : undefined))
    .find(Boolean);

describe("the host's room name and password rows (#1454)", () => {
  it("shows nothing to a guest, or on a server without room passwords", () => {
    expect(roomDetailsGroups(ctx({}, false).ctx)).toEqual([]);
    expect(roomDetailsGroups(ctx({ roomPasswords: false }).ctx)).toEqual([]);
  });

  it("says what the room is called and whether joining asks for a password", () => {
    expect(detailOf(ctx({}), ROOM_NAME_KEY)).toBe("Hosty's room");
    expect(detailOf(ctx({ roomName: "Friday night" }), ROOM_NAME_KEY)).toBe("Friday night");
    expect(detailOf(ctx({}), ROOM_PASSWORD_KEY)).toBe("Anyone with the code can join");
    expect(detailOf(ctx({ roomHasPassword: true }), ROOM_PASSWORD_KEY)).toBe("Joining asks for a password");
  });

  it("sends the typed name, an empty one taking the name away", () => {
    const c = ctx({ roomName: "Old" });
    roomDetailsGroups(c.ctx);
    c.actions.get(ROOM_NAME_KEY)!();
    expect(c.ops.askRoomText).toHaveBeenCalledWith("name", "Old", expect.any(Function));
    const done = c.ops.askRoomText.mock.calls[0]![2] as (text: string) => void;
    done("  Friday   night ");
    expect(c.api.setRoomDetails).toHaveBeenLastCalledWith({ name: "Friday night" });
    done("   ");
    expect(c.api.setRoomDetails).toHaveBeenLastCalledWith({ name: null });
  });

  it("sets a password, and removes it with its own button only while there is one", () => {
    const c = ctx({});
    expect(JSON.stringify(roomDetailsGroups(c.ctx))).not.toContain(ROOM_PASSWORD_REMOVE_KEY);
    c.actions.get(ROOM_PASSWORD_KEY)!();
    (c.ops.askRoomText.mock.calls[0]![2] as (text: string) => void)("open sesame");
    expect(c.api.setRoomDetails).toHaveBeenLastCalledWith({ password: "open sesame" });

    const locked = ctx({ roomHasPassword: true });
    roomDetailsGroups(locked.ctx);
    locked.actions.get(ROOM_PASSWORD_REMOVE_KEY)!();
    expect(locked.api.setRoomDetails).toHaveBeenLastCalledWith({ password: null });
  });

  it("does not offer to remove the password where the server asks for one in every room", () => {
    const required = ctx({ roomHasPassword: true, roomPasswordRequired: true });
    expect(JSON.stringify(roomDetailsGroups(required.ctx))).not.toContain(ROOM_PASSWORD_REMOVE_KEY);
  });
});
