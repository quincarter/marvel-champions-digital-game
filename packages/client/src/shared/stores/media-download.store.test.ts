import { describe, expect, it } from "vitest";
import { MediaDownloadStore } from "./media-download.store.js";
import type { MediaProgress, NativeMediaBridge } from "../../platform/native-media.js";

function fakeBridge() {
  let progress: (p: MediaProgress) => void = () => {};
  const installs: string[][] = [];
  const bridge: NativeMediaBridge = {
    state: async () => ({
      root: "/m",
      installed: [{ name: "music-title", sha256: "aa", dir: "music/title", bytes: 4, files: [] }],
      running: false,
      freeBytes: 1e9,
      metered: false,
    }),
    install: async (packs) => void installs.push(packs.map((p) => p.name)),
    cancel: async () => {},
    remove: async () => {},
    urlBase: () => "/",
    onProgress: async (l) => ((progress = l), () => {}),
    onFinished: async () => () => {},
  };
  return { bridge, installs, emit: (p: MediaProgress) => progress(p) };
}

const PACKS = [
  { name: "card-art-core", dir: "assets/card-art/bundles/cards", size: 30, url: "", sha256: "BB" },
  { name: "music-title", dir: "music/title", size: 4, url: "", sha256: "aa" },
];

describe("media download store", () => {
  it("skips packs already installed at their version", async () => {
    const { bridge, installs } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.refresh();
    await store.start("en", new Set(["cards", "music"]));
    expect(installs).toEqual([["card-art-core"]]);
  });

  it("follows progress into the summary", async () => {
    const { bridge, emit } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]));
    emit({ name: "card-art-core", phase: "download", received: 15, total: 30 });
    expect(store.summary.get().fraction).toBe(0.5);
    expect(store.running.get()).toBe(true);
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    expect(store.running.get()).toBe(false);
  });

  it("counts every pack failed when the install is refused, and retries once nothing runs", async () => {
    const { bridge, installs } = fakeBridge();
    let refuse = true;
    const install = bridge.install;
    bridge.install = async (packs, options) => {
      if (refuse) throw new Error("installing");
      await install(packs, options);
    };
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]));
    expect(store.summary.get().failed.map((f) => f.name)).toEqual(["card-art-core"]);
    expect(store.running.get()).toBe(false);
    refuse = false;
    await store.retry();
    expect(installs).toEqual([["card-art-core"]]);
  });

  it("follows a download the shell is already running instead of starting another", async () => {
    const { bridge, installs, emit } = fakeBridge();
    const state = bridge.state;
    bridge.state = async () => ({ ...(await state()), running: true });
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]));
    expect(installs).toEqual([]);
    expect(store.running.get()).toBe(true);
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    expect(store.summary.get().blockingDone).toBe(true);
  });

  it("waits for Wi-Fi only when every failure is the metered stop", async () => {
    const { bridge, emit } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    expect(store.waitingForWifi.get()).toBe(true);
  });

  it("is unavailable on the web", () => {
    expect(new MediaDownloadStore(null).available).toBe(false);
  });
});
