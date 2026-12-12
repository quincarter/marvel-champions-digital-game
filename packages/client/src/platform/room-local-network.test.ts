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
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { onlineName: "Pat", roomServer: "" } }) }));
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
  it("waits for the player's answer, and names a refusal only when the server doesn't answer", async () => {
    let refuse = (_allowed: boolean) => {};
    answer.allow = () => new Promise((done) => (refuse = done));
    const { joinRoom, roomState } = await import("./room.js");
    const joining = joinRoom("ABC234", undefined, HOME);
    expect(kinds()).not.toContain("room-join");
    refuse(false);
    await joining;
    expect(kinds()).toContain("room-join");
    toRoom(ended("not-found"));
    expect(roomState().problem).toBe("not-found");
    toRoom({ ...NO_ROOM, role: "guest", connection: "connecting" });
    toRoom(ended("unavailable"));
    expect(roomState().connection, "until the server is known to be silent").toBe("connecting");
    await vi.waitFor(() => expect(roomState().problem).toBe("local-network"));
    expect(fetched).toEqual([`${HOME}/health`]);
  });

  it("does not blame the refusal for a server that answers badly, or tell a room entered since", async () => {
    answer.allow = async () => false;
    answers = true;
    const { joinRoom, leaveRoom, roomState } = await import("./room.js");
    await joinRoom("ABC234", undefined, HOME);
    toRoom(ended("unavailable"));
    await vi.waitFor(() => expect(roomState().problem).toBe("unavailable"));
    answers = false;
    await joinRoom("ABC234", undefined, HOME);
    toRoom(ended("unavailable"));
    leaveRoom();
    await vi.waitFor(() => expect(fetched).toHaveLength(2));
    await new Promise((done) => setTimeout(done, 0));
    expect(roomState().problem).toBeNull();
  });

  it("says nothing of it when the player agreed", async () => {
    answer.allow = async () => true;
    const { joinRoom, roomState } = await import("./room.js");
    await joinRoom("ABC234", undefined, HOME);
    toRoom(ended("unavailable"));
    expect(roomState().problem).toBe("unavailable");
  });

  it("does not enter a room the player left while the question was up", async () => {
    let agree = (_allowed: boolean) => {};
    answer.allow = () => new Promise((done) => (agree = done));
    const { joinRoom, leaveRoom } = await import("./room.js");
    const joining = joinRoom("ABC234", undefined, HOME);
    leaveRoom();
    agree(true);
    await joining;
    expect(kinds()).not.toContain("room-join");
  });
});
