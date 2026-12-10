/**
 * The between-scenarios sends of `platform/room.ts` (docs/online-campaigns.md section 5.6 task 4): the host's state and
 * results go out only from a connected host; a guest's answer, edit and mark carry a fresh ref and settle on the host's
 * matching `campaign-result`, or on the timeout.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../live/room-state.js";

const posted: { kind: string; [key: string]: unknown }[] = [];
let stateListener: ((state: RoomState) => void) | null = null;
let relay: ((message: unknown) => void) | null = null;
vi.mock("./live-watch.js", () => ({
  postRoomCommand: (message: { kind: string }) => {
    posted.push(message);
    return true;
  },
  onCampaignRelay: (listener: (message: unknown) => void) => {
    relay = listener;
    return () => {};
  },
  setRoomDecksListener: () => {},
  setChatPopoutListener: () => {},
  setChatSentListener: () => {},
  setRoomStateListener: (l: (state: RoomState) => void) => {
    stateListener = l;
  },
}));
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { onlineName: "x" } }) }));

const room = (
  role: RoomState["role"],
  connection: RoomState["connection"] = "connected",
  seated = true,
): RoomState => ({
  ...NO_ROOM,
  role,
  connection,
  seats: seated ? [{ id: "h2", mine: true } as RoomState["seats"][number]] : [],
});
const between = { runId: "r1", rev: 2, step: "aftermath" as const, prompts: [], proposals: [], locked: [], seats: [] };

describe("the between-scenarios sends", () => {
  beforeEach(() => {
    posted.length = 0;
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("the host sends the state and results while connected, and a guest sends neither", async () => {
    const r = await import("./room.js");
    stateListener?.(room("host"));
    expect(r.sendCampaignBetween(between)).toBe(true);
    expect(r.sendCampaignResult({ runId: "r1", rev: 2, ref: 1, seat: "h2", to: "p1" })).toBe(true);
    expect(posted.map((m) => m.kind)).toEqual(["room-campaign-between", "room-campaign-result"]);
    stateListener?.(room("host", "reconnecting"));
    expect(r.sendCampaignBetween(between)).toBe(false);
    stateListener?.(room("guest"));
    expect(r.sendCampaignBetween(between)).toBe(false);
    expect(r.sendCampaignResult({ runId: "r1", rev: 2, ref: 1, seat: "h2", to: "p1" })).toBe(false);
    expect(posted).toHaveLength(2);
  });

  it("a guest's request carries a fresh integer ref and settles on the matching result", async () => {
    const r = await import("./room.js");
    stateListener?.(room("guest"));
    const first = r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: ["a"] });
    const second = r.sendCampaignMark({ runId: "r1", rev: 2, seat: "h2", proposalKey: "p", mark: "wait" });
    const [a, b] = posted;
    expect(a).toMatchObject({ kind: "room-campaign-answer", key: "k", picked: ["a"] });
    expect(b).toMatchObject({ kind: "room-campaign-mark", seat: "h2", mark: "wait" });
    expect(Number.isInteger(a!.ref)).toBe(true);
    expect(b!.ref).not.toBe(a!.ref);
    relay?.({
      kind: "campaign-result",
      runId: "r1",
      rev: 2,
      ref: b!.ref,
      seat: "h2",
      refused: "stale",
      reason: "moved",
    });
    relay?.({ kind: "campaign-result", runId: "r1", rev: 2, ref: a!.ref, seat: "h2" });
    await expect(second).resolves.toEqual({ ok: false, refused: "stale", reason: "moved" });
    await expect(first).resolves.toEqual({ ok: true });
  });

  it("a result addressed to another participant never settles this guest's request", async () => {
    const r = await import("./room.js");
    stateListener?.({ ...room("guest"), me: { id: "p1" } as RoomState["me"] });
    const mine = r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: ["a"] });
    const ref = posted.at(-1)!.ref;
    // Someone else's result that happens to carry the same ref.
    relay?.({ kind: "campaign-result", runId: "r1", rev: 2, ref, seat: "h2", to: "p2", refused: "stale" });
    vi.advanceTimersByTime(1);
    relay?.({ kind: "campaign-result", runId: "r1", rev: 2, ref, seat: "h2", to: "p1" });
    await expect(mine).resolves.toEqual({ ok: true });
  });

  it("a result with no addressee settles the request when this device has an id", async () => {
    const r = await import("./room.js");
    stateListener?.({ ...room("guest"), me: { id: "p1" } as RoomState["me"] });
    const mine = r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: ["a"] });
    const ref = posted.at(-1)!.ref;
    relay?.({ kind: "campaign-result", runId: "r1", rev: 2, ref, seat: "h2" });
    await expect(mine).resolves.toEqual({ ok: true });
  });

  it("onCampaignBetweenAck reports the room's echo of the host's own publish once per new seq", async () => {
    const r = await import("./room.js");
    const heard: { runId: string; rev: number; seq: number }[] = [];
    stateListener?.(room("host"));
    const off = r.onCampaignBetweenAck((ack) => heard.push(ack));
    const echoed = (seq?: number) =>
      stateListener?.({
        ...room("host"),
        campaignBetween: { ...between, ...(seq === undefined ? {} : { seq }) } as RoomState["campaignBetween"],
      });
    echoed();
    echoed(5);
    echoed(5);
    echoed(6);
    off();
    echoed(7);
    expect(heard).toEqual([
      { runId: "r1", rev: 2, seq: 5, content: expect.objectContaining({ runId: "r1", seq: 5 }) },
      { runId: "r1", rev: 2, seq: 6, content: expect.objectContaining({ runId: "r1", seq: 6 }) },
    ]);
  });

  it("an unanswered request times out, and one sent outside a connected guest is unsent", async () => {
    const r = await import("./room.js");
    stateListener?.(room("guest"));
    const waiting = r.sendCampaignEdit({ runId: "r1", rev: 2, edit: "freeze" });
    expect(posted.at(-1)).toMatchObject({ kind: "room-campaign-edit", edit: "freeze" });
    vi.advanceTimersByTime(60_000);
    await expect(waiting).resolves.toEqual({ ok: false, refused: "timeout" });
    stateListener?.(room("host"));
    const before = posted.length;
    await expect(r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: [] })).resolves.toEqual({
      ok: false,
      refused: "unsent",
    });
    expect(posted).toHaveLength(before);
  });

  it("a guest with no seat is unsent up front, and a room refusal settles only the request whose ref it echoes", async () => {
    const r = await import("./room.js");
    stateListener?.(room("guest", "connected", false));
    const before = posted.length;
    await expect(r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: [] })).resolves.toEqual({
      ok: false,
      refused: "unsent",
    });
    expect(posted).toHaveLength(before);
    stateListener?.(room("guest"));
    const first = r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: [] });
    const second = r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "j", picked: [] });
    const [a, b] = posted.slice(-2);
    // Unrelated refusals (no ref) settle nothing, whatever the reason.
    stateListener?.({ ...room("guest"), refusal: { reason: "rate-limited", seq: 100 } });
    stateListener?.({ ...room("guest"), refusal: { reason: "campaign", seq: 101 } });
    stateListener?.({ ...room("guest"), refusal: { reason: "full", ref: a!.ref as number, seq: 102 } });
    // The refusal that echoes the second request's ref settles that one only.
    stateListener?.({ ...room("guest"), refusal: { reason: "campaign", ref: b!.ref as number, seq: 103 } });
    await expect(second).resolves.toEqual({ ok: false, refused: "campaign" });
    // Heard again with the same seq: nothing more.
    stateListener?.({ ...room("guest"), refusal: { reason: "out-of-order", ref: a!.ref as number, seq: 103 } });
    stateListener?.({ ...room("guest"), refusal: { reason: "out-of-order", ref: a!.ref as number, seq: 104 } });
    await expect(first).resolves.toEqual({ ok: false, refused: "out-of-order" });
  });

  it("a room that ends drops the waits, and the host hears each relayed request", async () => {
    const r = await import("./room.js");
    stateListener?.(room("guest"));
    const waiting = r.sendCampaignAnswer({ runId: "r1", rev: 2, key: "k", picked: [] });
    stateListener?.(room("guest", "ended"));
    await expect(waiting).resolves.toEqual({ ok: false, refused: "dropped" });
    const heard: unknown[] = [];
    const stop = r.onCampaignRequest((m) => heard.push(m));
    const request = { kind: "campaign-mark", runId: "r1", rev: 2, ref: 1, seat: "h2", proposalKey: "p", mark: "fine" };
    relay?.(request);
    stop();
    relay?.(request);
    expect(heard).toEqual([request]);
  });
});
