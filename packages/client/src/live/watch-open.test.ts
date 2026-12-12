import { describe, expect, it, vi } from "vitest";
import { ReplayOpenError, type ReplayOpenErrorCode } from "../replay/replay-core.js";
import type { ReplayHost } from "../replay/replay-host.js";
import { loadLiveWatch, type WatchOpenDeps } from "./watch-open.js";

describe("loadLiveWatch", () => {
  it("opens the watch on the server it started with, even if the setting changes while the packs load (#1395)", async () => {
    let server: string | null = "https://official.example";
    let packsReady = () => {};
    const open = vi.fn(async () => ({}) as ReplayHost);
    const deps: WatchOpenDeps = {
      get syncUrl() {
        return server;
      },
      open,
      packsPending: () => true,
      packsLoaded: () => new Promise<void>((done) => (packsReady = done)),
    };
    const result = loadLiveWatch("room12345678", deps);
    server = null;
    packsReady();
    expect((await result).ok).toBe(true);
    expect(open).toHaveBeenCalledWith("room12345678", "https://official.example", undefined);
  });

  it("names the refused local network only when the server doesn't answer", async () => {
    const deps = (open: WatchOpenDeps["open"], allowed: boolean, answers = false): WatchOpenDeps => ({
      syncUrl: "https://rooms.example.com",
      open,
      leave: async () => allowed,
      answers: async () => answers,
      packsPending: () => false,
      packsLoaded: async () => undefined,
    });
    const fails = (code: ReplayOpenErrorCode) => () => Promise.reject(new ReplayOpenError(code));
    const down = fails("unreachable");
    const refused = { ok: false, message: "room.problem.localNetwork" };
    expect(await loadLiveWatch("room12345678", deps(down, false))).toEqual(refused);
    const gone = { ok: false, message: "watch.link.gone" };
    expect(await loadLiveWatch("room12345678", deps(down, true))).toEqual(gone);
    // Reached through a VPN: the room is what is gone.
    expect(await loadLiveWatch("room12345678", deps(down, false, true))).toEqual(gone);
    expect(await loadLiveWatch("room12345678", deps(fails("missing"), false))).toEqual(gone);
    expect(await loadLiveWatch("room12345678", deps(fails("full"), false))).toEqual({
      ok: false,
      message: "watch.link.full",
    });
    expect(
      (
        await loadLiveWatch(
          "room12345678",
          deps(async () => ({}) as ReplayHost, false),
        )
      ).ok,
    ).toBe(true);
  });
});
