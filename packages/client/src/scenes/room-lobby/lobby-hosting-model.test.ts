import { describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomSeat, type RoomState } from "../../live/room-state.js";
import type { ModelCtx } from "./lobby-buttons.js";
import { HOST_CLAIM_KEY, HOST_DECLINE_KEY, hostBannerModel, hostingGroups } from "./lobby-hosting-model.js";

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

function ctx(over: Partial<RoomState>, order: readonly string[] = []) {
  const room = {
    ...NO_ROOM,
    role: "host",
    connection: "connected",
    succession: true,
    seats: [seat("s1", { mine: true }), seat("s2"), seat("s3")],
    hostSlots: { t1: { state: "hosted", gen: 1, tried: [], order } },
    started: true,
    gameOver: false,
    ...over,
  } as RoomState;
  const api = { orderHosts: vi.fn(), handOffHost: vi.fn(), claimHost: vi.fn(), declineHost: vi.fn() };
  const ops = { confirm: vi.fn() };
  const actions = new Map<string, () => void>();
  const st = {
    room,
    coHostsSent: null as null | { from: readonly string[]; order: readonly string[]; until: number },
    hostChanged: null as null | { text: string; until: number },
  };
  return { ctx: { st, api, ops, actions } as unknown as ModelCtx, api, ops, actions, st };
}

describe("the host's Co-hosts and Hand over groups", () => {
  it("is absent for a guest and in a room without succession", () => {
    expect(hostingGroups(ctx({ role: "guest" }).ctx)).toEqual([]);
    expect(hostingGroups(ctx({ succession: false }).ctx)).toEqual([]);
  });

  it("lists each other seated player as a co-host row with its place in the order", () => {
    const { ctx: c } = ctx({}, ["s3"]);
    const rows = hostingGroups(c)[0]!.items.filter((item) => item.kind === "choice");
    expect(rows.map((row) => [row.kind === "choice" && row.title, row.kind === "choice" && row.detail])).toEqual([
      ["Name s2", "Not a co-host"],
      ["Name s3", "Co-host 1"],
    ]);
  });

  it("sends the new order when a row is pressed, adding at the end and removing on a second press", () => {
    const c = ctx({}, ["s3"]);
    hostingGroups(c.ctx);
    c.actions.get("cohost:s2")!();
    expect(c.api.orderHosts).toHaveBeenLastCalledWith("t1", ["s3", "s2"]);
    // Until the room answers, the picker shows what was sent; a second press builds on it.
    hostingGroups(c.ctx);
    c.actions.get("cohost:s3")!();
    expect(c.api.orderHosts).toHaveBeenLastCalledWith("t1", ["s2"]);
  });

  it("builds on the room's order and keeps a co-host who is away in it", () => {
    const c = ctx({ seats: [seat("s1", { mine: true }), seat("s2"), seat("s3", { holderConnected: false })] }, [
      "s3",
      "s4",
    ]);
    hostingGroups(c.ctx);
    c.actions.get("cohost:s2")!();
    expect(c.api.orderHosts).toHaveBeenLastCalledWith("t1", ["s3", "s4", "s2"]);
  });

  it("shows the room's order again once the room answers or a sent order lapses", () => {
    const c = ctx({}, ["s3"]);
    hostingGroups(c.ctx);
    c.actions.get("cohost:s2")!();
    const detail = (): unknown[] =>
      hostingGroups(c.ctx)[0]!
        .items.filter((i) => i.kind === "choice")
        .map((i) => i.kind === "choice" && i.detail);
    expect(detail()).toEqual(["Co-host 2", "Co-host 1"]);
    // The room's order moved on (or never changed and the wait ran out): the picker shows the room's.
    c.st.coHostsSent = { ...c.st.coHostsSent!, until: 0 };
    expect(detail()).toEqual(["Not a co-host", "Co-host 1"]);
  });

  it("offers nothing in an Epic room", () => {
    expect(hostingGroups(ctx({ epic: {} as never }).ctx)).toEqual([]);
  });

  it("offers the hand-over choices only while a game is started and unfinished, and says why otherwise", () => {
    const view = (over: Partial<RoomState>) => {
      const items = hostingGroups(ctx(over).ctx)[1]!.items;
      return {
        note: items.find((i) => i.kind === "text"),
        pressable: items.filter((i) => i.kind === "choice").map((i) => i.kind === "choice" && i.pressable),
      };
    };
    const before = view({ started: false });
    expect(before.pressable).toEqual([false, false]);
    expect(before.note).toMatchObject({ text: "Hand over once the game starts." });
    expect(view({}).pressable).toEqual([true, true]);
    const after = view({ gameOver: true });
    expect(after.pressable).toEqual([false, false]);
    expect(after.note).toMatchObject({ text: "The game is over, so there is nothing to hand over." });
  });

  it("asks before handing over, and sends handOffHost only on confirm", () => {
    const c = ctx({});
    hostingGroups(c.ctx);
    c.actions.get("handover:s2")!();
    expect(c.api.handOffHost).not.toHaveBeenCalled();
    const [title, body, confirm, run] = c.ops.confirm.mock.calls[0]!;
    expect([title, body, confirm]).toEqual([
      "Hand over hosting?",
      "Name s2 will host this game. You stay seated as a guest.",
      "Hand over",
    ]);
    run();
    expect(c.api.handOffHost).toHaveBeenCalledWith("t1", "s2");
  });

  it("shows Handing over and turns the rows off while a hand-over is in flight", () => {
    const c = ctx({ hostSlots: { t1: { state: "handing-over", gen: 1, tried: [], order: [] } } });
    const items = hostingGroups(c.ctx)[1]!.items;
    expect(items[0]).toMatchObject({ kind: "text", text: "Handing over…" });
    expect(
      items.filter((item) => item.kind === "choice").every((item) => item.kind === "choice" && !item.pressable),
    ).toBe(true);
  });
});

describe("the hand-over banner model", () => {
  it("wires Host this game to claimHost at the slot's generation", () => {
    const c = ctx({
      role: "guest",
      seats: [seat("s1", { mine: true })],
      hostSlots: { t1: { state: "vacant", gen: 4, tried: [], order: [], claimsFrom: 0 } },
    });
    const banner = hostBannerModel(c.ctx, 1000)!;
    expect(banner.claim?.stop).toBe(HOST_CLAIM_KEY);
    c.actions.get(HOST_CLAIM_KEY)!();
    expect(c.api.claimHost).toHaveBeenCalledWith("t1", 4);
  });

  it("wires Decline on an offer to declineHost", () => {
    const offer = { slot: "t1", gen: 2, count: 1, epoch: 0, gid: "g", collect: false, until: 9 };
    const c = ctx({
      role: "guest",
      hostOffer: offer,
      hostSlots: { t1: { state: "offered", gen: 2, tried: [], order: [] } },
    });
    const banner = hostBannerModel(c.ctx, 0)!;
    expect(banner.kind).toBe("offer");
    expect(banner.decline?.stop).toBe(HOST_DECLINE_KEY);
    c.actions.get(HOST_DECLINE_KEY)!();
    expect(c.api.declineHost).toHaveBeenCalledWith("t1", 2, "declined");
  });

  it("is null when the host is present and nothing changed", () => {
    expect(
      hostBannerModel(ctx({ hostSlots: { t1: { state: "present", gen: 1, tried: [], order: [] } } }).ctx, 0),
    ).toBeNull();
  });
});
