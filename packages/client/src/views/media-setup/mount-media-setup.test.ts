// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announceLanguageChange } from "../../language-change.js";
import { SCENES } from "../../scenes/keys.js";
import { state } from "../../shared/stores/signals.js";
import {
  endMediaRestart,
  markPlayNow,
  markSetupFinished,
  MEDIA_SETUP_KEY,
  noteMediaSetupShown,
  readMediaSetup,
  resetMediaRestartForTests,
  resetMediaSetupShownForTests,
  restartMediaSetup,
} from "../../view/media-setup-model.js";

let artLanguage = "en";
let cardArtStyle: "original" | "v2" = "original";
vi.mock("../../art/art-source.js", () => ({
  artLanguageNow: () => artLanguage,
  cardArtStyleNow: () => cardArtStyle,
}));
// The flow's screen request: accepted unless a test refuses it (Title left while the flow's code loaded).
const goToScreen = vi.fn(async (..._args: unknown[]) => true);
vi.mock("../../ui/transitions.js", () => ({ requestScreenAsync: (...args: unknown[]) => goToScreen(...args) }));
vi.mock("./mount-media-strip.js", () => ({ startMediaStrip: () => {} }));

const runningSignal = state(false);
const stateTick = state(0);
const pack = (name: string, dir: string) => ({ name, dir, size: 10, url: "", sha256: "aa" });
const fake = {
  available: true,
  packs: [pack("card-art-core", "assets/card-art/bundles/cards"), pack("music-title", "music/title")],
  installed: [] as { name: string; sha256: string }[],
  started: [] as unknown[],
  get running() {
    return runningSignal.get();
  },
  set running(value: boolean) {
    runningSignal.set(value);
  },
  runParts: new Set<string>(),
  runWifiOnly: true,
  cancelled: 0,
  waitCancelled: 0,
  decided: 0,
  goesOn: false,
  slowCancel: false,
  queueLikeReal: false,
  queued: [] as unknown[],
  state: { installed: [] } as object | null,
  removing: false,
};
const store = {
  get available() {
    return fake.available;
  },
  packs: fake.packs,
  refresh: async () => {},
  startDeciding: () => ((fake.decided = 0), () => void (fake.decided = fake.started.length + 1)),
  removing: { get: () => fake.removing },
  mediaState: { get: () => (stateTick.get(), fake.state) },
  installedNames: { get: () => new Set(fake.installed.filter((p) => p.sha256 === "aa").map((p) => p.name)) },
  presentNames: { get: () => new Set(fake.installed.map((p) => p.name)) },
  running: { get: () => fake.running },
  get runParts() {
    return fake.runParts;
  },
  get runWifiOnly() {
    return fake.runWifiOnly;
  },
  // Like the real store: a start asked for while a run is under way queues behind it; a start that runs makes it run.
  start: async (...args: unknown[]) => {
    if (fake.queueLikeReal && fake.running) return void fake.queued.push(args);
    fake.started.push(args);
    if (fake.queueLikeReal) fake.running = true;
  },
  cancel: async (how?: { goesOn?: boolean }) => {
    fake.cancelled += 1;
    fake.goesOn = how?.goesOn === true;
    if (!fake.slowCancel) fake.running = false;
  },
  cancelWait: () => void (fake.waitCancelled += 1),
};
vi.mock("../../shared/stores/media-download.store.js", () => ({ mediaDownload: () => store }));

const { catchUpMedia, mountMediaSetup, mediaSetupDue, resetMediaSetupForTests } =
  await import("./mount-media-setup.js");

function router(scene: string) {
  const listeners = new Set<(change: { route: { scene: string } }) => void>();
  return {
    current: { scene },
    onChange: (l: (change: { route: { scene: string } }) => void) => (listeners.add(l), () => listeners.delete(l)),
    go(next: string) {
      this.current = { scene: next };
      for (const l of listeners) l({ route: { scene: next } });
    },
    listeners,
  };
}
const scene = { scene: { key: "title" } } as never;

