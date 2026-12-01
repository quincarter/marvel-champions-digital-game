// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
import { OnlineStore } from "../../shared/stores/online.store.js";
import { SCENES } from "../keys.js";
import { OnlineFlow } from "./online-flow.js";

const room = vi.hoisted(() => ({
  listener: null as null | ((state: Record<string, unknown>) => void),
  left: vi.fn(),
}));
const session = vi.hoisted(() => ({
  guidedRun: false,
  store: {
    resume: null as unknown as (id: string) => Promise<void>,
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
vi.mock("../../session.js", () => ({ appSession: () => session }));
vi.mock("../resume-save.js", () => ({ resumeLocalSave: vi.fn(async () => null) }));

function setup(alive = { up: true }) {
  const store = new OnlineStore();
  // `alive` is the scene behind the page; the visit is the page's own.
  const host = { launch: vi.fn(), leave: vi.fn(), stop: vi.fn(), isActive: () => false, alive: () => alive.up };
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
});

describe("OnlineFlow continuing a closed room's game in single player", () => {
  function deferredResume() {
    let finish: () => void = () => undefined;
    const resume = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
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
    void flow.continueSingle("g1");
    visit.end();
    resume.finish();
    // The guarded await never settles after the end: give the resume every chance to answer.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("a visit after the one that started a resume is not held by it", async () => {
    session.store.state = { status: "ready", game: null };
    const first = setup();
    deferredResume();
    void first.flow.continueSingle("g1");
    first.visit.end();
    // Play online entered again: the new visit's flow answers Back at once.
    const second = setup();
    second.flow.heard({ type: "back" } as never);
    expect(second.host.leave).toHaveBeenCalledWith(SCENES.title);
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

  it("the visit's end drops the listener", () => {
    const { flow, visit } = setup();
    flow.host();
    visit.end();
    expect(room.listener).toBeNull();
  });
});
