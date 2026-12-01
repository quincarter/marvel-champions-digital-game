// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OnlineStore } from "../../shared/stores/online.store.js";
import { SCENES } from "../keys.js";
import { OnlineFlow } from "./online-flow.js";

const room = vi.hoisted(() => ({
  listener: null as null | ((state: Record<string, unknown>) => void),
  left: vi.fn(),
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
vi.mock("../../session.js", () => ({ appSession: () => ({}) }));
vi.mock("../resume-save.js", () => ({ resumeLocalSave: vi.fn(async () => null) }));

function setup(alive = { up: true }) {
  const store = new OnlineStore();
  const host = { launch: vi.fn(), leave: vi.fn(), stop: vi.fn(), isActive: () => false };
  const flow = new OnlineFlow({
    host: host as never,
    store,
    alive: () => alive.up,
    restoreCode: () => undefined,
  });
  return { flow, store, host, alive };
}

beforeEach(() => {
  room.listener = null;
  room.left.mockClear();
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

  it("stop() drops the listener", () => {
    const { flow } = setup();
    flow.host();
    flow.stop();
    expect(room.listener).toBeNull();
  });
});