beforeEach(() => {
  localStorage.clear();
  goToScreen.mockClear();
  resetMediaSetupForTests();
  resetMediaSetupShownForTests();
  resetMediaRestartForTests();
  artLanguage = "en";
  Object.assign(fake, {
    available: true,
    installed: [],
    started: [],
    running: false,
    cancelled: 0,
    waitCancelled: 0,
    decided: 0,
    slowCancel: false,
    state: { installed: [] },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("when the media flow is due", () => {
  it("is due only with a bridge and cards missing", async () => {
    expect(await mediaSetupDue(store as never)).toBe(true);
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    expect(await mediaSetupDue(store as never)).toBe(false);
    fake.installed = [];
    fake.available = false;
    expect(await mediaSetupDue(store as never)).toBe(false);
  });

  it("neither opens the flow nor catches up while the folder the player chose is missing (#1827)", async () => {
    fake.state = { installed: [], chosen: true, missing: true };
    expect(await mediaSetupDue(store as never)).toBe(false);
    markSetupFinished(new Set(["cards", "music"]));
    expect(await catchUpMedia(store as never)).toBe(false);
    expect(fake.started).toEqual([]);
  });

  it("does what the launch could not once that folder is back, and nothing when another is chosen (#1827)", async () => {
    const look = async (state: object) => {
      fake.state = { installed: [], chosen: true, ...state };
      stateTick.set(stateTick.get() + 1);
      await new Promise((resolve) => setTimeout(resolve, 0));
    };
    markSetupFinished(new Set(["cards"]));
    fake.state = { installed: [], chosen: true, root: "E:/media", missing: true };
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    await look({ root: "E:/media", missing: true, freeBytes: 1 });
    expect(fake.started).toEqual([]);
    await look({ root: "E:/media", missing: false });
    expect(fake.started).toHaveLength(1);
    await look({ root: "E:/media", missing: false, freeBytes: 1 });
    expect(fake.started).toHaveLength(1);
    await look({ root: "E:/media", missing: true });
    await look({ root: "C:/media", missing: false });
    expect(fake.started).toHaveLength(1);
  });

  it("writes no setup record in a build that carries its media, so a later downloading update still sees an updating player", async () => {
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    localStorage.setItem("mc-settings", "{}");
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    expect(localStorage.getItem(MEDIA_SETUP_KEY)).toBeNull();
    expect(goToScreen).not.toHaveBeenCalled();
  });

  it("lets the Title offer media only once the launch's own download has started, or could not (#1721)", async () => {
    markSetupFinished(new Set(["cards"]));
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(fake.started).toHaveLength(1);
    expect(fake.decided).toBe(2);
    resetMediaSetupForTests();
    fake.decided = 0;
    const start = vi.spyOn(store, "start").mockRejectedValueOnce(new Error("no shell"));
    await expect(mountMediaSetup(() => scene, router(SCENES.title) as never)).rejects.toThrow("no shell");
    start.mockRestore();
    expect(fake.decided).toBeGreaterThan(0);
  });

  it("routes to the flow from Title, once", async () => {
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(true);
    expect(goToScreen).toHaveBeenCalledWith(scene, SCENES.mediaSetup);
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    expect(goToScreen).toHaveBeenCalledTimes(1);
  });

  it("offers the flow again when Title comes back after its screen request was refused", async () => {
    vi.useFakeTimers();
    goToScreen.mockResolvedValueOnce(false);
    const r = router(SCENES.title);
    expect(await mountMediaSetup(() => scene, r as never)).toBe(false);
    expect(goToScreen).toHaveBeenCalledTimes(1);
    r.go(SCENES.decks);
    r.go(SCENES.title);
    await vi.advanceTimersByTimeAsync(1);
    expect(goToScreen).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("leaves a launch link's screen alone and offers the flow when Title shows", async () => {
    vi.useFakeTimers();
    const r = router(SCENES.roomLobby);
    expect(await mountMediaSetup(() => scene, r as never)).toBe(false);
    expect(goToScreen).not.toHaveBeenCalled();
    r.go(SCENES.title);
    await vi.advanceTimersByTimeAsync(1);
    expect(goToScreen).toHaveBeenCalledWith(scene, SCENES.mediaSetup);
    expect(r.listeners.size).toBe(1); // only the rerun watch is left
    vi.useRealTimers();
  });

  it("does not reopen a flow a reload opened on its own address once Not now brings Title", async () => {
    vi.useFakeTimers();
    const r = router(SCENES.mediaSetup);
    expect(await mountMediaSetup(() => scene, r as never)).toBe(false);
    // The routed page opened on its address, and Not now leaves for Title.
    noteMediaSetupShown();
    r.go(SCENES.title);
    await vi.advanceTimersByTimeAsync(1);
    expect(goToScreen).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("leaves a rerun started in this launch alone at mount, and ends one a Title commit finds still open", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"] }));
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    restartMediaSetup(); // this launch's own rerun: its page is the one open
    const r = router(SCENES.mediaSetup);
    await mountMediaSetup(() => scene, r as never);
    expect(readMediaSetup()).toMatchObject({ finished: false, before: { finished: true } });
    expect(fake.started).toHaveLength(0);
    // Its hand-over was cancelled: Title shows with the rerun still open, which is stale now.
    r.go(SCENES.title);
    expect(readMediaSetup()).toMatchObject({ finished: true, parts: ["cards"] });
    expect(readMediaSetup().before).toBeUndefined();
  });

  it("downloads quietly, Wi-Fi only, for a player who finished the flow, with no routing", async () => {
    localStorage.setItem(
      MEDIA_SETUP_KEY,
      JSON.stringify({ updating: false, whySeen: true, finished: true, parts: ["cards", "music"] }),
    );
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    expect(goToScreen).not.toHaveBeenCalled();
    expect(fake.started).toHaveLength(1);
    expect(fake.started[0]).toEqual(["en", new Set(["cards", "music"]), { wifiOnly: true }]);
  });

  it("offers nothing and catches nothing up in a build that ships its media", async () => {
    vi.stubGlobal("__MEDIA_BUNDLED__", true);
    expect(await mediaSetupDue(store as never)).toBe(false);
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"] }));
    resetMediaSetupForTests();
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(goToScreen).not.toHaveBeenCalled();
    expect(fake.started).toHaveLength(0);
  });

  it("drops a deferred offer once the cards have come in meanwhile", async () => {
    vi.useFakeTimers();
    const r = router(SCENES.roomLobby);
    await mountMediaSetup(() => scene, r as never);
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    r.go(SCENES.title);
    await vi.advanceTimersByTimeAsync(1);
    expect(goToScreen).not.toHaveBeenCalled();
    expect(r.listeners.size).toBe(1); // only the rerun watch is left
    vi.useRealTimers();
  });

  it("fetches the new language's cards when the language changes, from any screen, and yields a running catch-up", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"] }));
    fake.installed = [
      { name: "card-art-core", sha256: "aa" },
      { name: "card-art-wave2", sha256: "aa" },
    ];
    fake.packs.push(pack("card-art-es", "assets/card-art-locales/es/bundles/cards"));
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(fake.started).toHaveLength(0);
    fake.running = true;
    artLanguage = "es";
    announceLanguageChange();
    // The Title offers nothing until the new language's downloads are under way (#1721).
    expect(fake.decided).toBe(0);
    await vi.waitFor(() => expect(fake.started).toHaveLength(1));
    await vi.waitFor(() => expect(fake.decided).toBe(2));
    expect(fake.cancelled).toBe(1);
    expect(fake.goesOn).toBe(true);
    expect(fake.waitCancelled).toBe(1);
    expect(fake.started[0]).toMatchObject({ 0: "es", 2: { wifiOnly: true } });
    fake.packs.pop();
  });

  it("keeps a finished player's catch-up after a rerun's Not now: a language change still fetches the new cards", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    fake.installed = [
      { name: "music-title", sha256: "aa" },
      { name: "card-art-core", sha256: "aa" },
      { name: "card-art-wave2", sha256: "aa" },
    ];
    fake.packs.push(pack("card-art-es", "assets/card-art-locales/es/bundles/cards"));
    restartMediaSetup();
    endMediaRestart(); // the page's Not now
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    artLanguage = "es";
    announceLanguageChange();
    await vi.waitFor(() => expect(fake.started).toHaveLength(1));
    expect(fake.started[0]).toMatchObject({ 0: "es" });
    expect(readMediaSetup().parts).toEqual(["cards", "music"]);
    fake.packs.pop();
  });

  it("downloads the language a rerun picked once Not now ends it", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    fake.installed = [
      { name: "card-art-core", sha256: "aa" },
      { name: "card-art-wave2", sha256: "aa" },
      { name: "music-title", sha256: "aa" },
    ];
    fake.packs.push(pack("card-art-es", "assets/card-art-locales/es/bundles/cards"));
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    restartMediaSetup();
    artLanguage = "es"; // the page applies the language on Next
    announceLanguageChange();
    expect(fake.started).toHaveLength(0);
    endMediaRestart(); // Not now on the parts step
    await vi.waitFor(() => expect(fake.started).toHaveLength(1));
    expect(fake.started[0]).toMatchObject({ 0: "es" });
    fake.packs.pop();
  });

  it("takes a language a finished rerun picked as the one in effect, so changing back is noticed", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"] }));
    fake.installed = [
      { name: "card-art-core", sha256: "aa" },
      { name: "card-art-wave2", sha256: "aa" },
    ];
    fake.packs.push(pack("card-art-es", "assets/card-art-locales/es/bundles/cards"));
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    restartMediaSetup();
    artLanguage = "es";
    announceLanguageChange();
    markSetupFinished(new Set(["cards"])); // the flow's own end: it downloaded the Spanish cards itself
    expect(fake.started).toHaveLength(0);
    artLanguage = "en";
    announceLanguageChange();
    await vi.waitFor(() => expect(readMediaSetup().finished).toBe(true));
    // English is installed: nothing to fetch, but the change was seen (no stale "en" that hid it).
    expect(fake.started).toHaveLength(0);
    fake.packs.pop();
  });

  it("fetches the version 2 pictures of a language a finished rerun picked, while their style is on", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "v2Art"] }));
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    for (const style of ["original", "v2"] as const) {
      fake.started.length = 0;
      cardArtStyle = style;
      restartMediaSetup();
      artLanguage = artLanguage === "en" ? "es" : "en";
      announceLanguageChange();
      markSetupFinished(new Set(["cards"]));
      expect(fake.started).toEqual(style === "v2" ? [[artLanguage, new Set(["v2Art"]), { wifiOnly: true }]] : []);
    }
    cardArtStyle = "original";
  });

  it("leaves a rerun's record alone when the cards are in but its page never opened", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    fake.installed = [
      { name: "card-art-core", sha256: "aa" },
      { name: "music-title", sha256: "aa" },
    ];
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    restartMediaSetup();
    stateTick.set(stateTick.get() + 1); // the store changes: finishWhenCardsIn checks
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(readMediaSetup()).toMatchObject({ finished: false, parts: [] });
    expect(readMediaSetup().before).toMatchObject({ finished: true, parts: ["cards", "music"] });
  });

  it("puts a finished player back when the app was closed mid-rerun", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    restartMediaSetup();
    resetMediaRestartForTests(); // the relaunch forgets the rerun was started
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(readMediaSetup()).toMatchObject({ finished: true, parts: ["cards", "music"] });
    expect(goToScreen).not.toHaveBeenCalled();
    // The music they chose and never got is fetched, not lost.
    expect(fake.started).toHaveLength(1);
  });

  it("restarts the music a cancelled run carried with that run's own mobile data choice", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    fake.installed = [
      { name: "card-art-core", sha256: "aa" },
      { name: "card-art-wave2", sha256: "aa" },
    ];
    fake.packs.push(pack("card-art-es", "assets/card-art-locales/es/bundles/cards"));
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    fake.started.length = 0;
    fake.running = true;
    fake.runParts = new Set(["music"]);
    fake.runWifiOnly = false;
    artLanguage = "es";
    fake.queueLikeReal = true;
    fake.queued = [];
    announceLanguageChange();
    await vi.waitFor(() => expect(fake.started).toHaveLength(1));
    // The new language's cards run first; the carried music waits behind them (a Cancel on it cannot drop the cards).
    const keep = new Set(["music-title"]);
    expect(fake.started[0]).toEqual(["es", new Set(["cards", "keepEnglish"]), { wifiOnly: true, keep }]);
    expect(fake.queued).toEqual([["es", new Set(["music"]), { wifiOnly: false }]]);
    fake.queueLikeReal = false;
    fake.running = false;
    fake.runParts = new Set();
    fake.runWifiOnly = true;
    fake.packs.pop();
  });

  it("starts a Spanish player's cards with the English set they keep, so the fill-in stays out", async () => {
    const [english, spanish] = [fake.packs[0]!, pack("card-art-es", "assets/card-art-locales/es/bundles/cards")];
    fake.packs.push(spanish, pack("card-art-es-fill", "assets/card-art/bundles/cards"));
    spanish.sha256 = "cc";
    english.sha256 = "dd";
    artLanguage = "es";
    markSetupFinished(new Set(["cards", "keepEnglish"]));
    const launch = async (partials: Record<string, number>) => {
      resetMediaSetupForTests();
      fake.started = [];
      fake.installed = [];
      fake.state = { installed: [], mobileData: ["cc"], partials };
      await catchUpMedia(store as never);
      return fake.started;
    };
    try {
      const parts = new Set(["cards", "keepEnglish"]);
      // Mobile data was for the Spanish cards only: with the English set in already, none of it is spent on that.
      expect(await launch({ dd: 10 })).toEqual([["es", parts, { wifiOnly: false }]]);
      expect(await launch({ dd: 9 })).toEqual([["es", parts, { wifiOnly: true }]]);
    } finally {
      fake.packs.splice(2);
      english.sha256 = "aa";
    }
  });

  it("keeps mobile data for a part iOS was still transferring on it when it ended the game, and only for that", async () => {
    markSetupFinished(new Set(["cards", "music"]));
    const [cards, music] = fake.packs;
    const launch = async (mobile: string[], installed: string[]) => {
      resetMediaSetupForTests();
      music!.sha256 = "bb";
      fake.started = [];
      fake.installed = installed.map((name) => ({ name, sha256: "aa" }));
      fake.state = { installed: [], mobileData: mobile };
      await mountMediaSetup(() => scene, router("title") as never);
      return fake.started;
    };
    try {
      expect(await launch(["bb"], [cards!.name])).toEqual([["en", new Set(["cards", "music"]), { wifiOnly: false }]]);
      const split = [
        ["en", new Set(["cards"]), { wifiOnly: true, keep: new Set([music!.name]) }],
        ["en", new Set(["music"]), { wifiOnly: false }],
      ];
      expect(await launch(["bb"], [])).toEqual(split);
      // Also while a Play now that waits for Wi-Fi is still resuming.
      localStorage.clear();
      markPlayNow(new Set(["cards", "music"]), true);
      expect(await launch(["bb"], [])).toEqual(split);
      expect(await launch(["aa"], [])).toEqual([
        ["en", new Set(["cards"]), { wifiOnly: false, keep: new Set([music!.name]) }],
        ["en", new Set(["music"]), { wifiOnly: true }],
      ]);
    } finally {
      music!.sha256 = "aa";
    }
  });

  it("waits for a cancelled run to finish, however long, before the new language's cards start", async () => {
    vi.useFakeTimers();
    try {
      localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards"] }));
      fake.installed = [
        { name: "card-art-core", sha256: "aa" },
        { name: "card-art-wave2", sha256: "aa" },
      ];
      fake.packs.push(pack("card-art-es", "assets/card-art-locales/es/bundles/cards"));
      await mountMediaSetup(() => scene, router(SCENES.title) as never);
      fake.running = true;
      fake.slowCancel = true;
      artLanguage = "es";
      announceLanguageChange();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(fake.cancelled).toBe(1);
      expect(fake.started).toHaveLength(0);
      fake.running = false;
      await vi.advanceTimersByTimeAsync(10);
      expect(fake.started).toHaveLength(1);
      expect(fake.started[0]).toMatchObject({ 0: "es" });
      fake.packs.pop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("resumes a Play now with the player's own Wi-Fi choice, and marks it finished once the cards are in", async () => {
    localStorage.setItem(
      MEDIA_SETUP_KEY,
      JSON.stringify({ finished: false, playNow: true, wifiOnly: false, parts: ["cards", "music"] }),
    );
    expect(await mountMediaSetup(() => scene, router(SCENES.title) as never)).toBe(false);
    expect(goToScreen).not.toHaveBeenCalled();
    expect(fake.started[0]).toEqual(["en", new Set(["cards", "music"]), { wifiOnly: false }]);
    fake.installed = [
      { name: "card-art-core", sha256: "aa" },
      { name: "card-art-wave2", sha256: "aa" },
    ];
    fake.started = [];
    resetMediaSetupForTests();
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(JSON.parse(localStorage.getItem(MEDIA_SETUP_KEY)!)).toMatchObject({ finished: true, playNow: false });
    // Finished now: the music left over is a quiet catch-up, Wi-Fi only, whatever Play now chose.
    expect((fake.started.at(-1) as unknown[] | undefined)?.[2]).toEqual({ wifiOnly: true });
  });

  it("keeps the music a finished player chose in the flow, but not what they removed in Settings", async () => {
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: true, parts: ["cards", "music"] }));
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(fake.started[0]).toEqual(["en", new Set(["cards", "music"]), { wifiOnly: true }]);
    fake.started = [];
    resetMediaSetupForTests();
    localStorage.setItem(
      MEDIA_SETUP_KEY,
      JSON.stringify({ finished: true, parts: ["cards", "music"], removed: ["music"] }),
    );
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(fake.started).toHaveLength(0);
  });

  it("marks a Not now player finished, with their parts, once Settings brought their cards in", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: false, parts: ["music"] }));
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    await mountMediaSetup(() => scene, router(SCENES.title) as never);
    expect(JSON.parse(localStorage.getItem(MEDIA_SETUP_KEY)!)).toMatchObject({ finished: true, parts: ["music"] });
    expect(goToScreen).not.toHaveBeenCalled();
  });

  it("leaves the record alone while Remove all is deleting the cards", async () => {
    localStorage.setItem(MEDIA_SETUP_KEY, JSON.stringify({ finished: false, parts: [] }));
    fake.installed = [{ name: "card-art-core", sha256: "aa" }];
    fake.removing = true;
    try {
      await mountMediaSetup(() => scene, router(SCENES.title) as never);
      expect(readMediaSetup().finished).toBe(false);
    } finally {
      fake.removing = false;
    }
  });
});
