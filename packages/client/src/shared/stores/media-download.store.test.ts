// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { MediaDownloadStore } from "./media-download.store.js";
import type { MediaPackRequest, MediaProgress, MediaState, NativeMediaBridge } from "../../platform/native-media.js";

function fakeBridge() {
  let progress: (p: MediaProgress) => void = () => {};
  const installs: string[][] = [];
  const options: unknown[] = [];
  let finished: () => void = () => {};
  const bridge: NativeMediaBridge = {
    state: async () => ({
      root: "/m",
      installed: [{ name: "music-title", sha256: "aa", dir: "music/title", bytes: 4, files: [] }],
      running: false,
      freeBytes: 1e9,
      metered: false,
    }),
    install: async (packs, o) => void (installs.push(packs.map((p) => p.name)), options.push(o)),
    cancel: async () => {},
    remove: async () => {},
    check: async () => [],
    pick: async () => null,
    urlBase: () => "/",
    onProgress: async (l) => ((progress = l), () => {}),
    onFinished: async (l) => ((finished = l), () => {}),
  };
  return { bridge, installs, options, emit: (p: MediaProgress) => progress(p), finish: () => finished() };
}

const PACKS = [
  { name: "card-art-core", dir: "assets/card-art/bundles/cards", size: 30, url: "", sha256: "BB" },
  { name: "music-title", dir: "music/title", size: 4, url: "", sha256: "aa" },
];

