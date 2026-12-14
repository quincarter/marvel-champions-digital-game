import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, type RoomState } from "../live/room-state.js";

/**
 * Single player and offline play never fetch the ready check's scene (#1490): `room-notice-watch` loads
 * `./room-ready-toast.js` with a dynamic import only once a room that offers ready checks is up. The module's factory
 * below runs at that import, so `loaded` counts how often it was fetched.
 */
const hoisted = vi.hoisted(() => ({
  loaded: vi.fn(),
  started: vi.fn(),
  stopped: vi.fn(),
  listeners: new Set<(state: unknown) => void>(),
  current: { value: null as unknown },
}));

vi.mock("./room-ready-toast.js", () => {
  hoisted.loaded();
  return {
    startReadyCheckFeed: () => {
      hoisted.started();
      return hoisted.stopped;
    },
  };
});
vi.mock("./room-host-feed.js", () => ({ startRoomHostFeed: () => () => {} }));
vi.mock("../platform/room.js", () => ({
  leaveEndedRoom: () => {},
  roomState: () => hoisted.current.value,
  onRoomState: (listener: (state: unknown) => void) => {
    hoisted.listeners.add(listener);
    listener(hoisted.current.value);
    return () => hoisted.listeners.delete(listener);
  },
}));
vi.mock("../platform/room-continue.js", () => ({ keepClosedRoomGame: () => Promise.resolve(null) }));
vi.mock("../view/room-table-setup.js", () => ({ clearRoomTable: () => {} }));
vi.mock("../ui/transitions.js", () => ({ goToScreen: () => {} }));
vi.mock("../session.js", () => ({ appSession: () => ({ music: null }) }));
vi.mock("./scene-loader.js", () => ({ sceneLoader: () => null }));

const room = (over: Partial<RoomState>): RoomState => ({ ...NO_ROOM, ...over });
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const emit = async (state: RoomState): Promise<void> => {
  hoisted.current.value = state;
  for (const listener of [...hoisted.listeners]) listener(state);
  await flush();
};

async function startWatch() {
  hoisted.current.value = NO_ROOM;
  const { startRoomNoticeWatch } = await import("./room-notice-watch.js");
  const game = { scene: { getScenes: () => [], isActive: () => false, start: () => {} } };
  return startRoomNoticeWatch(game as never);
}

beforeEach(() => {
  hoisted.loaded.mockClear();
  hoisted.started.mockClear();
  hoisted.stopped.mockClear();
  hoisted.listeners.clear();
  vi.stubGlobal("window", {});
});

describe("the ready check's scene is fetched only for a room that offers ready checks", () => {
  it("never, with no room (single player, offline)", async () => {
    const stop = await startWatch();
    await emit(NO_ROOM);
    await emit({ ...NO_ROOM, role: "none", readyCheckOffered: true });
    expect(hoisted.loaded).not.toHaveBeenCalled();
    stop();
  });

  it("never, in a room whose host does not offer them", async () => {
    const stop = await startWatch();
    await emit(room({ role: "guest", connection: "connected", readyCheckOffered: false }));
    await emit(room({ role: "host", connection: "connected", readyCheckOffered: false }));
    expect(hoisted.loaded).not.toHaveBeenCalled();
    stop();
  });

  it("once, in a room that offers them, and its feed stops when the room is left", async () => {
    const stop = await startWatch();
    await emit(room({ role: "guest", connection: "connected", readyCheckOffered: true }));
    expect(hoisted.loaded).toHaveBeenCalledTimes(1);
    expect(hoisted.started).toHaveBeenCalledTimes(1);
    await emit(room({ role: "guest", connection: "connected", readyCheckOffered: true }));
    expect(hoisted.started).toHaveBeenCalledTimes(1);
    await emit(NO_ROOM);
    expect(hoisted.stopped).toHaveBeenCalledTimes(1);
    stop();
  });
});
