// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { OnlineStore } from "../../shared/stores/online.store.js";
import { SessionStore } from "../../store/session-store.js";
import { setBeforeResume } from "../../store/resume-hook.js";
import { SCENES } from "../keys.js";
import { OnlineFlow } from "./online-flow.js";

const room = vi.hoisted(() => ({
  listener: null as null | ((state: Record<string, unknown>) => void),
  left: vi.fn(),
}));
const session = vi.hoisted(() => ({
  guidedRun: false,
  store: {
    resume: null as unknown as (id: string, options?: { signal?: AbortSignal }) => Promise<boolean>,
    state: { status: "ready", game: null } as { status: string; game: unknown; error?: string },
  },
}));

vi.mock("../../platform/room.js", () => ({
  hostRoom: vi.fn(async () => undefined),
  joinRoom: vi.fn(async () => undefined),
  rejoinRoom: vi.fn(async () => undefined),
  leaveRoom: () => room.left(),
  onlineName: () => "Bob",
  onRoomState: (fn: (state: Record<string, unknown>) => void) => {
    room.listener = fn;
    return () => {
      room.listener = null;
    };
  },
  onRejoinGame: () => () => undefined,
  roomState: () => ({ connection: "idle" }),
}));
const bind = vi.hoisted(() => ({ hostCampaignRun: vi.fn(async (_runId: string) => ({ ok: true })) }));
vi.mock("../../platform/campaign-room.js", () => bind);
vi.mock("../../platform/recent-rooms.js", () => ({
  rememberRoom: vi.fn(),
  forgetRoom: vi.fn(),
  roomIsOver: () => false,
}));
vi.mock("../../platform/game-address.js", () => ({ clearGameAddress: vi.fn(), suppressGameAddress: vi.fn() }));
vi.mock("../../platform/room-address.js", () => ({ clearRoomAddress: vi.fn() }));
vi.mock("../../platform/seat-play.js", () => ({ leaveSeatGame: vi.fn() }));
vi.mock("../../guide/guide-store.js", () => ({ setGuideRunLevelOverride: vi.fn() }));
vi.mock("../../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://sync.example" }));
vi.mock("../../platform/room-server.js", () => ({ roomServiceUrl: () => "https://sync.example" }));
vi.mock("../../session.js", () => ({ appSession: () => session }));
vi.mock("../resume-save.js", () => ({ resumeLocalSave: vi.fn(async () => null) }));

function setup(alive = { up: true }) {
  const store = new OnlineStore();
  // `alive` is the scene behind the page; the visit is the page's own.
  const host = {
    launch: vi.fn(),
    leave: vi.fn(),
    stopOwn: vi.fn(),
    onceGame: vi.fn(() => () => undefined),
    isActive: () => false,
    alive: () => alive.up,
  };
  const visit = new RouteVisit();
  const flow = new OnlineFlow({
    host: host as never,
    store,
    visit,
    restoreCode: () => undefined,
  });
  return { flow, store, host, alive, visit };
}

beforeEach(() => {
  room.listener = null;
  room.left.mockClear();
  bind.hostCampaignRun.mockClear();
});

