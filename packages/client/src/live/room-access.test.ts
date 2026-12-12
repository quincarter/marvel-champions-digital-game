import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import { deviceRoomAccess, keepRoomAccess, roomAccessHolds, signInToRoomServer } from "./room-access.js";

vi.mock("../save-data/transfer-config.js", () => ({ syncServiceUrl: () => "https://official.example" }));

const MINE = "https://mine.example";
const TOKEN = "T".repeat(43);

describe("getting into a self-hosted room server", () => {
  it("sends the typed password in the body and takes the token", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ token: TOKEN }));
    expect(await signInToRoomServer(MINE, "friday night", fetch)).toEqual({ ok: true, token: TOKEN });
    expect(fetch.mock.calls[0]![0]).toBe(`${MINE}/access`);
    expect(fetch.mock.calls[0]![1].body).toBe('{"password":"friday night"}');
  });

  it.each([
    [401, "wrong"],
    [400, "wrong"],
    [429, "rate-limited"],
    [500, "unreachable"],
    [200, "unreachable"],
  ])("an answer of %i without a token is %s", async (status, reason) => {
    expect(await signInToRoomServer(MINE, "x", async () => Response.json({}, { status }))).toEqual({
      ok: false,
      reason,
    });
  });

  it("no answer at all is unreachable", async () => {
    const fetch = async () => Promise.reject(new TypeError("offline"));
    expect(await signInToRoomServer(MINE, "x", fetch)).toEqual({ ok: false, reason: "unreachable" });
  });

  it("keeps each server's token apart, and never looks one up for the official server", async () => {
    await keepRoomAccess(MINE, TOKEN);
    expect(await deviceRoomAccess(MINE)).toBe(TOKEN);
    expect(await deviceRoomAccess("https://other.example")).toBeNull();
    expect(deviceRoomAccess("https://official.example")).toBeNull();
  });

  it("opens its storage again after the browser closed it", async () => {
    const opening = vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementationOnce(() => {
      throw new DOMException("closed", "InvalidStateError");
    });
    expect(await deviceRoomAccess(MINE)).toBe(TOKEN);
    expect(opening).toHaveBeenCalledTimes(2);
    opening.mockRestore();
  });

  it("knows whether the server still takes the token", async () => {
    const answer = (status: number) =>
      vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status }));
    const good = answer(200);
    expect(await roomAccessHolds(MINE, good)).toBe(true);
    expect(good.mock.calls[0]![1].headers).toEqual({ Authorization: `Bearer ${TOKEN}` });
    expect(await roomAccessHolds(MINE, answer(401)), "a new password").toBe(false);
    expect(await roomAccessHolds(MINE, answer(503)), "a server in trouble says nothing about it").toBe(true);
    const never = answer(200);
    expect(await roomAccessHolds("https://other.example", never)).toBe(false);
    expect(never).not.toHaveBeenCalled();
  });
});
