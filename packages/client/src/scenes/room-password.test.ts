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
  let dialog = false;
  const events = new EventEmitter();
  const game = {
    events,
    scene: {
      isActive: (key: string) => key === SCENES.roomServer && dialog,
      getScenes: () =>
        up.map((key) => ({
          scene: {
            key,
            launch: (scene: string, data: RoomServerData) => {
              expect(scene).toBe(SCENES.roomServer);
              dialog = true;
              asked.push({ over: key, data });
            },
          },
        })),
    },
  };
  return {
    game: game as unknown as Phaser.Game,
    up,
    asked,
    events,
    frame: () => events.emit("poststep"),
    /** The dialog closes, by itself or (`cancel`) because the player backed out. */
    close: (cancel = false) => {
      dialog = false;
      if (cancel) asked.at(-1)!.data.onCancel?.();
    },
  };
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
    const { asked, frame, close } = start(SCENES.roomLobby, SCENES.music);
    heard.room!({ locked: true, server: MINE });
    frame();
    heard.room!({ locked: true, server: MINE });
    frame();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatchObject({
      over: SCENES.roomLobby,
      data: { ask: { kind: "locked", address: MINE, waiting: "room" } },
    });
    // Let in and turned away again before the next frame: the dialog for the first time closed itself.
    heard.room!({ locked: false, server: MINE });
    close();
    heard.room!({ locked: true, server: MINE });
    frame();
    expect(asked).toHaveLength(2);
  });

  it("is one question for the room and the watchers of one server, and another for another server", () => {
    const { asked, frame, close } = start(SCENES.board);
    heard.room!({ locked: true, server: MINE });
    heard.stream!({ locked: MINE });
    frame();
    expect(asked.map(({ data }) => data.ask)).toEqual([{ kind: "locked", address: MINE, waiting: "game" }]);
    // Entered: the room hears it a moment before the watchers' side does.
    close();
    heard.room!({ locked: false, server: MINE });
    frame();
    expect(asked).toHaveLength(1);
    heard.stream!({ locked: OTHER });
    frame();
    expect(asked.at(-1)!.data.ask).toEqual({ kind: "locked", address: OTHER, waiting: "stream" });
  });

  it("asks for a room although a game's watchers on the same server were asked about and cancelled", () => {
    const { asked, frame, close, up } = start(SCENES.board);
    heard.stream!({ locked: MINE });
    frame();
    close(true);
    frame();
    expect(asked, "Cancel is an answer").toHaveLength(1);
    expect(asked[0]!.data.ask, "the game itself goes on").toEqual({ kind: "locked", address: MINE, waiting: "stream" });
    up.splice(0, 1, SCENES.online);
    heard.room!({ locked: true, server: MINE });
    frame();
    expect(asked).toHaveLength(2);
    expect(asked[1]).toMatchObject({
      over: SCENES.online,
      data: { ask: { kind: "locked", address: MINE, waiting: "room" } },
    });
  });

  it("leaves an open question alone: one for the same server stands for both, another server's comes after it", () => {
    const { asked, frame, close } = start(SCENES.board);
    heard.stream!({ locked: MINE });
    frame();
    heard.room!({ locked: true, server: MINE });
    setPasswordWait("watch", OTHER);
    frame();
    frame();
    expect(asked).toHaveLength(1);
    close(true);
    frame();
    expect(asked.map(({ data }) => data.ask!.address)).toEqual([MINE, OTHER]);
  });

  it("says where a watcher finds it after Cancel: they have no pause menu", () => {
    const { asked, frame } = start(SCENES.board, SCENES.replayTransport);
    setPasswordWait("watch", MINE);
    frame();
    expect(asked[0]!.data.ask).toEqual({ kind: "locked", address: MINE, waiting: "watch" });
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
    expect(roomPasswordDialog("room")).toBeNull();
    setPasswordWait("stream", OTHER);
    setPasswordWait("room", MINE);
    roomPasswordDialog("game")!.onCancel!();
    expect(declined).toHaveBeenCalledExactlyOnceWith({ who: "room", server: MINE });
    expect(roomPasswordDialog("game")!.ask, "still waiting").toEqual({
      kind: "locked",
      address: MINE,
      waiting: "game",
    });
    off();
  });
});
