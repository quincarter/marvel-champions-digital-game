import { EventEmitter } from "node:events";
import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onPasswordDeclined, setPasswordWait } from "../platform/room-password.js";
import { SCENES } from "./keys.js";
import { roomPasswordDialog, startRoomPasswordWatch } from "./room-password.js";
import type { RoomServerData } from "./room-server.js";

const heard = vi.hoisted(() => ({
  room: null as null | ((state: { locked: boolean; server?: string | null }) => void),
  stream: null as null | ((status: { locked: string | null }) => void),
}));
vi.mock("../platform/room.js", () => ({
  onRoomState: (fn: typeof heard.room) => {
    heard.room = fn;
    return () => void (heard.room = null);
  },
}));
vi.mock("../platform/live-watch.js", () => ({
  onLiveStatus: (fn: typeof heard.stream) => {
    heard.stream = fn;
    return () => void (heard.stream = null);
  },
}));

const MINE = "https://mine.example";
const OTHER = "https://other.example";

/** The scenes that are up, and what the dialog was opened with over which of them. */
function fakeGame(...up: string[]) {
  const asked: { over: string; data: RoomServerData }[] = [];
  const events = new EventEmitter();
  const game = {
    events,
    scene: {
      getScenes: () =>
        up.map((key) => ({
          scene: {
            key,
            launch: (scene: string, data: RoomServerData) => {
              expect(scene).toBe(SCENES.roomServer);
              asked.push({ over: key, data });
            },
          },
        })),
    },
  };
  return { game: game as unknown as Phaser.Game, up, asked, frame: () => events.emit("poststep"), events };
}

let stop: (() => void) | null = null;
const start = (...up: string[]) => {
  const fake = fakeGame(...up);
  stop = startRoomPasswordWatch(fake.game);
  return fake;
};
beforeEach(() => {
  for (const who of ["room", "stream", "watch"] as const) setPasswordWait(who, null);
});
afterEach(() => {
  stop?.();
  stop = null;
});

describe("asking for a room server's password", () => {
  it("asks once for the server a room waits for, and again when it wants another one later", () => {
    const { asked, frame } = start(SCENES.roomLobby, SCENES.music);
    heard.room!({ locked: true, server: MINE });
    frame();
    heard.room!({ locked: true, server: MINE });
    frame();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({ over: SCENES.roomLobby, data: { join: { address: MINE, locked: "room" } } });
    heard.room!({ locked: false, server: MINE });
    frame();
    heard.room!({ locked: true, server: MINE });
    frame();
    expect(asked).toHaveLength(2);
  });

  it("is one question for the room and the watchers of one server, and another for another server", () => {
    const { asked, frame } = start(SCENES.board);
    heard.room!({ locked: true, server: MINE });
    heard.stream!({ locked: MINE });
    frame();
    expect(asked.map(({ data }) => data.join)).toEqual([{ address: MINE, locked: "game" }]);
    // Entered: the room hears it a moment before the watchers' side does.
    heard.room!({ locked: false, server: MINE });
    frame();
    expect(asked).toHaveLength(1);
    heard.stream!({ locked: OTHER });
    frame();
    expect(asked.at(-1)!.data.join).toEqual({ address: OTHER, locked: "game" });
  });

  it("waits for a screen to ask over", () => {
    const { asked, frame, up } = start(SCENES.boot);
    heard.stream!({ locked: MINE });
    frame();
    expect(asked).toHaveLength(0);
    up.splice(0, 1, SCENES.board);
    frame();
    expect(asked).toHaveLength(1);
  });

  it("asks nothing when it was settled within the frame, or once it has stopped", () => {
    const { asked, frame, events } = start(SCENES.title);
    heard.room!({ locked: true, server: MINE });
    heard.room!({ locked: false, server: MINE });
    frame();
    setPasswordWait("watch", MINE);
    stop!();
    frame();
    expect(asked).toHaveLength(0);
    expect(events.listenerCount("poststep")).toBe(0);
  });

  it("offers it again after Cancel for as long as something waits, and says who was waiting", () => {
    const declined = vi.fn();
    const off = onPasswordDeclined(declined);
    expect(roomPasswordDialog(false)).toBeNull();
    setPasswordWait("stream", OTHER);
    setPasswordWait("room", MINE);
    roomPasswordDialog(true)!.onCancel!();
    expect(declined).toHaveBeenCalledExactlyOnceWith({ who: "room", server: MINE });
    expect(roomPasswordDialog(true)!.join, "still waiting").toEqual({ address: MINE, locked: "game" });
    off();
  });
});
