import { describe, expect, it, vi } from "vitest";
import { ReplayOpenError } from "../replay/replay-core.js";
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
    const deps = (open: WatchOpenDeps["open"], allowed: boolean): WatchOpenDeps => ({
      syncUrl: "https://rooms.example.com",
      open,
      leave: async () => allowed,
      packsPending: () => false,
      packsLoaded: async () => undefined,
    });
    const down = () => Promise.reject(new Error("no answer"));
    const refused = { ok: false, message: "room.problem.localNetwork" };
    expect(await loadLiveWatch("room12345678", deps(down, false))).toEqual(refused);
    expect(await loadLiveWatch("room12345678", deps(down, true))).not.toEqual(refused);
    const full = () => Promise.reject(new ReplayOpenError("full"));
    expect(await loadLiveWatch("room12345678", deps(full, false))).toEqual({ ok: false, message: "watch.link.full" });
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
