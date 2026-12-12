import type Phaser from "phaser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_ROOM, NO_SEAT_MOVE, type RoomState } from "../live/room-state.js";
import { SCENES } from "./keys.js";

const live = vi.hoisted(() => ({ room: null as unknown, listeners: new Set<(room: never) => void>() }));
vi.mock("../platform/room.js", () => ({
  onRoomState: (listener: (room: never) => void) => {
    live.listeners.add(listener);
    listener(live.room as never);
    return () => live.listeners.delete(listener);
  },
}));
const { showSeatNotices } = await import("./seat-notice.js");

let rooms = 0;
let roomId = "";
const room = (moved: boolean): RoomState => ({
  ...NO_ROOM,
  role: "host",
  roomId,
  seatMove: { ...NO_SEAT_MOVE, available: true, moved: moved ? { seats: ["s1"] } : null },
});
const say = (state: RoomState): void => {
  live.room = state;
  for (const listener of live.listeners) listener(state as never);
};

/** Phaser's order: a scene's `create()` runs while what the last one's shutdown asked for is still queued. */
function game() {
  const queue: (() => void)[] = [];
  let up = false;
  let opened = 0;
  let end: (() => void) | null = null;
  const run = (): void => {
    while (queue.length > 0) queue.shift()!();
  };
  const screen = (leaving: (state: RoomState) => boolean = () => false): void => {
    const ends: (() => void)[] = [];
    const scene = {
      scene: {
        isActive: (key: string) => key === SCENES.seatMove && up,
        launch: () => queue.push(() => ((up = true), opened++)),
        stop: () => queue.push(() => (up = false)),
      },
      events: { once: (_: string, listener: () => void) => ends.push(listener) },
    };
    const last = end;
    queue.push(() => last?.());
    queue.push(() => showSeatNotices(scene as unknown as Phaser.Scene, leaving));
    end = () => ends.forEach((listener) => listener());
    run();
  };
  return {
    screen,
    run,
    sheet: () => up,
    opened: () => opened,
    close: () => (up = false),
  };
}

describe("the notice that the player's seat moved (#886)", () => {
  beforeEach(() => {
    live.listeners.clear();
    roomId = `room-${++rooms}`;
    live.room = room(false);
  });

  it("opens once for a move, however often the room speaks", () => {
    const g = game();
    g.screen();
    expect(g.sheet()).toBe(false);
    say(room(true));
    g.run();
    expect(g.sheet()).toBe(true);
    g.close();
    say(room(true));
    g.run();
    expect(g.opened()).toBe(1);
  });

  it("is still up on the game's next screen when nobody has answered it", () => {
    const g = game();
    g.screen();
    say(room(true));
    g.run();
    g.screen();
    expect(g.sheet()).toBe(true);
  });

  it("does not come back on the next screen once it was closed", () => {
    const g = game();
    g.screen();
    say(room(true));
    g.run();
    g.close();
    g.screen();
    expect(g.sheet()).toBe(false);
  });

  it("waits for the view the room calls for", () => {
    live.room = room(true);
    const g = game();
    g.screen(() => true);
    expect(g.sheet()).toBe(false);
    g.screen();
    expect(g.sheet()).toBe(true);
  });
});
