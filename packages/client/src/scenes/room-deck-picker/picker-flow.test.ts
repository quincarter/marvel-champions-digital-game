// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouteVisit } from "../../router/route-visit.js";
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
  // `alive` is the scene behind the page; the visit is the page's own.
  const host = { leave: vi.fn(), alive: () => alive.up };
  const visit = new RouteVisit();
  const flow = new PickerFlow({
    host: host as never,
    store,
    visit,
    afterRender: async () => true,
    focused: () => null,
    focusKey: () => undefined,
    field: () => null,
    page: () => null,
    releaseCaret: () => undefined,
  });
  return { flow, store, host, alive, visit };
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

  it("does nothing for a room update once the scene is down", () => {
    const { flow, host, alive } = setup();
    flow.listen();
    alive.up = false;
    room.listener?.({ role: "none", connection: "ended", seats: [] });
    expect(host.leave).not.toHaveBeenCalled();
  });

  it("the visit's end drops the listener and voids a deck on its way", () => {
    const { flow, store, visit } = setup();
    flow.listen();
    const gen = store.pickGen;
    visit.end();
    expect(room.listener).toBeNull();
    expect(store.picking).toBe(false);
    expect(store.pickGen).toBeGreaterThan(gen);
  });

  it("a note's timer never fires after the visit ended", () => {
    vi.useFakeTimers();
    try {
      const { flow, store, visit } = setup();
      store.rows = [{ id: "x", seatable: false, checking: true }] as never;
      // A deck that cannot be used says why through the note.
      flow.handle({ type: "pick", id: "x" } as never);
      expect(store.note).not.toBeNull();
      visit.end();
      const before = store.revision;
      vi.advanceTimersByTime(10_000);
      expect(store.revision).toBe(before);
    } finally {
      vi.useRealTimers();
    }
  });

  it("a reload that answers after the visit ended opens nothing", async () => {
    const { flow, store, visit } = setup();
    let finish: () => void = () => undefined;
    store.decks = {
      reload: () => new Promise<void>((resolve) => (finish = resolve)),
      has: () => true,
      askStatuses: vi.fn(),
    } as never;
    void flow.reload("d1");
    visit.end();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(store.selected).toBeNull();
  });
});
