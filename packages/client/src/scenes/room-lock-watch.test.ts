import { EventEmitter } from "node:events";
import type Phaser from "phaser";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SCENES } from "./keys.js";
import type { RoomLockData } from "./room-lock.js";
import { startRoomLockWatch } from "./room-lock-watch.js";

const room = vi.hoisted(() => ({
  hear: null as null | ((state: { roomPasswordAsk?: "ask" | "wrong" | "create" }) => void),
  answers: [] as (string | null)[],
}));
vi.mock("../platform/room.js", () => ({
  onRoomState: (fn: typeof room.hear) => {
    room.hear = fn;
    return () => void (room.hear = null);
  },
  answerRoomPassword: (password: string | null) => room.answers.push(password),
}));

function fakeGame(...up: string[]) {
  const asked: { over: string; data: RoomLockData }[] = [];
  const events = new EventEmitter();
  const game = {
    events,
    scene: {
      getScenes: () =>
        up.map((key) => ({
          scene: {
            key,
            launch: (scene: string, data: RoomLockData) => {
              expect(scene).toBe(SCENES.roomLock);
              asked.push({ over: key, data });
            },
          },
        })),
    },
  };
  return { game: game as unknown as Phaser.Game, asked, frame: () => events.emit("poststep") };
}

beforeEach(() => {
  room.answers = [];
  room.hear = null;
});

describe("the room password question (#1454)", () => {
  it("asks over the screen on top, never the chrome, and gives the typed password to the room", () => {
    const { game, asked, frame } = fakeGame("Online", SCENES.themeButton);
    startRoomLockWatch(game);
    room.hear!({});
    frame();
    expect(asked).toEqual([]);
    room.hear!({ roomPasswordAsk: "ask" });
    frame();
    expect(asked.map((a) => [a.over, a.data.wrong])).toEqual([["Online", false]]);
    asked[0]!.data.onDone("open sesame");
    expect(room.answers).toEqual(["open sesame"]);
  });

  it("does not ask twice for one question, and asks again, saying so, for a wrong password", () => {
    const { game, asked, frame } = fakeGame("Online");
    startRoomLockWatch(game);
    room.hear!({ roomPasswordAsk: "ask" });
    frame();
    asked[0]!.data.onDone("nope");
    // A state published before the room heard the answer.
    room.hear!({ roomPasswordAsk: "ask" });
    frame();
    expect(asked).toHaveLength(1);
    room.hear!({});
    room.hear!({ roomPasswordAsk: "wrong" });
    frame();
    expect(asked.map((a) => a.data.wrong)).toEqual([false, true]);
  });

  it("tells the room when the player backs out", () => {
    const { game, asked, frame } = fakeGame("Online");
    startRoomLockWatch(game);
    room.hear!({ roomPasswordAsk: "ask" });
    frame();
    asked[0]!.data.onCancel();
    expect(room.answers).toEqual([null]);
  });

  it("asks a host to choose a password for the room it is opening, and gives it to the room", () => {
    const { game, asked, frame } = fakeGame("Online");
    startRoomLockWatch(game);
    room.hear!({ roomPasswordAsk: "create" });
    frame();
    expect(asked.map((a) => [a.data.mode, a.data.wrong])).toEqual([["create", false]]);
    asked[0]!.data.onDone("open sesame");
    expect(room.answers).toEqual(["open sesame"]);
  });

  it("lets a host back out of choosing one", () => {
    const { game, asked, frame } = fakeGame("Online");
    startRoomLockWatch(game);
    room.hear!({ roomPasswordAsk: "create" });
    frame();
    asked[0]!.data.onCancel();
    expect(room.answers).toEqual([null]);
  });
});