describe("OnlineFlow continuing a closed room's game in single player", () => {
  function deferredResume() {
    let finish: () => void = () => undefined;
    const resume = vi.fn(
      (_id: string, _options?: { signal?: AbortSignal }) =>
        new Promise<boolean>((resolve) => {
          finish = () => resolve(true);
        }),
    );
    session.store.resume = resume;
    return { resume, finish: () => finish() };
  }

  it("holds Host, Join, Back and a second Continue while the resume runs, then opens the board", async () => {
    session.store.state = { status: "ready", game: null };
    const { flow, host, store } = setup();
    const resume = deferredResume();
    const done = flow.continueSingle("g1");
    flow.heard({ type: "host" } as never);
    flow.heard({ type: "join" } as never);
    flow.heard({ type: "back" } as never);
    flow.heard({ type: "live", target: "ABC123" } as never);
    void flow.continueSingle("g2");
    expect(store.busy).toBeNull();
    expect(resume.resume).toHaveBeenCalledTimes(1);
    expect(host.leave).not.toHaveBeenCalled();
    resume.finish();
    await done;
    expect(host.leave).toHaveBeenCalledWith(SCENES.board);
    // The block is over: Back works again.
    flow.heard({ type: "back" } as never);
    expect(host.leave).toHaveBeenLastCalledWith(SCENES.title);
  });

  it("a failed resume says so, leaves nothing blocked and navigates nowhere", async () => {
    session.store.state = { status: "failed", game: null };
    const { flow, host, store } = setup();
    const resume = deferredResume();
    const done = flow.continueSingle("g1");
    resume.finish();
    await done;
    expect(store.message).not.toBeNull();
    expect(host.leave).not.toHaveBeenCalled();
    flow.heard({ type: "host" } as never);
    expect(store.busy).toBe("host");
  });

  it("a resume that answers after the page's visit ended navigates nowhere", async () => {
    session.store.state = { status: "ready", game: null };
    const { flow, host, visit } = setup();
    const resume = deferredResume();
    const done = flow.continueSingle("g1");
    visit.end();
    resume.finish();
    // The guarded await rejects with the visit's end, which the flow swallows: the call settles, quietly.
    await expect(done).resolves.toBeUndefined();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("hands the resume the visit's signal, so the shared store drops it with the page", () => {
    session.store.state = { status: "ready", game: null };
    const { flow, visit } = setup();
    const resume = deferredResume();
    void flow.continueSingle("g1");
    expect(resume.resume.mock.calls[0]![1]?.signal).toBe(visit.signal);
  });

  it("a deferred resume followed by a new session operation never installs the stale game (#1106 review)", async () => {
    const landed: string[] = [];
    let release: () => void = () => undefined;
    // Device sync is slow: the resume is queued on the shared store, not yet at the host.
    setBeforeResume(() => new Promise<void>((resolve) => (release = resolve)));
    const update = { state: { rng: { draws: 0 } }, events: [], version: 0 };
    const shared = new SessionStore({
      subscribe: () => () => undefined,
      resume: async (id: string) => (landed.push(id), update),
      start: async () => (landed.push("start"), update),
    } as never);
    const previous = session.store;
    session.store = shared as never;
    try {
      const { flow, host, visit } = setup();
      const done = flow.continueSingle("g1");
      // A forced route change ends the page, and another screen starts a game on the same session.
      visit.end();
      const started = shared.start({ scenarioId: "rhino", difficulty: "standard", players: [], seed: 1 } as never);
      release();
      await Promise.all([done, started]);
      expect(landed).toEqual(["start"]);
      expect(host.leave).not.toHaveBeenCalled();
    } finally {
      session.store = previous;
      setBeforeResume(null);
    }
  });
});

describe("OnlineFlow waiting for the room", () => {
  it("goes on to the lobby once the room is connected, once", () => {
    const { flow, host, store } = setup();
    flow.host();
    expect(store.busy).toBe("host");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby);
    // The listener is gone: a second answer opens nothing more.
    expect(room.listener).toBeNull();
  });

  it("says why a room that ended could not open, and leaves the room", () => {
    const { flow, host, store } = setup();
    flow.host();
    room.listener?.({ connection: "ended", problem: "unavailable" });
    expect(store.busy).toBeNull();
    expect(store.message).not.toBeNull();
    expect(room.left).toHaveBeenCalled();
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("does nothing for an answer that arrives after the page is gone", () => {
    const { flow, host, store, alive } = setup();
    flow.host();
    alive.up = false;
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).not.toHaveBeenCalled();
    expect(store.busy).toBe("host");
  });

  it("binds the run to the room it opened, then shows the lobby (Continue online)", async () => {
    const { flow, host } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby));
    expect(bind.hostCampaignRun).toHaveBeenCalledWith("run-7");
  });

  it("still shows the lobby when the run could not be bound, so its run picker can try again", async () => {
    bind.hostCampaignRun.mockRejectedValueOnce(new Error("lobby"));
    const { flow, host } = setup();
    flow.begin({ intent: "host", hostRun: "run-7" });
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby, { bindFailed: "error" }));
  });

  it("tells the lobby why the room refused the run (a missing pack here)", async () => {
    bind.hostCampaignRun.mockResolvedValueOnce({ ok: false, reason: "mods" } as never);
    const { flow, host } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby, { bindFailed: "mods" }));
  });

  it("says nothing when a newer pick superseded the bind", async () => {
    bind.hostCampaignRun.mockResolvedValueOnce({ ok: false, reason: "superseded" } as never);
    const { flow, host } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    await vi.waitFor(() => expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby));
  });

  it("does not bind a run for a plain host", () => {
    const { flow, host } = setup();
    flow.host();
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby);
    expect(bind.hostCampaignRun).not.toHaveBeenCalled();
  });

  it("leaves the lobby alone when Back was pressed while the run was binding", async () => {
    let finish: () => void = () => undefined;
    bind.hostCampaignRun.mockImplementationOnce(
      () => new Promise<{ ok: boolean }>((resolve) => (finish = () => resolve({ ok: true }))),
    );
    const { flow, host, store } = setup();
    flow.host("run-7");
    room.listener?.({ connection: "connected", role: "host", code: "ABC123" });
    flow.heard({ type: "back" } as never);
    expect(store.busy).toBeNull();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.leave).not.toHaveBeenCalledWith(SCENES.roomLobby);
  });

  it("the visit's end drops the listener", () => {
    const { flow, visit } = setup();
    flow.host();
    visit.end();
    expect(room.listener).toBeNull();
  });
});

describe("OnlineFlow continuing a seat from another device (#886)", () => {
  it("Continue here joins the room with continueSeat, holding only the plain room code for forgetting it", async () => {
    const { joinRoom } = await import("../../platform/room.js");
    vi.mocked(joinRoom).mockClear();
    const { flow, store } = setup();
    flow.heard({ type: "continue", target: "ABC234" });
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234", undefined, { continueSeat: true });
    expect(store.busy).toBe("join");
    expect(store.joining).toBe("ABC234");
  });

  it("does nothing while a room is opening", async () => {
    const { joinRoom } = await import("../../platform/room.js");
    const { flow, store } = setup();
    flow.host();
    vi.mocked(joinRoom).mockClear();
    flow.heard({ type: "continue", target: "ABC234" });
    expect(joinRoom).not.toHaveBeenCalled();
    expect(store.busy).toBe("host");
  });

  it("keeps a claim code out of the remembered room: a typed pair joins as it is, joining holds the room's code", async () => {
    const { joinRoom } = await import("../../platform/room.js");
    vi.mocked(joinRoom).mockClear();
    const { flow, store } = setup();
    flow.startJoin("ABC234-7K4PQ2");
    expect(joinRoom).toHaveBeenCalledExactlyOnceWith("ABC234-7K4PQ2");
    expect(store.joining).toBe("ABC234");
  });
});
