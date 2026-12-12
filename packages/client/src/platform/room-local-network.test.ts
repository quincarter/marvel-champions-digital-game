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

beforeEach(() => {
  vi.resetModules();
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
    toRoom(ended("unavailable"));
    expect(roomState().problem).toBe("local-network");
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
