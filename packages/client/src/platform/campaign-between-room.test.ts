/**
 * The host's between driver wired to the room: the starter is registered while this device hosts a bound run, the driver
 * gets the room's send, request and refusal seams, and the roster change reaches it.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BetweenSession } from "../campaign/between-session.js";
import { betweenHostStarter } from "../campaign/room-binding.js";
import type { BetweenHostDeps } from "../live/campaign-between-host.js";
import { NO_ROOM, type RoomState } from "../live/room-state.js";

const sent: unknown[] = [];
let requestHandler: ((message: unknown) => void) | null = null;
let current: RoomState = NO_ROOM;
const roomListeners = new Set<(state: RoomState) => void>();
vi.mock("./room.js", () => ({
  roomState: () => current,
  onRoomState: (listener: (state: RoomState) => void) => {
    roomListeners.add(listener);
    listener(current);
    return () => roomListeners.delete(listener);
  },
  onCampaignBetweenAck: () => () => {},
  onCampaignRequest: (handler: (message: unknown) => void) => {
    requestHandler = handler;
    return () => {
      requestHandler = null;
    };
  },
  sendCampaignBetween: (message: unknown) => {
    sent.push({ kind: "between", ...(message as object) });
    return true;
  },
  sendCampaignResult: (message: unknown) => {
    sent.push({ kind: "result", ...(message as object) });
    return true;
  },
}));
vi.mock("../session.js", () => ({ campaignService: () => ({}) }));
vi.mock("../content/campaign-pool.js", () => ({ campaignPool: () => [] }));
vi.mock("../campaign/pack-campaigns.js", () => ({
  campaignDefinitionIn: () => undefined,
  campaignRecordOf: () => undefined,
}));

const started: BetweenHostDeps[] = [];
const host = { stop: vi.fn(), holdersChanged: vi.fn(), republish: vi.fn() };
vi.mock("../live/campaign-between-host.js", () => ({
  startBetweenHost: (deps: BetweenHostDeps) => (started.push(deps), host),
}));

const hosting = (over: Partial<RoomState> = {}): RoomState => ({
  ...NO_ROOM,
  role: "host",
  connection: "connected",
  ...over,
});

describe("syncBetweenHost", () => {
  beforeEach(() => {
    sent.length = 0;
    started.length = 0;
    host.stop.mockClear();
    host.holdersChanged.mockClear();
    current = NO_ROOM;
  });

  it("keeps the Aftermath's change listener on the driver across a driver restart", async () => {
    const { syncBetweenHost } = await import("./campaign-between-room.js");
    const { betweenHostControls } = await import("../campaign/room-binding.js");
    const subscribed: (() => void)[] = [];
    const off = vi.fn();
    (host as Record<string, unknown>).onChange = (listener: () => void) => (subscribed.push(listener), off);
    current = hosting();
    syncBetweenHost(current, "run-1");
    const starter = betweenHostStarter()!;
    starter({ runId: "run-1" } as BetweenSession);
    const listener = vi.fn();
    const stop = betweenHostControls()!.onChange(listener);
    expect(subscribed).toEqual([listener]);
    // A new run starts a new driver: the same listener is attached to it again, the old subscription dropped.
    starter({ runId: "run-2" } as BetweenSession);
    expect(subscribed).toEqual([listener, listener]);
    expect(off).toHaveBeenCalledTimes(1);
    stop();
    expect(off).toHaveBeenCalledTimes(2);
    syncBetweenHost(current, null);
  });

  it("registers the starter for a host bound to a run, and clears it (stopping the driver) otherwise", async () => {
    const { syncBetweenHost, currentBetweenHost } = await import("./campaign-between-room.js");
    syncBetweenHost(NO_ROOM, null);
    expect(betweenHostStarter()).toBeNull();
    current = hosting();
    syncBetweenHost(current, "run-1");
    const starter = betweenHostStarter();
    expect(starter).not.toBeNull();
    starter!({ runId: "run-1" } as BetweenSession);
    expect(currentBetweenHost()).toBe(host);
    syncBetweenHost(current, null);
    expect(betweenHostStarter()).toBeNull();
    expect(host.stop).toHaveBeenCalledTimes(1);
    expect(currentBetweenHost()).toBeNull();
    // A guest never registers one, even for a run its room names.
    syncBetweenHost({ ...NO_ROOM, role: "guest", connection: "connected" }, "run-1");
    expect(betweenHostStarter()).toBeNull();
  });

  it("gives the driver the room's sends and requests, and a refused publish", async () => {
    const { syncBetweenHost } = await import("./campaign-between-room.js");
    current = hosting();
    syncBetweenHost(current, "run-1");
    betweenHostStarter()!({ runId: "run-1" } as BetweenSession);
    const deps = started[0]!;
    deps.send({
      kind: "campaign-between",
      runId: "run-1",
      rev: 1,
      step: "done",
      prompts: [],
      proposals: [],
      locked: [],
      seats: [],
    });
    deps.send({ kind: "campaign-result", runId: "run-1", rev: 1, ref: 2, seat: "h2", to: "g1" });
    expect(sent).toEqual([
      { kind: "between", runId: "run-1", rev: 1, step: "done", prompts: [], proposals: [], locked: [], seats: [] },
      { kind: "result", runId: "run-1", rev: 1, ref: 2, seat: "h2", to: "g1" },
    ]);
    const heard: unknown[] = [];
    deps.onRequest((message) => heard.push(message));
    requestHandler?.({ kind: "campaign-edit", runId: "run-1", rev: 1, ref: 3, seat: "h2", edit: "freeze" });
    expect(heard).toEqual([{ kind: "campaign-edit", runId: "run-1", rev: 1, ref: 3, seat: "h2", edit: "freeze" }]);
    // Without the campaign's content the judge refuses rather than letting a deck through.
    expect(deps.judge({ campaignId: "x" } as never).deck(1, {} as never)).toMatch(/cannot be edited/);
    const refused = vi.fn();
    deps.onPublishRefused!(refused);
    for (const listener of roomListeners) listener({ ...current, refusal: { reason: "not-allowed", seq: 1 } });
    expect(refused).not.toHaveBeenCalled();
    for (const listener of roomListeners) listener({ ...current, refusal: { reason: "rate-limited", seq: 2 } });
    expect(refused).toHaveBeenCalledTimes(1);
  });

  it("stops the old driver when the host binds another run", async () => {
    const { syncBetweenHost, currentBetweenHost } = await import("./campaign-between-room.js");
    current = hosting();
    syncBetweenHost(current, "run-1");
    betweenHostStarter()!({ runId: "run-1" } as BetweenSession);
    syncBetweenHost(current, "run-1");
    expect(host.stop).not.toHaveBeenCalled();
    syncBetweenHost(current, "run-2");
    expect(host.stop).toHaveBeenCalledTimes(1);
    expect(currentBetweenHost()).toBeNull();
    expect(betweenHostStarter()).not.toBeNull();
  });

  it("tells a running driver when the seats' holders change", async () => {
    const { syncBetweenHost } = await import("./campaign-between-room.js");
    current = hosting();
    syncBetweenHost(current, "run-1");
    betweenHostStarter()!({ runId: "run-1" } as BetweenSession);
    syncBetweenHost(current, "run-1");
    expect(host.holdersChanged).not.toHaveBeenCalled();
    const seat = { id: "h1", holder: "g", holderName: "G", away: true } as RoomState["seats"][number];
    current = hosting({ seats: [seat] });
    syncBetweenHost(current, "run-1");
    expect(host.holdersChanged).toHaveBeenCalledTimes(1);
  });
});