const PACKS_TWO = [...PACKS, { name: "music-gameplay", dir: "music/gameplay", size: 8, url: "", sha256: "cc" }];
const PACKS_ART = [...PACKS_TWO, { name: "art-heroes", dir: "art/heroes", size: 8, url: "", sha256: "dd" }];
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => vi.useRealTimers());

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
      // Any refusal but "installing" (which the store waits out and asks again, a second at a time).
      if (refuse) throw new Error("no room");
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

  it("starts what waits for Wi-Fi once the player asks: only its own packs, less those removed meanwhile (#1721)", async () => {
    const { bridge, installs, options, emit } = fakeBridge();
    const state = bridge.state;
    let metered = false;
    bridge.state = async () => ({ ...(await state()), installed: [], metered });
    const store = new MediaDownloadStore(bridge, PACKS_ART);
    const only = new Set(["music-gameplay", "art-heroes"]);
    await store.start("en", new Set(["art", "music"]), { wifiOnly: true, only });
    for (const name of only) emit({ name, phase: "failed", received: 0, total: 8, error: "metered" });
    // No network at all: a start would only fail and end the wait.
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await store.stopWaiting();
    online.mockRestore();
    expect(installs).toHaveLength(1);
    expect(store.waitingForWifi.get()).toBe(true);
    metered = true;
    await store.remove(["art-heroes"]);
    await store.stopWaiting();
    expect(installs).toEqual([["music-gameplay", "art-heroes"], ["music-gameplay"]]);
    expect(options).toMatchObject([{ wifiOnly: true }, { wifiOnly: false }]);
  });

  it("goes on waiting when the connection was lost since the last look (#1721)", async () => {
    const { bridge, installs, options, emit } = fakeBridge();
    const state = bridge.state;
    let metered = true;
    bridge.state = async () => ({ ...(await state()), metered });
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    await store.stopWaiting();
    expect(installs).toHaveLength(1);
    expect(store.waitingForWifi.get()).toBe(true);
    online.mockRestore();
    // Back on Wi-Fi: it starts at once, still Wi-Fi only.
    metered = false;
    await store.stopWaiting();
    expect(options).toMatchObject([{ wifiOnly: true }, { wifiOnly: true }]);
  });

  it("settles a planned pack the shell's run never reported, so it ends and can be retried", async () => {
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    let shellRuns = true;
    bridge.state = async () => ({ ...(await state()), running: shellRuns });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    // The shell's run carries the cards only; the player now asks for the cards and the gameplay music.
    await store.start("en", new Set(["cards", "music"]));
    expect(store.running.get()).toBe(true);
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    expect(store.running.get()).toBe(true);
    shellRuns = false;
    finish();
    await tick();
    expect(store.running.get()).toBe(false);
    expect(store.summary.get().failed.map((f) => f.name)).toEqual(["music-gameplay"]);
    await store.retry();
    // Nothing runs now, so Retry installs what is still not installed (the fake state never gained the cards).
    expect(installs[0]).toContain("music-gameplay");
  });

  it("settles an unreported pack that is installed by now as done", async () => {
    const { bridge, finish } = fakeBridge();
    const state = bridge.state;
    bridge.state = async () => ({ ...(await state()), running: true });
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["music"]));
    // music-title is installed at its version, so it was never planned: nothing to wait for.
    expect(store.plan.get()).toEqual([]);
    await store.start("en", new Set(["cards"]));
    bridge.state = async () => ({
      ...(await state()),
      running: false,
      installed: [{ name: "card-art-core", sha256: "bb", dir: "d", bytes: 30, files: [] }],
    });
    finish();
    await tick();
    expect(store.summary.get().failed).toEqual([]);
    expect(store.running.get()).toBe(false);
  });

  it("keeps a done event that lands while the state is being read", async () => {
    const { bridge, emit } = fakeBridge();
    const state = bridge.state;
    bridge.state = async () => {
      const read = await state();
      emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
      return { ...read, running: true };
    };
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]));
    expect(store.summary.get().blockingDone).toBe(true);
  });

  it("reads a cancel as stopped, not failed for the connection", async () => {
    const { bridge, emit } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]));
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "cancelled" });
    expect(store.cancelled.get()).toBe(true);
    expect(store.waitingForWifi.get()).toBe(false);
  });

  it("starts again by itself, Wi-Fi only, once a metered stop meets a connection that is not metered", async () => {
    vi.useFakeTimers();
    const { bridge, installs, options, emit, finish } = fakeBridge();
    const state = bridge.state;
    let metered = true;
    bridge.state = async () => ({ ...(await state()), metered });
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(installs).toHaveLength(1);
    metered = false;
    await vi.advanceTimersByTimeAsync(10000);
    expect(installs).toEqual([["card-art-core"], ["card-art-core"]]);
    expect(options.at(-1)).toMatchObject({ wifiOnly: true });
  });

  it("does not resume a pack the player removed while it waited, nor keeps waiting after a language change", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    let metered = true;
    bridge.state = async () => ({ ...(await state()), metered });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards", "music"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(5000);
    await store.remove(["music-gameplay"]);
    metered = false;
    await vi.advanceTimersByTimeAsync(10000);
    expect(installs.at(-1)).toEqual(["card-art-core"]);

    // A second wait that the card language ends: nothing resumes.
    const second = fakeBridge();
    second.bridge.state = async () => ({ ...(await state()), metered: true });
    const other = new MediaDownloadStore(second.bridge, PACKS);
    await other.start("en", new Set(["cards"]), { wifiOnly: true });
    second.emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    second.finish();
    await vi.advanceTimersByTimeAsync(5000);
    other.cancelWait();
    second.bridge.state = async () => ({ ...(await state()), metered: false });
    await vi.advanceTimersByTimeAsync(10000);
    expect(second.installs).toHaveLength(1);
    expect(other.plan.get()).toEqual([]);
  });

  describe("where the shell keeps the transfers of a download that waits for Wi-Fi (iOS)", () => {
    const CARDS_IN = {
      name: "card-art-core",
      sha256: "bb",
      dir: "assets/card-art/bundles/cards",
      bytes: 30,
      files: [],
    };
    const MUSIC_IN = { name: "music-title", sha256: "aa", dir: "music/title", bytes: 4, files: [] };
    async function waiting(shell: Partial<MediaState> = { resumes: true }) {
      vi.useFakeTimers();
      const fake = fakeBridge();
      const base = fake.bridge.state;
      const now: { state: Partial<MediaState> } = { state: { metered: true, ...shell } };
      const calls: string[] = [];
      fake.bridge.state = async () => ({ ...(await base()), ...now.state });
      const install = fake.bridge.install;
      fake.bridge.install = async (packs, o) => {
        calls.push(`install ${packs.map((p) => p.name).join(" ")}`);
        await install(packs, o);
      };
      fake.bridge.cancel = async () => void calls.push("cancel");
      const store = new MediaDownloadStore(fake.bridge, PACKS_TWO);
      const stopForMobileData = async (...names: string[]) => {
        for (const name of names) fake.emit({ name, phase: "failed", received: 0, total: 1, error: "metered" });
        fake.finish();
        await vi.advanceTimersByTimeAsync(0);
      };
      await store.start("en", new Set(["cards", "music"]), { wifiOnly: true });
      await stopForMobileData("card-art-core", "music-gameplay");
      expect(store.waitingForWifi.get()).toBe(true);
      calls.length = 0;
      return { store, calls, now, fake };
    }

    it("ends them when the wait ends without a download", async () => {
      const { store, calls } = await waiting();
      store.cancelWait();
      expect(calls).toEqual(["cancel"]);
      const other = await waiting({});
      other.store.cancelWait();
      expect(other.calls).toEqual([]);
    });

    it("asks again without a part the player removes, or once there is a network", async () => {
      const { store, calls } = await waiting();
      await store.remove(["music-title"]);
      expect(calls).toEqual(["install card-art-core"]);

      vi.stubGlobal("navigator", { onLine: false });
      const offline = await waiting();
      await offline.store.remove(["music-title"]);
      expect(offline.calls).toEqual(["cancel"]);
      expect(offline.store.waitingForWifi.get()).toBe(true);
      vi.unstubAllGlobals();
    });

    it("ends them when the first-launch flow turns off the part that waited", async () => {
      const { store, calls } = await waiting({ resumes: true, installed: [CARDS_IN, MUSIC_IN] });
      await store.start("en", new Set(["cards"]), { wifiOnly: true, replace: true });
      expect(calls).toEqual(["cancel"]);
      expect(store.waitingForWifi.get()).toBe(false);
    });

    it("ends them when other packs of the run failed, which is a failure with a Retry and no wait", async () => {
      const { store, calls, fake } = await waiting();
      await store.retry();
      fake.emit({ name: "card-art-core", phase: "failed", received: 0, total: 1, error: "metered" });
      fake.emit({ name: "music-gameplay", phase: "failed", received: 0, total: 1, error: "no room" });
      expect(calls).toEqual(["install card-art-core music-gameplay"]);
      fake.finish();
      await vi.advanceTimersByTimeAsync(0);
      expect(calls.at(-1)).toBe("cancel");
    });

    it("calls a wait off for good on Cancel", async () => {
      const { store, calls, now } = await waiting();
      await store.cancel();
      expect(calls).toEqual(["cancel"]);
      expect(store.waitingForWifi.get()).toBe(false);
      expect(store.cancelled.get()).toBe(true);
      now.state = { ...now.state, metered: false };
      await vi.advanceTimersByTimeAsync(120_000);
      expect(calls).toEqual(["cancel"]);
    });

    it("installs what arrived with the game away without waiting for Wi-Fi itself", async () => {
      const { store, calls, now } = await waiting();
      now.state = { ...now.state, partials: { bb: 29, cc: 7 } };
      await vi.advanceTimersByTimeAsync(5000);
      expect(calls).toEqual([]);
      expect(store.arrived.get()).toEqual({ doneBytes: 36, fraction: 36 / 38 });
      // One whole pack is enough: the shell installs it and has the other wait again.
      now.state = { ...now.state, partials: { bb: 30, cc: 7 } };
      await vi.advanceTimersByTimeAsync(10000);
      expect(calls).toEqual(["install card-art-core music-gameplay"]);
    });

    it("keeps counting what is on disk once the wait ends", async () => {
      const { store, now } = await waiting();
      now.state = { ...now.state, metered: false, partials: { bb: 20, cc: 7 } };
      await vi.advanceTimersByTimeAsync(5000);
      expect(store.waitingForWifi.get()).toBe(false);
      expect(store.running.get()).toBe(true);
      expect(store.summary.get().doneBytes).toBe(27);
    });

    it("looks for what arrived as soon as the game is back in front", async () => {
      const { calls, now } = await waiting();
      now.state = { ...now.state, partials: { bb: 30 } };
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(0);
      expect(calls).toEqual(["install card-art-core music-gameplay"]);
    });

    it("leaves a whole pack to the Wi-Fi on Android, whose install would stop for mobile data again", async () => {
      const { calls } = await waiting({ partials: { bb: 30 } });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(calls).toEqual([]);
    });

    it("stays cancelled when some packs had stopped for Wi-Fi before the Cancel", async () => {
      const { store, calls, now, fake } = await waiting();
      now.state = { ...now.state, partials: { bb: 30 } };
      await vi.advanceTimersByTimeAsync(5000);
      fake.emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "metered" });
      await store.cancel();
      fake.emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
      fake.finish();
      now.state = { ...now.state, metered: false };
      await vi.advanceTimersByTimeAsync(120_000);
      expect(store.cancelled.get()).toBe(true);
      expect(calls).toEqual(["install card-art-core music-gameplay", "cancel"]);
    });

    it("ends the wait when all that waited is removed, with no network either", async () => {
      vi.stubGlobal("navigator", { onLine: false });
      const { store, calls } = await waiting({ resumes: true, installed: [CARDS_IN, MUSIC_IN] });
      await store.remove(["music-title"]);
      expect(store.waitingForWifi.get()).toBe(false);
      expect(store.plan.get()).toEqual([]);
      expect(calls).toEqual(["cancel"]);
      vi.unstubAllGlobals();
    });

    it("has it go on with what waits while another part downloads on mobile data", async () => {
      const { store, fake } = await waiting();
      await store.start("en", new Set(["music"]), { wifiOnly: false });
      expect(fake.options.at(-1)).toEqual({ wifiOnly: false, keep: ["bb"] });
    });
  });

  it("does not resume with no network, backs its checks off, and checks at once on the browser's online event", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    let calls = 0;
    bridge.state = async () => (calls++, { ...(await state()), metered: false });
    const store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    const online = vi.fn(() => false);
    vi.stubGlobal("navigator", { onLine: false });
    Object.defineProperty(navigator, "onLine", { get: online, configurable: true });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(5000 + 10000 + 20000);
    expect(installs).toHaveLength(1);
    const before = calls;
    await vi.advanceTimersByTimeAsync(30000);
    expect(calls - before).toBe(1);
    online.mockReturnValue(true);
    window.dispatchEvent(new Event("online"));
    await vi.advanceTimersByTimeAsync(0);
    expect(installs).toHaveLength(2);
    vi.unstubAllGlobals();
  });

  it("drops the whole part removed while waiting, not only its packs already in, and takes it back when asked again", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    let metered = true;
    bridge.state = async () => ({ ...(await state()), metered });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards", "music"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(5000);
    // Only the music pack already in is removed; the one still waiting goes with it.
    await store.remove(["music-title"]);
    metered = false;
    await vi.advanceTimersByTimeAsync(10000);
    expect(installs.at(-1)).toEqual(["card-art-core"]);
    // A later wait: the player asks for the music again, Wi-Fi only, and it is planned once more.
    metered = true;
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    metered = false;
    await store.start("en", new Set(["music"]), { wifiOnly: true });
    expect(installs.at(-1)).toContain("music-gameplay");
  });

  /** A shell with every pack of `packs` on disk; `mark` leaves one damaged, as the shells' check records it. */
  function installedBridge(packs: readonly { name: string; dir: string; sha256: string }[]) {
    const fake = fakeBridge();
    const plain = fake.bridge.state;
    const sums = new Map(packs.map((p) => [p.name, p.sha256]));
    const found: string[] = [];
    let extra = {};
    fake.bridge.state = async () => ({
      ...(await plain()),
      installed: packs
        .filter((p) => sums.has(p.name))
        .map((p) => ({ name: p.name, sha256: sums.get(p.name)!, dir: p.dir, bytes: 1, files: [] })),
      ...extra,
    });
    fake.bridge.check = async () => {
      const damaged = found.filter((name) => sums.get(name));
      for (const name of damaged) sums.set(name, "");
      return damaged;
    };
    const land = (name: string): void => {
      sums.set(name, packs.find((p) => p.name === name)!.sha256);
      fake.emit({ name, phase: "done", received: 1, total: 1 });
    };
    return { ...fake, sums, found, land, set: (next: object) => (extra = next) };
  }
  const ES = { name: "card-art-es", dir: "assets/card-art-locales/es/bundles", size: 9, url: "", sha256: "ee" };
  const ALL = [...PACKS_TWO, ES];

  it("repairs only the damaged packs, of every language, over Wi-Fi only, and holds a removal while it checks", async () => {
    const { bridge, installs, options, sums, found, land, finish } = installedBridge(ALL);
    // Never downloaded: a repair leaves it alone.
    sums.delete("music-title");
    const store = new MediaDownloadStore(bridge, ALL);
    expect(await store.repair("en")).toBe("ok");
    expect(installs).toEqual([]);
    found.push("music-gameplay", "card-art-es");
    const repair = store.repair("en");
    expect(store.checking.get()).toBe(true);
    expect(await store.repair("en")).toBe("failed");
    const removal = store.remove(["card-art-core"]);
    expect(store.removing.get()).toBe(false);
    expect(await repair).toBe("repairing");
    await removal;
    expect(installs).toEqual([["music-gameplay", "card-art-es"]]);
    expect(options[0]).toMatchObject({ wifiOnly: true });
    expect(store.checking.get()).toBe(false);
    land("music-gameplay");
    land("card-art-es");
    finish();
    await tick();
    expect(store.running.get()).toBe(false);
  });

  it("finds a pack damaged earlier whose download failed, and says repaired only once it is in", async () => {
    const { bridge, installs, found, land, emit, finish } = installedBridge(ALL);
    const store = new MediaDownloadStore(bridge, ALL);
    found.push("music-gameplay");
    await store.repair("en");
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "no network" });
    finish();
    await tick();
    expect(store.repaired.get()).toBe("repairing");
    // The shell's check skips it now (no checksum to match), so its answer is empty.
    expect(await store.repair("en")).toBe("repairing");
    expect(installs).toEqual([["music-gameplay"], ["music-gameplay"]]);
    land("music-gameplay");
    finish();
    await tick();
    expect(store.repaired.get()).toBe("done");
  });

  it("does not take the end of its check for the end of the download that follows", async () => {
    const { bridge, found, set, finish } = installedBridge(ALL);
    const store = new MediaDownloadStore(bridge, ALL);
    found.push("music-gameplay");
    await store.repair("en");
    set({ running: true });
    finish();
    await tick();
    expect(store.running.get()).toBe(true);
  });

  it("updates an older pack the shell cannot check, in the same repair", async () => {
    const { bridge, installs, sums } = installedBridge(ALL);
    sums.set("card-art-es", "older");
    expect(await new MediaDownloadStore(bridge, ALL).repair("en")).toBe("repairing");
    expect(installs).toEqual([["card-art-es"]]);
  });

  it("downloads a waiting repair on mobile data when asked, and forgets it when the card language changes", async () => {
    const { bridge, installs, options, found, emit, finish, set } = installedBridge(ALL);
    const store = new MediaDownloadStore(bridge, ALL);
    const waits = async (): Promise<void> => {
      emit({ name: "card-art-es", phase: "failed", received: 0, total: 9, error: "metered" });
      finish();
      await tick();
      expect(store.waitingForWifi.get()).toBe(true);
    };
    found.push("card-art-es");
    set({ metered: true });
    await store.repair("en");
    await waits();
    await store.repairNow();
    expect(installs.at(-1)).toEqual(["card-art-es"]);
    expect(options.at(-1)).toMatchObject({ wifiOnly: false });
    await waits();
    store.cancelWait();
    expect(store.repaired.get()).toBeNull();
  });

  it("adds what a chosen file has for this version, from the file, and says how it went", async () => {
    const { bridge, installs, options, sums, emit, land, finish, set } = installedBridge(ALL);
    const store = new MediaDownloadStore(bridge, ALL);
    const added: string[][] = [];
    const add = (picked: readonly string[] | null) => {
      bridge.pick = async () => picked;
      return store.addFromFile(
        "en",
        { title: "Add", filterName: "Media" },
        (p) => p.name !== "music-title",
        (parts) => added.push([...parts]),
      );
    };
    await add(null);
    expect(store.fileAdded.get()).toBeNull();
    // "aa" is the music this build carries itself.
    await add(["ff", "aa"]);
    expect(store.fileAdded.get()).toBe("wrongFile");
    await add(["bb", "ff"]);
    expect(store.fileAdded.get()).toBe("nothing");
    sums.delete("card-art-core");
    sums.delete("card-art-es");
    set({ freeBytes: 1, partials: { ee: 1 } });
    await add(["bb", "ee"]);
    expect(store.fileAdded.get()).toBe("noRoom");
    expect(installs).toEqual([]);
    set({});
    // The Spanish cards are no part of an English player's: they come in, and are nobody's choice to keep current.
    await add(["bb", "ee"]);
    expect(installs).toEqual([["card-art-core", "card-art-es"]]);
    expect(options[0]).toMatchObject({ fromFile: true });
    expect(store.fileAdded.get()).toBe("adding");
    land("card-art-core");
    emit({ name: "card-art-es", phase: "failed", received: 0, total: 9, error: "the file ends early" });
    finish();
    await tick();
    expect(store.fileAdded.get()).toBe("failed");
    expect(added).toEqual([]);
    expect(store.runWifiOnly).toBe(true);
    // Retry reads the file again, not the network.
    await store.retry();
    expect(installs.at(-1)).toEqual(["card-art-es"]);
    expect(options.at(-1)).toMatchObject({ fromFile: true });
    expect(store.fileAdded.get()).toBe("adding");
    land("card-art-es");
    finish();
    await tick();
    expect(store.fileAdded.get()).toBe("done");
    expect(added).toEqual([["cards"]]);
    // An ordinary download after it goes to the network again.
    sums.delete("music-title");
    await store.start("en", new Set(["music"]));
    expect(options.at(-1)).not.toMatchObject({ fromFile: true });
    expect(store.fileAdded.get()).toBeNull();
    // Another download is under way by the time the dialog closes: the file is not read, and it says so.
    land("music-title");
    finish();
    await tick();
    sums.delete("card-art-core");
    sums.delete("music-title");
    bridge.pick = async () => {
      await store.start("en", new Set(["music"]));
      return ["bb"];
    };
    await store.addFromFile(
      "en",
      { title: "", filterName: "" },
      () => true,
      () => {},
    );
    expect(store.fileAdded.get()).toBe("busy");
  });

  it("starts a download once a check from before a reload is over", async () => {
    vi.useFakeTimers();
    const { bridge, installs, sums, set } = installedBridge(ALL);
    sums.delete("card-art-core");
    set({ running: true, checking: true });
    const store = new MediaDownloadStore(bridge, ALL);
    const started = store.start("en", new Set(["cards"]));
    await vi.advanceTimersByTimeAsync(3000);
    expect(installs).toEqual([]);
    set({});
    await vi.advanceTimersByTimeAsync(1000);
    await started;
    expect(installs).toEqual([["card-art-core"]]);
  });

  it("downloads nothing when the folder goes while a start waits for a move (#1827)", async () => {
    vi.useFakeTimers();
    const { bridge, installs, sums, set } = installedBridge(ALL);
    sums.delete("card-art-core");
    set({ running: true, moving: true });
    const store = new MediaDownloadStore(bridge, ALL);
    const started = store.start("en", new Set(["cards"]));
    await vi.advanceTimersByTimeAsync(3000);
    set({ missing: true });
    await vi.advanceTimersByTimeAsync(1000);
    expect(await started).toBe("missing");
    expect(installs).toEqual([]);
    expect(store.running.get()).toBe(false);
  });

  it("resumes a repair that waited for Wi-Fi with the same packs, also after another download went first", async () => {
    vi.useFakeTimers();
    for (const between of [false, true]) {
      const { bridge, installs, sums, found, emit, land, finish, set } = installedBridge(ALL);
      sums.delete("card-art-core");
      sums.delete("music-title");
      const store = new MediaDownloadStore(bridge, ALL);
      found.push("music-gameplay", "card-art-es");
      set({ metered: true });
      await store.repair("en");
      for (const name of ["music-gameplay", "card-art-es"])
        emit({ name, phase: "failed", received: 0, total: 8, error: "metered" });
      finish();
      await vi.advanceTimersByTimeAsync(0);
      expect(store.waitingForWifi.get()).toBe(true);
      if (between) {
        await store.start("en", new Set(["cards"]), { wifiOnly: false });
        expect(installs.at(-1)).toEqual(["card-art-core"]);
        land("card-art-core");
        finish();
        await vi.advanceTimersByTimeAsync(0);
      } else {
        set({ metered: false });
        await vi.advanceTimersByTimeAsync(10000);
      }
      expect(installs.at(-1)).toEqual(["music-gameplay", "card-art-es"]);
      expect(installs).toHaveLength(between ? 3 : 2);
    }
  });

  it("says there is no room for the damaged packs, or that the check failed, and downloads nothing", async () => {
    const { bridge, installs, found, set, emit, finish } = installedBridge(ALL);
    const store = new MediaDownloadStore(bridge, ALL);
    found.push("music-gameplay");
    set({ freeBytes: 10 });
    expect(await store.repair("en")).toBe("noRoom");
    // Most of it is on disk already, from a repair that was stopped.
    set({ freeBytes: 10, partials: { cc: 8 } });
    expect(await store.repair("en")).toBe("repairing");
    expect(installs.splice(0)).toEqual([["music-gameplay"]]);
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "network" });
    finish();
    await tick();
    bridge.check = async () => Promise.reject(new Error("installing"));
    expect(await store.repair("en")).toBe("failed");
    expect(store.repaired.get()).toBe("failed");
    expect(installs).toEqual([]);
  });

  it("says a download outlives the game only while nothing is queued behind it", async () => {
    const { bridge } = fakeBridge();
    const plain = bridge.state;
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]));
    expect(store.outlivesGame).toBe(false);
    bridge.state = async () => ({ ...(await plain()), stays: true });
    await store.refresh();
    expect(store.outlivesGame).toBe(true);
    // The page holds what waits, and goes with the window.
    expect(await store.start("en", new Set(["music"]))).toBe("queued");
    expect(store.outlivesGame).toBe(false);
  });

  it("removes everything at once where the shell can, never over a download", async () => {
    const { bridge, emit } = fakeBridge();
    expect(new MediaDownloadStore(bridge, PACKS).canRemoveAll).toBe(false);
    const clear = vi.fn(async (): Promise<string[]> => []);
    bridge.clear = clear;
    const store = new MediaDownloadStore(bridge, PACKS);
    expect(store.canRemoveAll).toBe(true);
    await store.start("en", new Set(["cards"]));
    expect(await store.removeAll()).toBe("refused");
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "cancelled" });
    expect(await store.removeAll()).toBe("removed");
    expect(clear).toHaveBeenCalledTimes(1);
    expect(store.removing.get()).toBe(false);
    clear.mockRejectedValueOnce("installing");
    expect(await store.removeAll()).toBe("refused");
    clear.mockRejectedValueOnce("partly: Access is denied. (os error 5)");
    expect(await store.removeAll()).toBe("partly");
    expect(store.removeFailed.get()).toEqual([]);
    clear.mockResolvedValueOnce(["E:/Marvel Champions Media"]);
    expect(await store.removeAll()).toBe("partly");
    expect(store.removeFailed.get()).toEqual(["E:/Marvel Champions Media"]);
    expect(await store.removeAll()).toBe("removed");
    expect(store.removeFailed.get()).toBeNull();
  });

  it("removes every pack it can when one removal fails, and says the removal did not all go", async () => {
    const { bridge } = fakeBridge();
    const removed: string[] = [];
    bridge.remove = async (name: string) => {
      if (name === "music-title") throw new Error("installing");
      removed.push(name);
    };
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    expect(await store.remove(["music-title", "music-gameplay"])).toBe(false);
    expect(removed).toEqual(["music-gameplay"]);
    expect(await store.remove(["music-gameplay"])).toBe(true);
  });

  it("forgets the cards queued from a Wi-Fi wait once they are removed, or once a start names another language", async () => {
    vi.useFakeTimers();
    for (const how of ["remove", "language"] as const) {
      const { bridge, installs, emit, finish } = fakeBridge();
      const state = bridge.state;
      bridge.state = async () => ({ ...(await state()), metered: true });
      const store = new MediaDownloadStore(bridge, PACKS_TWO);
      await store.start("en", new Set(["cards"]), { wifiOnly: true });
      emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
      finish();
      await vi.advanceTimersByTimeAsync(0);
      await store.start("en", new Set(["music"]), { wifiOnly: false });
      const before = installs.length;
      if (how === "remove") await store.remove(["card-art-core"]);
      else await store.start("es", new Set(["cards"]), { wifiOnly: false });
      emit({ name: "music-gameplay", phase: "done", received: 8, total: 8 });
      finish();
      await vi.advanceTimersByTimeAsync(0);
      expect(installs.slice(before).some((run) => run.includes("card-art-core"))).toBe(false);
    }
  });

  it("reports a removal that went through as done when the look at what is left fails", async () => {
    const { bridge } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    bridge.state = async () => {
      throw new Error("state failed");
    };
    expect(await store.remove(["music-title"])).toBe(true);
    expect(store.removeFailed.get()).toBeNull();
  });

  it("takes a part removed while waiting out of the waiting parts, so a Spanish resume plans the English fill-in", async () => {
    vi.useFakeTimers();
    const packs: MediaPackRequest[] = [
      { name: "card-art-es", dir: "assets/card-art-locales/es/cards", size: 30, url: "", sha256: "a" },
      { name: "card-art-es-fill", dir: "assets/card-art", size: 10, url: "", sha256: "b" },
      { name: "card-art-core", dir: "assets/card-art/bundles/cards", size: 30, url: "", sha256: "c" },
    ];
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    let metered = true;
    bridge.state = async () => ({ ...(await state()), metered });
    const store = new MediaDownloadStore(bridge, packs);
    await store.start("es", new Set(["cards", "keepEnglish"]), { wifiOnly: true });
    for (const name of installs.at(-1)!) emit({ name, phase: "failed", received: 0, total: 10, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(5000);
    await store.remove(["card-art-core"]);
    metered = false;
    await vi.advanceTimersByTimeAsync(10000);
    expect(installs.at(-1)).toContain("card-art-es-fill");
    expect(installs.at(-1)).not.toContain("card-art-core");
  });

  it("keeps a part removed while waiting out of a second resume", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    let metered = true;
    bridge.state = async () => ({ ...(await state()), metered });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards", "music"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(5000);
    await store.remove(["music-gameplay"]);
    metered = false;
    await vi.advanceTimersByTimeAsync(10000);
    expect(installs.at(-1)).toEqual(["card-art-core"]);
    metered = true;
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    metered = false;
    await vi.advanceTimersByTimeAsync(10000);
    expect(installs.at(-1)).toEqual(["card-art-core"]);
  });

  it("keeps the cards waiting for Wi-Fi when the music is started on mobile data meanwhile", async () => {
    vi.useFakeTimers();
    const { bridge, installs, options, emit, finish } = fakeBridge();
    const state = bridge.state;
    bridge.state = async () => ({ ...(await state()), metered: true });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await store.start("en", new Set(["music"]), { wifiOnly: false });
    expect(installs.at(-1)).toEqual(["music-gameplay"]);
    expect(options.at(-1)).toMatchObject({ wifiOnly: false });
    // The music's run ends: the cards go again, Wi-Fi only, and a Retry keeps that choice.
    emit({ name: "music-gameplay", phase: "done", received: 8, total: 8 });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(installs.at(-1)).toEqual(["card-art-core"]);
    expect(options.at(-1)).toMatchObject({ wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "boom" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await store.retry();
    expect(options.at(-1)).toMatchObject({ wifiOnly: true });
  });

  it("waits for its own run's finish before a new start, never following the run that is ending", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    let shellRunning = false;
    const state = bridge.state;
    bridge.state = async () => ({ ...(await state()), running: shellRunning });
    const install = bridge.install;
    bridge.install = async (packs, o) => ((shellRunning = true), install(packs, o));
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]));
    // The last pack reports (the store's run reads ended) before the shell clears its flag and sends finished.
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "cancelled" });
    expect(store.running.get()).toBe(false);
    const next = store.start("en", new Set(["music"]));
    await vi.advanceTimersByTimeAsync(0);
    expect(installs).toEqual([["card-art-core"]]);
    shellRunning = false;
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await next;
    expect(installs.at(-1)).toEqual(["music-gameplay"]);
  });

  it("keeps a cancel pressed while the start is still setting up", async () => {
    const { bridge, installs } = fakeBridge();
    const cancels: number[] = [];
    bridge.cancel = async () => void cancels.push(1);
    const install = bridge.install;
    let release: () => void = () => {};
    bridge.install = async (packs, o) => {
      await new Promise<void>((r) => (release = r));
      await install(packs, o);
    };
    const store = new MediaDownloadStore(bridge, PACKS);
    const started = store.start("en", new Set(["cards"]));
    await tick();
    await tick();
    await store.cancel();
    release();
    await started;
    expect(installs).toEqual([["card-art-core"]]);
    expect(cancels.length).toBe(2);
  });

  it("does not install at all when cancelled before the plan is made", async () => {
    const { bridge, installs } = fakeBridge();
    const state = bridge.state;
    let store: MediaDownloadStore;
    bridge.state = async () => {
      await store.cancel();
      return state();
    };
    store = new MediaDownloadStore(bridge, PACKS);
    await store.start("en", new Set(["cards"]));
    expect(installs).toEqual([]);
    expect(store.cancelled.get()).toBe(true);
  });

  it("lets only one of two starts made while its own run is finishing through; the other queues", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]));
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    const music = store.start("en", new Set(["music"]));
    const cards = store.start("es", new Set(["cards"]));
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(await Promise.all([music, cards])).toEqual(["started", "queued"]);
    expect(installs).toEqual([["card-art-core"], ["music-gameplay"]]);
  });

  it("honours a cancel made while a start waits for its own run's finish", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]));
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    const music = store.start("en", new Set(["music"]));
    await store.cancel();
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await music;
    expect(installs).toEqual([["card-art-core"]]);
  });

  it("does not wait for good when the shell never says its run finished", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]));
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    const next = store.start("en", new Set(["music"]));
    await vi.advanceTimersByTimeAsync(5000);
    await next;
    expect(installs.at(-1)).toEqual(["music-gameplay"]);
  });

  it("keeps the cards that waited for Wi-Fi when the music run started meanwhile is cancelled", async () => {
    vi.useFakeTimers();
    const { bridge, installs, options, emit, finish } = fakeBridge();
    const state = bridge.state;
    bridge.state = async () => ({ ...(await state()), metered: true });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await store.start("en", new Set(["music"]), { wifiOnly: false });
    await store.cancel();
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "cancelled" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(installs.at(-1)).toEqual(["card-art-core"]);
    expect(options.at(-1)).toMatchObject({ wifiOnly: true });
  });

  it("lets the first-launch flow's Download replace a plan waiting for Wi-Fi, not join it", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["music"]), { wifiOnly: true });
    emit({ name: "music-gameplay", phase: "failed", received: 0, total: 8, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await store.start("en", new Set(["cards"]), { wifiOnly: true, replace: true });
    expect(installs.at(-1)).toEqual(["card-art-core"]);
  });

  it("carries the waiting cards into a Wi-Fi only start", async () => {
    vi.useFakeTimers();
    const { bridge, installs, emit, finish } = fakeBridge();
    const state = bridge.state;
    bridge.state = async () => ({ ...(await state()), metered: true });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["cards"]), { wifiOnly: true });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 30, error: "metered" });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    await store.start("en", new Set(["music"]), { wifiOnly: true });
    expect(installs.at(-1)).toEqual(["card-art-core", "music-gameplay"]);
  });

  it("is unavailable on the web", () => {
    expect(new MediaDownloadStore(null).available).toBe(false);
  });

  it("ignores a second start while the first is still setting up", async () => {
    const { bridge, installs } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS);
    await Promise.all([store.start("en", new Set(["cards"])), store.start("en", new Set(["cards"]))]);
    expect(installs).toHaveLength(1);
  });

  it("says what a start did: started, queued behind one still starting, or nothing left to download", async () => {
    const { bridge } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS);
    const [first, second] = await Promise.all([
      store.start("en", new Set(["cards"])),
      store.start("en", new Set(["cards"])),
    ]);
    expect([first, second]).toEqual(["started", "queued"]);
    expect(await new MediaDownloadStore(fakeBridge().bridge, PACKS).start("en", new Set(["music"]))).toBe("nothing");
  });

  it("counts every pack failed, with a Retry, when following the download cannot start", async () => {
    const { bridge, installs } = fakeBridge();
    const onProgress = bridge.onProgress;
    let refuse = true;
    bridge.onProgress = async (l) => {
      if (refuse) throw new Error("no listener");
      return onProgress(l);
    };
    const store = new MediaDownloadStore(bridge, PACKS);
    expect(await store.start("en", new Set(["cards"]))).toBe("started");
    expect(store.summary.get().failed.map((f) => f.name)).toEqual(["card-art-core"]);
    expect(store.running.get()).toBe(false);
    expect(installs).toEqual([]);
    refuse = false;
    await store.retry();
    expect(installs).toEqual([["card-art-core"]]);
  });

  it("queues a start the running download does not carry, and runs it when that download ends", async () => {
    const { bridge, installs, emit, finish } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["music"]));
    expect(installs).toEqual([["music-gameplay"]]);
    // The same request follows the run; the cards are not in it, so they wait behind it.
    await store.start("en", new Set(["music"]));
    await store.start("en", new Set(["cards"]));
    expect(installs).toHaveLength(1);
    emit({ name: "music-gameplay", phase: "done", received: 8, total: 8 });
    finish();
    await vi.waitFor(() => expect(installs).toEqual([["music-gameplay"], ["card-art-core"]]));
  });

  it("keeps every start queued behind a run, each with its own mobile data choice", async () => {
    const PACKS_THREE = [...PACKS_TWO, { name: "music-hero", dir: "music/hero", size: 2, url: "", sha256: "dd" }];
    const { bridge, installs, options, emit, finish } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_THREE);
    await store.start("en", new Set(["cards"]));
    const music = new Set<"music">(["music"]);
    await store.start("en", music, { wifiOnly: true, skip: new Set(["music-hero"]) });
    await store.start("en", music, { wifiOnly: false });
    emit({ name: "card-art-core", phase: "done", received: 30, total: 30 });
    finish();
    await vi.waitFor(() => expect(installs).toHaveLength(2));
    expect(installs[1]).toEqual(["music-gameplay"]);
    expect(options[1]).toMatchObject({ wifiOnly: true });
    emit({ name: "music-gameplay", phase: "done", received: 8, total: 8 });
    finish();
    await vi.waitFor(() => expect(installs).toHaveLength(3));
    // The fake shell never lists music-gameplay as installed, so the second start asks for it again.
    expect(installs[2]).toEqual(["music-gameplay", "music-hero"]);
    expect(options[2]).toMatchObject({ wifiOnly: false });
  });

  it("does not start a queued request after a cancel", async () => {
    const { bridge, installs, finish } = fakeBridge();
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    await store.start("en", new Set(["music"]));
    await store.start("en", new Set(["cards"]));
    await store.cancel();
    finish();
    await tick();
    expect(installs).toHaveLength(1);
  });

  it("waits out a removal before it starts, never following it as a download", async () => {
    const { bridge, installs } = fakeBridge();
    let releaseRemove: () => void = () => {};
    let removing = false;
    bridge.remove = () => ((removing = true), new Promise<void>((resolve) => (releaseRemove = resolve)));
    const baseState = bridge.state;
    bridge.state = async () => ({ ...(await baseState()), running: removing });
    const store = new MediaDownloadStore(bridge, PACKS_TWO);
    const removal = store.remove(["music-title"]);
    await tick();
    expect(store.removing.get()).toBe(true);
    const started = store.start("en", new Set(["cards"]));
    await tick();
    expect(installs).toHaveLength(0);
    removing = false;
    releaseRemove();
    await removal;
    await started;
    expect(store.removing.get()).toBe(false);
    expect(installs).toEqual([["card-art-core"]]);
  });

  it("asks again after the shell refuses an install as already installing", async () => {
    vi.useFakeTimers();
    try {
      const { bridge } = fakeBridge();
      let calls = 0;
      bridge.install = async () => {
        calls += 1;
        if (calls < 3) throw new Error("already installing");
      };
      const store = new MediaDownloadStore(bridge, PACKS);
      const started = store.start("en", new Set(["cards"]));
      await vi.advanceTimersByTimeAsync(3000);
      await started;
      expect(calls).toBe(3);
      expect(store.summary.get().failed).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});
