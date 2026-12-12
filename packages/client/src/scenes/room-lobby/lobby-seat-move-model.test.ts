import { describe, expect, it, vi } from "vitest";
import { NO_ROOM, NO_SEAT_MOVE, type RoomState } from "../../live/room-state.js";
import type { ModelCtx } from "./lobby-buttons.js";
import {
  SEAT_CLAIM_KEY,
  SEAT_CLOSE_KEY,
  SEAT_OPEN_KEY,
  seatBannerModel,
  seatMoveGroups,
} from "./lobby-seat-move-model.js";

function ctx(over: Partial<RoomState>, seatMove: Partial<RoomState["seatMove"]> = {}) {
  const room = {
    ...NO_ROOM,
    role: "guest",
    connection: "connected",
    mySeats: ["s1"],
    seatMove: { ...NO_SEAT_MOVE, available: true, ...seatMove },
    ...over,
  } as RoomState;
  const api = { claimSeats: vi.fn(), dismissSeatMove: vi.fn(), requestSeatCode: vi.fn() };
  const ops = { openSeatMove: vi.fn() };
  const actions = new Map<string, () => void>();
  return { ctx: { st: { room }, api, ops, actions } as unknown as ModelCtx, api, ops, actions };
}

const phone = { platform: "android", form: "phone" } as const;

describe("the lobby's seat banner", () => {
  it("is absent when there is nothing to say, and with no room", () => {
    expect(seatBannerModel(ctx({}).ctx)).toBeNull();
    expect(seatBannerModel(ctx({ role: "none" }, { elsewhere: { seats: ["s1"] } }).ctx)).toBeNull();
  });

  it("offers Continue here for a seat held on another device, and claims on a press", () => {
    const c = ctx({}, { elsewhere: { seats: ["s1"], device: phone } });
    const banner = seatBannerModel(c.ctx)!;
    expect(banner.kind).toBe("elsewhere");
    expect(banner.claim).toMatchObject({ stop: SEAT_CLAIM_KEY, label: "Continue here" });
    expect(banner.close).toBeNull();
    c.actions.get(SEAT_CLAIM_KEY)!();
    expect(c.api.claimSeats).toHaveBeenCalledOnce();
  });

  it("says the seat moved, with Take it back only when the player can claim it", () => {
    const signedIn = seatBannerModel(
      ctx({ mySeats: [] }, { moved: { seats: ["s1"], device: phone }, elsewhere: { seats: ["s1"], device: phone } })
        .ctx,
    )!;
    expect(signedIn.kind).toBe("moved");
    expect(signedIn.claim?.label).toBe("Take it back");
    const byCode = seatBannerModel(ctx({ mySeats: [] }, { moved: { seats: ["s1"] } }).ctx)!;
    expect(byCode.claim).toBeNull();
  });

  it("tells a problem with Close, which dismisses it", () => {
    const c = ctx({}, { problem: { what: "claim", reason: "claimed", seq: 1 } });
    const banner = seatBannerModel(c.ctx)!;
    expect(banner.kind).toBe("problem");
    expect(banner.close).toMatchObject({ stop: SEAT_CLOSE_KEY, label: "Close" });
    c.actions.get(SEAT_CLOSE_KEY)!();
    expect(c.api.dismissSeatMove).toHaveBeenCalledOnce();
  });

  it("shows a claim under way with no buttons", () => {
    const banner = seatBannerModel(ctx({}, { claiming: true }).ctx)!;
    expect(banner).toMatchObject({ kind: "moving", claim: null, close: null });
  });
});

describe("the lobby's Your seat group", () => {
  it("is offered to a guest and to a host holding a seat, and opens the sheet", () => {
    for (const role of ["guest", "host"] as const) {
      const c = ctx({ role });
      const [group] = seatMoveGroups(c.ctx);
      expect(group?.heading).toBe("Your seat");
      expect(group?.items.map((item) => item.kind)).toEqual(["text", "action"]);
      c.actions.get(SEAT_OPEN_KEY)!();
      expect(c.ops.openSeatMove).toHaveBeenCalledOnce();
    }
  });

  it("is absent without a seat, a room that can move one, or a room", () => {
    expect(seatMoveGroups(ctx({ mySeats: [] }).ctx)).toEqual([]);
    expect(seatMoveGroups(ctx({}, { available: false }).ctx)).toEqual([]);
    expect(seatMoveGroups(ctx({ role: "none" }).ctx)).toEqual([]);
  });
});
