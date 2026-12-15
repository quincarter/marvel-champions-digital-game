import { EventEmitter } from "node:events";
import type Phaser from "phaser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askLinkRoomPassword, onPasswordDeclined, setPasswordWait } from "../platform/room-password.js";
import { SCENES } from "./keys.js";
import { roomPasswordDialog, startRoomPasswordWatch } from "./room-password.js";
import type { RoomServerData } from "./room-server.js";
import type { RoomTextData } from "./room-text.js";

const heard = vi.hoisted(() => ({
  room: null as
    | null
    | ((state: { locked?: boolean; server?: string | null; roomPasswordAsk?: "ask" | "wrong" | "create" }) => void),
  answers: [] as (string | null)[],
  stream: null as null | ((status: { locked: string | null }) => void),
}));
vi.mock("../platform/room.js", () => ({
  answerRoomPassword: (password: string | null) => heard.answers.push(password),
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
  const texts: { over: string; data: RoomTextData }[] = [];
  let dialog = false;
  const events = new EventEmitter();
  const game = {
    events,
    scene: {
      isActive: (key: string) => (key === SCENES.roomServer || key === SCENES.roomText) && dialog,
      getScenes: () =>
        up.map((key) => ({
          scene: {
            key,
            launch: (scene: string, data: RoomServerData & RoomTextData) => {
              dialog = true;
              if (scene === SCENES.roomText) texts.push({ over: key, data });
              else asked.push({ over: key, data });
            },
          },
        })),
    },
  };
  return {
    game: game as unknown as Phaser.Game,
    up,
    asked,
    texts,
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
  for (const who of ["room", "stream", "watch", "open"] as const) setPasswordWait(who, null);
  heard.answers = [];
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

describe("asking for a room's own password (#1454), through the same queue", () => {
  it("asks a guest over the screen on top, never the chrome, and gives the room what was typed", () => {
    const { texts, asked, frame } = start("Online", SCENES.themeButton);
    heard.room!({ server: MINE });
    frame();
    expect(texts).toEqual([]);
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    frame();
    expect(asked).toEqual([]);
    expect(texts.map(({ over, data }) => [over, data.wrong, data.mode])).toEqual([["Online", false, undefined]]);
    texts[0]!.data.onDone("open sesame");
    expect(heard.answers).toEqual(["open sesame"]);
  });

  it("does not ask twice for one question, and asks again, saying so, for a wrong password", () => {
    const { texts, frame, close } = start("Online");
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    frame();
    close();
    // A state published before the room heard the answer.
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    frame();
    expect(texts).toHaveLength(1);
    heard.room!({ roomPasswordAsk: "wrong", server: MINE });
    frame();
    expect(texts.map(({ data }) => data.wrong)).toEqual([false, true]);
  });

  it("tells the room when the player backs out, and does not decline the server's password", () => {
    const declined = vi.fn();
    const off = onPasswordDeclined(declined);
    const { texts, frame } = start("Online");
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    frame();
    texts[0]!.data.onCancel();
    expect(heard.answers).toEqual([null]);
    expect(declined).not.toHaveBeenCalled();
    off();
  });

  it("is never offered again: it is not a server password wait", () => {
    start("Online");
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    expect(roomPasswordDialog("room")).toBeNull();
  });

  it("asks a host to choose the password its server wants in every room", () => {
    const { texts, frame } = start("Online");
    heard.room!({ roomPasswordAsk: "create", server: MINE });
    frame();
    expect(texts.map(({ data }) => data.mode)).toEqual(["create"]);
    texts[0]!.data.onDone("chosen");
    expect(heard.answers).toEqual(["chosen"]);
  });

  it("asks the server's password first and the room's after it, one dialog at a time", () => {
    const { asked, texts, frame, close } = start(SCENES.online);
    heard.room!({ locked: true, server: MINE });
    frame();
    expect(asked).toHaveLength(1);
    // Entered: the room goes on to its own password.
    close();
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    frame();
    expect(asked).toHaveLength(1);
    expect(texts).toHaveLength(1);
  });

  it("holds the room's question while another dialog is up", () => {
    const { texts, frame, close } = start(SCENES.board);
    heard.stream!({ locked: MINE });
    frame();
    heard.room!({ roomPasswordAsk: "ask", server: OTHER });
    frame();
    expect(texts).toHaveLength(0);
    close();
    frame();
    expect(texts).toHaveLength(1);
  });

  it("closes the question when the room is over without the player", () => {
    const { texts, frame } = start("Online");
    heard.room!({ roomPasswordAsk: "ask", server: MINE });
    frame();
    const close = vi.fn();
    const off = texts[0]!.data.closeWhen!(close);
    heard.room!({ server: MINE });
    expect(close).toHaveBeenCalledOnce();
    off();
  });

  it("asks over Boot's loading screen for a watch link's room, and gives the answer to the link", async () => {
    const { texts, frame, close } = start(SCENES.boot);
    const typed = askLinkRoomPassword(MINE, false);
    frame();
    expect(texts.map(({ over, data }) => [over, data.wrong])).toEqual([[SCENES.boot, false]]);
    texts[0]!.data.onDone("sesame");
    close();
    expect(await typed).toBe("sesame");
    expect(heard.answers, "not to the room session").toEqual([]);
    const again = askLinkRoomPassword(MINE, true);
    frame();
    texts[1]!.data.onCancel();
    expect(await again).toBeNull();
    expect(texts.map(({ data }) => data.wrong)).toEqual([false, true]);
  });
});
