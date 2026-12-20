import { LISTING_SERVER_ID } from "@mc/sync-worker/server-pass-protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  session: { settings: { roomServer: "" } },
  inRoom: false,
  watchUrl: null as string | null,
  post: vi.fn(),
  allow: vi.fn(async (_url: string, _prompt?: boolean) => true),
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
  enterRoomServer,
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

  it("asks for the local network only for a server of the player's own, one question at a time", async () => {
    expect(roomServerLeave()).toBeNull();
    expect(roomServerLeave(null)).toBeNull();
    expect(mocks.allow).not.toHaveBeenCalled();
    setRoomServer("rooms.example.com");
    // Play online opening and a room being rejoined at once.
    expect(await Promise.all([roomServerLeave(), roomServerLeave()])).toEqual([true, true]);
    expect(mocks.allow).toHaveBeenCalledExactlyOnceWith("https://rooms.example.com", true);
  });

  it("asks again after a yes that may have been given away from home, and does not repeat a refused question", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("Failed to fetch")));
    const server = "https://home.example.com";
    expect(await roomServerLeave(server)).toBe(true);
    mocks.allow.mockResolvedValueOnce(false);
    expect(await roomServerLeave(server)).toBe(false);
    expect(mocks.allow).toHaveBeenLastCalledWith(server, true);
    // Refused: how things stand is read without the question, so allowing it in the phone's settings counts at once.
    mocks.allow.mockResolvedValueOnce(false);
    expect(await roomServerLeave(server)).toBe(false);
    expect(mocks.allow).toHaveBeenLastCalledWith(server, false);
    // Checking the address asks again.
    mocks.allow.mockResolvedValueOnce(false);
    expect(await checkRoomServerAddress(server)).toEqual({ ok: false, reason: "local-network" });
    expect(mocks.allow).toHaveBeenLastCalledWith(server, true);
    expect(await roomServerLeave(server)).toBe(true);
    expect(await roomServerLeave(server)).toBe(true);
    expect(mocks.allow).toHaveBeenLastCalledWith(server, true);
    vi.unstubAllGlobals();
  });

  it("refuses a self-hosted server that reports the listing's id, and asks the official service for nothing", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await enterRoomServer("https://rooms.example.com", "pw", LISTING_SERVER_ID)).toBe("unconfirmed");
    expect(fetch).not.toHaveBeenCalled();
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
