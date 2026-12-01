// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoomDeckPickerStore } from "../../shared/stores/room-deck-picker.store.js";
import { SCENES } from "../keys.js";
import { PickerFlow } from "./picker-flow.js";

const room = vi.hoisted(() => ({ listener: null as null | ((state: Record<string, unknown>) => void) }));

vi.mock("../../platform/room.js", () => ({
  roomState: () => ({ role: "guest", connection: "connected", seats: [] }),
  onRoomState: (fn: (state: Record<string, unknown>) => void) => {
    room.listener = fn;
    return () => {
      room.listener = null;
    };
  },
}));
vi.mock("@mc/ui", () => ({ cancelPressesWithin: vi.fn() }));
vi.mock("./picker-send.js", () => ({ sendDeck: vi.fn() }));

function setup(alive = { up: true }) {
  const store = new RoomDeckPickerStore({ seat: "s1", preset: false });
  const host = { leave: vi.fn() };
  const flow = new PickerFlow({
    host: host as never,
    store,
    alive: () => alive.up,
    afterRender: async () => true,
    focused: () => null,
    focusKey: () => undefined,
    field: () => null,
    page: () => null,
    releaseCaret: () => undefined,
  });
  return { flow, store, host, alive };
}

beforeEach(() => {
  room.listener = null;
});

describe("PickerFlow", () => {
  it("a seat that is no longer the player's sends them back to the lobby once", () => {
    const { flow, host } = setup();
    flow.listen();
    const gone = { role: "guest", connection: "connected", seats: [] };
    room.listener?.(gone);
    room.listener?.(gone);
    expect(host.leave).toHaveBeenCalledTimes(1);
    expect(host.leave).toHaveBeenCalledWith(SCENES.roomLobby);
  });

  it("does nothing for a room update after the page is gone", () => {
    const { flow, host, alive } = setup();
    flow.listen();
    alive.up = false;
    room.listener?.({ role: "none", connection: "ended", seats: [] });
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("stop() drops the listener and voids a deck on its way", () => {
    const { flow, store } = setup();
    flow.listen();
    const gen = store.pickGen;
    flow.stop();
    expect(room.listener).toBeNull();
    expect(store.picking).toBe(false);
    expect(store.pickGen).toBeGreaterThan(gen);
  });

  it("a note's timer never fires after stop()", () => {
    vi.useFakeTimers();
    try {
      const { flow, store } = setup();
      store.rows = [{ id: "x", seatable: false, checking: true }] as never;
      // A deck that cannot be used says why through the note.
      flow.handle({ type: "pick", id: "x" } as never);
      expect(store.note).not.toBeNull();
      flow.stop();
      const before = store.revision;
      vi.advanceTimersByTime(10_000);
      expect(store.revision).toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });
});
