// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomParticipant, type RoomState } from "../../live/room-state.js";
import { LOBBY_STOP } from "../../components/room-lobby/room-lobby.stops.js";
import { roomLobbyFixture } from "../../view/room-lobby-fixture.js";
import { removablePeople } from "../../view/room-remove-model.js";
import { peopleModel } from "./lobby-seats-model.js";
import { settingsModel } from "./lobby-settings-model.js";
import type { ModelCtx } from "./lobby-buttons.js";

const person = (id: string, over: Partial<RoomParticipant> = {}): RoomParticipant => ({
  id,
  name: id.toUpperCase(),
  role: "watcher",
  me: false,
  buildMatches: true,
  seats: [],
  ...over,
});

function room(over: Partial<RoomState> = {}): RoomState {
  return {
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    canRemove: true,
    participants: [person("h", { role: "host", me: true }), person("a"), person("b")],
    ...over,
  } as RoomState;
}

function ctxOf(r: RoomState, over: Partial<ModelCtx> = {}) {
  const api = { removeParticipant: vi.fn(), unblockParticipants: vi.fn() };
  const ops = { confirm: vi.fn() };
  const actions = new Map<string, () => void>();
  const ctx = {
    st: { room: r, isHost: () => r.role === "host" },
    actions,
    api,
    ops,
    installed: [],
    ...over,
  } as unknown as ModelCtx;
  return { ctx, api, ops, actions };
}

vi.mock("../../ui/campaign-chrome.js", () => ({ villainPicture: () => null }));
vi.mock("../../session.js", () => ({ appSession: () => ({ settings: { reducedMotion: false } }) }));

describe("the People list's Remove (#1598)", () => {
  it("is offered to the host on everyone but the host and itself, in a room that offers it", () => {
    const { ctx } = ctxOf(room());
    const rows = peopleModel(ctx, false).rows;
    expect(rows.map((r) => r.remove?.stop ?? null)).toEqual([null, LOBBY_STOP.remove("a"), LOBBY_STOP.remove("b")]);
    expect(rows[1]!.remove).toMatchObject({ label: "Remove", aria: "Remove A from the room" });
  });

  it("agrees with Pause's rows on a mixed Epic room (organizer, table host, me, guest)", () => {
    for (const organizer of [true as boolean, false]) {
      const mixed = room({
        epic: { organizer } as unknown as RoomState["epic"],
        participants: [
          person("me", { role: "host", me: true, ...(organizer ? { organizer: true as const } : {}) }),
          person("org", { role: "host", organizer: true }),
          person("table", { role: "host" }),
          person("g", { role: "watcher" }),
        ] as unknown as RoomState["participants"],
      });
      const lobby = peopleModel(ctxOf(mixed).ctx, false)
        .rows.filter((r) => r.remove)
        .map((r) => r.id);
      expect(lobby).toEqual(removablePeople(mixed).map((p) => p.id));
      expect(lobby).toEqual(organizer ? ["table", "g"] : []);
    }
  });

  it("is absent for a guest, a room without the capability and a room that is not connected", () => {
    for (const over of [{ role: "guest" }, { canRemove: false }, { connection: "reconnecting" }] as const) {
      const { ctx } = ctxOf(room(over as Partial<RoomState>));
      expect(peopleModel(ctx, true).rows.every((r) => !r.remove)).toBe(true);
    }
  });

  it("in an Epic room is the organizer's alone, and can take a table host out but never the organizer", () => {
    const epic = (organizer: boolean) => ({ organizer, hostsTable: null }) as unknown as RoomState["epic"];
    const people = [
      person("o", { role: "host", organizer: true, me: true }),
      person("t", { role: "host" }),
      person("g"),
    ];
    const organizer = peopleModel(ctxOf(room({ epic: epic(true), participants: people })).ctx, false).rows;
    expect(organizer.map((r) => r.remove?.stop ?? null)).toEqual([
      null,
      LOBBY_STOP.remove("t"),
      LOBBY_STOP.remove("g"),
    ]);
    const mine = people.map((p) => ({ ...p, me: p.id === "t" }));
    const tableHost = peopleModel(ctxOf(room({ epic: epic(false), participants: mine })).ctx, false).rows;
    expect(tableHost.every((r) => !r.remove)).toBe(true);
    const asOrganizerOf = (p: typeof people) => p.map((x) => (x.id === "t" ? { ...x, organizer: true as const } : x));
    expect(
      peopleModel(ctxOf(room({ epic: epic(true), participants: asOrganizerOf(people) })).ctx, false).rows[1]!.remove,
    ).toBeNull();
  });

  it("asks first, with Remove, Remove and keep out, and nothing sent until a choice", () => {
    const { ctx, api, ops, actions } = ctxOf(room());
    peopleModel(ctx, false);
    actions.get(LOBBY_STOP.remove("a"))!();
    expect(api.removeParticipant).not.toHaveBeenCalled();
    const [title, body, confirm, run, alt] = ops.confirm.mock.calls[0]!;
    expect(title).toBe("Remove A?");
    expect(body).toContain("another name from the same device, account or network");
    expect(confirm).toBe("Remove");
    expect(alt.label).toBe("Remove and keep out");
    run();
    expect(api.removeParticipant).toHaveBeenLastCalledWith("a", false);
    alt.run();
    expect(api.removeParticipant).toHaveBeenLastCalledWith("a", true);
  });
});

describe("the Settings' Let removed players back in (#1598)", () => {
  const unblockItems = (r: RoomState) => {
    const made = ctxOf(r);
    const model = settingsModel(made.ctx, false, true);
    return { ...made, group: model.groups.find((g) => g.id === "removed") };
  };

  it("shows only to the host while the room keeps someone out, with the count", () => {
    const base = { settings: roomLobbyFixture("host").settings } as Partial<RoomState>;
    expect(unblockItems(room({ ...base, blockedCount: 0 })).group).toBeUndefined();
    expect(unblockItems(room({ ...base, blockedCount: 2, role: "guest" })).group).toBeUndefined();
    const { group } = unblockItems(room({ ...base, blockedCount: 2 }));
    const item = group!.items[0]!;
    expect(item).toMatchObject({ kind: "action", button: { stop: LOBBY_STOP.unblock } });
    expect((item as { button: { label: string } }).button.label).toBe("Let removed players back in (2)");
    expect(
      (unblockItems(room({ ...base, blockedCount: 1 })).group!.items[0] as { button: { label: string } }).button.label,
    ).toBe("Let the removed player back in (1)");
  });

  it("in an Epic room shows to the organizer but not to a table host", () => {
    const base = { settings: roomLobbyFixture("host").settings, blockedCount: 1 } as Partial<RoomState>;
    const epic = (organizer: boolean) => ({ organizer }) as unknown as RoomState["epic"];
    expect(unblockItems(room({ ...base, epic: epic(true) })).group).toBeDefined();
    expect(unblockItems(room({ ...base, epic: epic(false) })).group).toBeUndefined();
  });

  it("confirms before it lets them back in", () => {
    const base = { settings: roomLobbyFixture("host").settings, blockedCount: 1 } as Partial<RoomState>;
    const { api, ops, actions } = unblockItems(room(base));
    actions.get(LOBBY_STOP.unblock)!();
    expect(api.unblockParticipants).not.toHaveBeenCalled();
    ops.confirm.mock.calls[0]![3]();
    expect(api.unblockParticipants).toHaveBeenCalledTimes(1);
  });
});
