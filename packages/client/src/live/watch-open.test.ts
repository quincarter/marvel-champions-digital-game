import { describe, expect, it, vi } from "vitest";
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
});
