import "fake-indexeddb/auto";
import { describe, expect, it, vi } from "vitest";
import {
  announceRoomAccess,
  deviceRoomAccess,
  keepRoomAccess,
  onceEntered,
  roomAccessHolds,
  signInToRoomServer,
} from "./room-access.js";
import { DEV_SYNC_URL } from "../save-data/transfer-config.js";
import { FakeRoomAccess } from "./test-support/fake-room-access.js";

const official = vi.hoisted(() => ({ url: "https://official.example" }));
vi.mock("../save-data/transfer-config.js", async (original) => ({
  ...(await original<typeof import("../save-data/transfer-config.js")>()),
  syncServiceUrl: () => official.url,
}));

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

  it("says it when an admin blocked this player", async () => {
    const answer = (reason: string) => async () => Response.json({ reason }, { status: 403 });
    expect(await signInToRoomServer(MINE, "x", answer("blocked"))).toEqual({ ok: false, reason: "blocked" });
    expect(await signInToRoomServer(MINE, "x", answer("origin"))).toEqual({ ok: false, reason: "unreachable" });
  });

  it("sends the official service's pass with the password, and says why the server did not take it", async () => {
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ token: TOKEN }));
    expect((await signInToRoomServer(MINE, "friday night", fetch, "a.pass")).ok).toBe(true);
    expect(JSON.parse(fetch.mock.calls[0]![1].body as string)).toEqual({ password: "friday night", pass: "a.pass" });
    for (const [status, reason] of [
      [403, "join"],
      [403, "pass"],
      [503, "service"],
    ] as const) {
      const answer = async () => Response.json({ reason }, { status });
      expect(await signInToRoomServer(MINE, "x", answer, "a.pass")).toEqual({ ok: false, reason });
    }
  });

  it("no answer at all is unreachable", async () => {
    const fetch = async () => Promise.reject(new TypeError("offline"));
    expect(await signInToRoomServer(MINE, "x", fetch)).toEqual({ ok: false, reason: "unreachable" });
  });

  it("keeps each server's token apart, and never looks one up for the official server", async () => {
    await keepRoomAccess(MINE, TOKEN);
    expect(await deviceRoomAccess.token(MINE)).toBe(TOKEN);
    expect(await deviceRoomAccess.token("https://other.example")).toBeNull();
    expect(deviceRoomAccess.token("https://official.example")).toBeNull();
  });

  it("sends a self-hosted server its token on the address a dev build takes for the official one", async () => {
    const standard = official.url;
    official.url = DEV_SYNC_URL;
    await keepRoomAccess(DEV_SYNC_URL, TOKEN);
    expect(await deviceRoomAccess.token(DEV_SYNC_URL)).toBe(TOKEN);
    official.url = standard;
  });

  it("opens its storage again after the browser closed it", async () => {
    const opening = vi.spyOn(IDBDatabase.prototype, "transaction").mockImplementationOnce(() => {
      throw new DOMException("closed", "InvalidStateError");
    });
    expect(await deviceRoomAccess.token(MINE)).toBe(TOKEN);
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

  it("tells whatever waits for a server's password that it was entered, and only for that server", async () => {
    const mine = vi.fn();
    const other = vi.fn();
    const offs = [deviceRoomAccess.onEntered(MINE, mine), deviceRoomAccess.onEntered("https://other.example", other)];
    await keepRoomAccess(MINE, TOKEN);
    await vi.waitFor(() => expect(mine).toHaveBeenCalledOnce());
    expect(other).not.toHaveBeenCalled();
    offs.forEach((off) => off());
    const later = vi.fn();
    const off = deviceRoomAccess.onEntered(MINE, later);
    announceRoomAccess(MINE);
    await vi.waitFor(() => expect(later).toHaveBeenCalledOnce());
    expect(mine, "no longer listening").toHaveBeenCalledOnce();
    off();
  });

  it("goes on once, and at once when another tab kept a newer token before the wait began", async () => {
    const access = new FakeRoomAccess(new Map([[MINE, "new"]]));
    const then = vi.fn();
    onceEntered(access, MINE, "old", then);
    await vi.waitFor(() => expect(then).toHaveBeenCalledOnce());
    access.enter(MINE);
    expect(then).toHaveBeenCalledOnce();

    const refused = vi.fn();
    const stop = onceEntered(access, MINE, "T".repeat(43), refused);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(refused, "the token it has is the one that was refused").not.toHaveBeenCalled();
    stop();
    access.enter(MINE, "newer");
    expect(refused, "given up").not.toHaveBeenCalled();
    expect(access.waiting).toBe(0);
  });
});
