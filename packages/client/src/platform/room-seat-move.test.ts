import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveRoomIn } from "../live/live-room-protocol.js";
import { SEAT_BEACON_KEY } from "../live/seat-beacon.js";
import { NO_ROOM, type RoomState } from "../live/room-state.js";
import { newRecoveryCode, saveSyncCode } from "../sync/sync-credentials.js";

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
}));
vi.mock("../session.js", () => ({ appSession: () => ({ settings: { onlineName: "Pat" } }) }));

const kept = new Map<string, string>();
const storage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
};
vi.stubGlobal("localStorage", storage);

const kinds = () => posted.map((m) => m.kind);
const beaconCode = () => (JSON.parse(kept.get(SEAT_BEACON_KEY)!) as { code: string | null }).code;

beforeEach(() => {
  posted.length = 0;
  kept.clear();
});

describe("entering a room with a sync identity (#886)", () => {
  it("gives the worker the seat master first, and nothing without an identity", async () => {
    const { joinRoom, leaveRoom } = await import("./room.js");
    await joinRoom("ABC234");
    expect(posted).toMatchObject([{ kind: "seat-master", master: null }, { kind: "room-join" }]);
    leaveRoom();
    posted.length = 0;
    saveSyncCode(storage, newRecoveryCode());
    await joinRoom("ABC234");
    expect(kinds()).toEqual(["seat-master", "room-join"]);
    leaveRoom();
    posted.length = 0;
    // Signed out since: the worker's copy is taken back.
    kept.clear();
    await joinRoom("ABC234");
    expect(posted).toMatchObject([{ kind: "seat-master", master: null }, { kind: "room-join" }]);
    leaveRoom();
  });

  it("does not enter a room the player left while it waited", async () => {
    const { joinRoom, leaveRoom } = await import("./room.js");
    saveSyncCode(storage, newRecoveryCode());
    const joining = joinRoom("ABC234", undefined, undefined, { continueSeat: true });
    leaveRoom();
    await joining;
    expect(kinds()).not.toContain("room-join");
  });

  it("stops offering a room that turned out to be gone, and only that one", async () => {
    const { joinRoom } = await import("./room.js");
    saveSyncCode(storage, newRecoveryCode());
    const offer = () => kept.set(SEAT_BEACON_KEY, JSON.stringify({ code: "ABC234", at: Date.now() }));
    const ended = (problem: RoomState["problem"]): RoomState => ({
      ...NO_ROOM,
      role: "guest",
      connection: "ended",
      problem,
    });
    offer();
    await joinRoom("ABC234", undefined, undefined, { continueSeat: true });
    expect(posted.at(-1)).toMatchObject({ kind: "room-join", continueSeat: true, mods: [] });
    toRoom(ended("unavailable"));
    expect(beaconCode()).toBe("ABC234");
    await joinRoom("XYZ789");
    toRoom(ended("not-found"));
    expect(beaconCode()).toBe("ABC234");
    await joinRoom("ABC234", undefined, undefined, { continueSeat: true });
    toRoom(ended("not-found"));
    expect(beaconCode()).toBeNull();
  });
});
