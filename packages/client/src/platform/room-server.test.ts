import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: { settings: { roomServer: "" } },
  inRoom: false,
  watchUrl: null as string | null,
  post: vi.fn(),
  allow: vi.fn(async (_url: string) => true),
}));
vi.mock("./local-network.js", () => ({ allowLocalNetwork: mocks.allow }));
vi.mock("../session.js", () => ({ appSession: () => mocks.session }));
vi.mock("../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://official.example" }));
vi.mock("./live-watch.js", () => ({
  inLiveRoom: () => mocks.inRoom,
  liveStatus: () => ({ watchUrl: mocks.watchUrl, watchers: 0, connected: false }),
  postRoomServerChange: mocks.post,
}));

import {
  checkRoomServerAddress,
  roomServerLeave,
  roomServerLocked,
  roomServiceUrl,
  setRoomServer,
} from "./room-server.js";

beforeEach(() => {
  mocks.session.settings = { roomServer: "" };
  mocks.inRoom = false;
  mocks.watchUrl = null;
  mocks.post.mockClear();
  mocks.allow.mockClear();
});

describe("the room server setting (#1395)", () => {
  it("uses the official server until a custom one is saved, and posts the new address", () => {
    expect(roomServiceUrl()).toBe("https://official.example");
    expect(setRoomServer("Rooms.Example.com/")).toBe(true);
    expect(mocks.session.settings.roomServer).toBe("https://rooms.example.com");
    expect(roomServiceUrl()).toBe("https://rooms.example.com");
    expect(mocks.post).toHaveBeenCalledWith("https://rooms.example.com");
    expect(setRoomServer("")).toBe(true);
    expect(mocks.post).toHaveBeenLastCalledWith("https://official.example");
  });

  it("asks for the local network only for a server of the player's own, and keeps the answer until the next check", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    expect(roomServerLeave()).toBeNull();
    expect(roomServerLeave(null)).toBeNull();
    expect(mocks.allow).not.toHaveBeenCalled();
    setRoomServer("rooms.example.com");
    mocks.allow.mockResolvedValueOnce(false);
    // Two at once (the page opening and a room being rejoined) are one question.
    expect(await Promise.all([roomServerLeave(), roomServerLeave()])).toEqual([false, false]);
    expect(mocks.allow).toHaveBeenCalledExactlyOnceWith("https://rooms.example.com");
    await checkRoomServerAddress("rooms.example.com");
    expect(mocks.allow).toHaveBeenCalledTimes(2);
    expect(await roomServerLeave()).toBe(true);
    vi.unstubAllGlobals();
  });

  it("posts nothing when the address did not change", () => {
    expect(setRoomServer("")).toBe(true);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("is refused while this device is in a room", () => {
    mocks.inRoom = true;
    expect(roomServerLocked()).toBe(true);
    expect(setRoomServer("rooms.example.com")).toBe(false);
    expect(mocks.session.settings.roomServer).toBe("");
    expect(setRoomServer(""), "the one in use is no change").toBe(true);
    expect(mocks.post).not.toHaveBeenCalled();
  });

  it("is refused while a game streams to watchers", () => {
    mocks.watchUrl = "https://web.example/#watch=abc";
    expect(roomServerLocked()).toBe(true);
    expect(setRoomServer("rooms.example.com")).toBe(false);
    expect(mocks.post).not.toHaveBeenCalled();
  });
});
