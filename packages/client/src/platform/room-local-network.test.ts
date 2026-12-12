import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveRoomIn } from "../live/live-room-protocol.js";
import { NO_ROOM, type RoomState } from "../live/room-state.js";

const HOME = "https://rooms.example.com";
const posted: LiveRoomIn[] = [];
let toRoom: (state: RoomState) => void = () => undefined;
vi.mock("./live-watch.js", () => ({
  postRoomCommand: (message: LiveRoomIn) => {
    posted.push(message);
    return true;
  },
  setRoomStateListener: (listener: (state: RoomState) => void) => {
    toRoom = listener;
  },
  setChatPopoutListener: () => undefined,
  setChatSentListener: () => undefined,
  setRoomDecksListener: () => undefined,
  setSealedListener: () => undefined,
}));
vi.mock("../session.js", () => ({
  appSession: () => ({ settings: { onlineName: "Pat", roomServer: "https://rooms.example.com" } }),
}));
const answer = vi.hoisted(() => ({ allow: async (_url: string): Promise<boolean> => true }));
vi.mock("./local-network.js", () => ({ allowLocalNetwork: (url: string) => answer.allow(url) }));

const ended = (problem: RoomState["problem"]): RoomState => ({
  ...NO_ROOM,
  role: "guest",
  connection: "ended",
  problem,
});
const kinds = () => posted.map((m) => m.kind);

/** The requests the main thread made, and whether a proxy answers them for a server that is down. */
const fetched: string[] = [];
let answers = false;
vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
  fetched.push(url);
  // The proxy's 502 carries no CORS header, so a page can only learn that it came, and only by asking for no more.
  if (!answers || init?.mode !== "no-cors") throw new TypeError("Failed to fetch");
  return Response.error();
});

beforeEach(() => {
  vi.resetModules();
  fetched.length = 0;
  answers = false;
  posted.length = 0;
});

describe("entering a room on a server at home (Android 17)", () => {
  it.each(["host", "join", "rejoin"] as const)("%s: says why at once when the player refuses", async (how) => {
    answer.allow = async () => false;
    const { hostRoom, joinRoom, rejoinRoom, roomState } = await import("./room.js");
    if (how === "host") await hostRoom();
    else if (how === "join") await joinRoom("ABC234");
    else await rejoinRoom("ABC234");
    expect(roomState()).toMatchObject({ connection: "ended", problem: "local-network", server: HOME });
    expect(fetched).toEqual([`${HOME}/health`]);
    // Nothing reached the room worker, so a host's way back into the room is untouched.
    expect(posted).toEqual([]);
  });

  it("goes on after a refusal when the server answers, and takes what the room says", async () => {
    answer.allow = async () => false;
    answers = true;
    const { rejoinRoom, roomState } = await import("./room.js");
    await rejoinRoom("ABC234");
    expect(kinds()).toContain("room-rejoin");
    toRoom(ended("unavailable"));
    expect(roomState().problem).toBe("unavailable");
  });

  it("waits for the player's answer, then enters", async () => {
    let agree = (_allowed: boolean) => {};
    answer.allow = () => new Promise((done) => (agree = done));
    const { joinRoom, roomState } = await import("./room.js");
    const joining = joinRoom("ABC234", undefined, HOME);
    expect(roomState().connection).toBe("connecting");
    expect(posted).toEqual([]);
    agree(true);
    await joining;
    expect(kinds()).toContain("room-join");
    expect(fetched).toEqual([]);
  });

  it.each([true, false])("leaves alone a room the player left while the question was up (%s)", async (allowed) => {
    let settle = (_allowed: boolean) => {};
    answer.allow = () => new Promise((done) => (settle = done));
    const { joinRoom, leaveRoom, roomState } = await import("./room.js");
    const joining = joinRoom("ABC234", undefined, HOME);
    leaveRoom();
    settle(allowed);
    await joining;
    expect(kinds()).not.toContain("room-join");
    expect(roomState().role).toBe("none");
  });
});
