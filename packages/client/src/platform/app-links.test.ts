import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  appCodeLinkOf,
  appReplayLinkOf,
  appJoinLinkOf,
  appWatchLinkOf,
  gameFragmentOf,
  hasAppPlugin,
  noteAppCodeTaken,
  offersDesktopApp,
  reloadCheck,
  reloadIsSafe,
  returnToApp,
  startAppLinks,
  type AppLinkSource,
  type LaunchLinkMemory,
} from "./app-links.js";

describe("returning to the app after signing in on the website (#1482)", () => {
  it("carries the code in a link the app reads", () => {
    expect(appCodeLinkOf("ABCD2345")).toBe("marvelchampions://account/ABCD2345");
    expect(gameFragmentOf(appCodeLinkOf("ABCD2345"))).toBe("#account=ABCD2345");
  });

  it.each([
    ["Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140 Mobile Safari/537.36", 5, "go"],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Safari/604.1", 5, "go"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 5, "go"],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 0, "launch"],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Firefox/140.0", 10, "launch"],
    ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36", 10, "go"],
    ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36", 0, "launch"],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0", 10, "launch"],
  ])("opens it the way %s can", (userAgent, touchPoints, how) => {
    const go = vi.fn();
    const launch = vi.fn();
    returnToApp("marvelchampions://account/ABCD2345", userAgent, touchPoints, go, launch);
    expect(go).toHaveBeenCalledTimes(how === "go" ? 1 : 0);
    expect(launch).toHaveBeenCalledTimes(how === "launch" ? 1 : 0);
  });
});

describe("the shells take the links (#1482)", () => {
  const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

  it("registers the scheme on Android, iOS and desktop", () => {
    expect(read("android/app/src/main/AndroidManifest.xml")).toContain('<data android:scheme="marvelchampions" />');
    expect(read("ios/App/App/Info.plist")).toContain("<string>marvelchampions</string>");
    expect(read("src-tauri/tauri.conf.json")).toContain('"schemes": ["marvelchampions"]');
  });

  it("leaves the website's Account page to the browser on Android: only the front page is the app's", () => {
    const claims = read("android/app/src/main/AndroidManifest.xml").match(
      /<data [^>]*"https"[^>]*android:host=[^>]*>/g,
    );
    expect(claims).toEqual([
      '<data android:scheme="https" android:host="marvel.champions-digital-game.com" android:path="/" />',
    ]);
  });
});

describe("gameFragmentOf (#862)", () => {
  it("reads the desktop app's links", () => {
    expect(gameFragmentOf("marvelchampions://replay/xqfaQSjheyfI")).toBe("#replay=xqfaQSjheyfI");
    expect(gameFragmentOf("marvelchampions://replay/xqfaQSjheyfI/")).toBe("#replay=xqfaQSjheyfI");
    expect(gameFragmentOf("marvelchampions://receive/ABCD1234")).toBe("#receive=ABCD1234");
    expect(gameFragmentOf("marvelchampions://open#replay=xqfaQSjheyfI")).toBe("#replay=xqfaQSjheyfI");
  });

  it("reads the game's own address, as Android's App Links hand it over", () => {
    expect(gameFragmentOf("https://marvel.champions-digital-game.com/#replay=xqfaQSjheyfI")).toBe(
      "#replay=xqfaQSjheyfI",
    );
    expect(gameFragmentOf("https://marvel.champions-digital-game.com/?lang=es#link=abc")).toBe("#link=abc");
  });

  it("ignores links that open nothing in the game", () => {
    expect(gameFragmentOf("marvelchampions://replay/")).toBeNull();
    expect(gameFragmentOf("marvelchampions://settings/x")).toBeNull();
    expect(gameFragmentOf("https://marvel.champions-digital-game.com/")).toBeNull();
    expect(gameFragmentOf("https://example.com/#replay=xqfaQSjheyfI")).toBeNull();
    expect(gameFragmentOf("not a link")).toBeNull();
  });

  it("makes the desktop app's replay link", () => {
    expect(appReplayLinkOf("xqfaQSjheyfI")).toBe("marvelchampions://replay/xqfaQSjheyfI");
    expect(gameFragmentOf(appReplayLinkOf("xqfaQSjheyfI"))).toBe("#replay=xqfaQSjheyfI");
  });
});

describe("watch links (#876)", () => {
  it("reads a live game's links as the #watch fragment", () => {
    expect(gameFragmentOf("marvelchampions://watch/xqfaQSjheyfI")).toBe("#watch=xqfaQSjheyfI");
    expect(gameFragmentOf("https://marvel.champions-digital-game.com/#watch=xqfaQSjheyfI")).toBe("#watch=xqfaQSjheyfI");
    expect(gameFragmentOf(appWatchLinkOf("xqfaQSjheyfI"))).toBe("#watch=xqfaQSjheyfI");
    expect(gameFragmentOf("marvelchampions://watch/")).toBeNull();
  });
});

describe("join links (#880)", () => {
  it("reads a room's links as the #join fragment", () => {
    expect(gameFragmentOf("marvelchampions://join/ABC234")).toBe("#join=ABC234");
    expect(gameFragmentOf("https://marvel.champions-digital-game.com/#join=ABC234")).toBe("#join=ABC234");
    expect(gameFragmentOf(appJoinLinkOf("ABC234"))).toBe("#join=ABC234");
    expect(gameFragmentOf("marvelchampions://join/")).toBeNull();
  });
});

describe("offersDesktopApp (#862)", () => {
  it("offers it on the web version on a desktop browser only", () => {
    const desktop = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0";
    expect(offersDesktopApp("web", desktop)).toBe(true);
    expect(offersDesktopApp("tauri", desktop)).toBe(false);
    expect(offersDesktopApp("capacitor", desktop)).toBe(false);
    expect(offersDesktopApp("web", "Mozilla/5.0 (Linux; Android 15; Pixel 10) Mobile Safari")).toBe(false);
    expect(offersDesktopApp("web", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)")).toBe(false);
    // iPadOS Safari's default desktop-style agent: a Mac with a touch screen.
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15";
    expect(offersDesktopApp("web", mac, 5)).toBe(false);
    expect(offersDesktopApp("web", mac, 0)).toBe(true);
  });

  it("is off on the beta site, whose rooms, games and replays a release app can't open, and on for the live site", () => {
    const desktop = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130";
    expect(offersDesktopApp("web", desktop, 0, "beta")).toBe(false);
    expect(offersDesktopApp("web", desktop, 0, "release")).toBe(true);
    expect(offersDesktopApp("web", desktop, 0, "")).toBe(true);
  });
});

function fakes(launch: string[]) {
  let onLink: (link: string) => void = () => undefined;
  const source: AppLinkSource = {
    launchLinks: async () => launch,
    listen: (listener) => (onLink = listener),
  };
  const location = { hash: "", pathname: "/", search: "", reload: vi.fn() };
  const history = {
    state: null,
    replaceState: vi.fn((_state: unknown, _unused: string, url: string) => {
      location.hash = url.slice(url.indexOf("#"));
    }),
  };
  const opened = new Set<string>();
  const memory: LaunchLinkMemory = {
    has: (link) => opened.has(link),
    add: (links) => links.forEach((link) => opened.add(link)),
  };
  return { source, location, history, memory, send: (link: string) => onLink(link) };
}

describe("startAppLinks (#862)", () => {
  it("puts the launch link on the address before the game starts, once per run", async () => {
    const f = fakes(["marvelchampions://replay/xqfaQSjheyfI"]);
    await startAppLinks(Promise.resolve(f.source), f.location, f.history, 600, f.memory);
    expect(f.history.replaceState).toHaveBeenCalledWith(null, "", "/#replay=xqfaQSjheyfI");
    expect(f.location.reload).not.toHaveBeenCalled();

    // The shell still answers the same launch link after a reload: it is not opened again.
    const again = fakes(["marvelchampions://replay/xqfaQSjheyfI"]);
    await startAppLinks(Promise.resolve(again.source), again.location, again.history, 600, f.memory);
    expect(again.history.replaceState).not.toHaveBeenCalled();
  });

  it("reloads with a link that arrives while the game runs", async () => {
    const f = fakes([]);
    await startAppLinks(Promise.resolve(f.source), f.location, f.history, 600, f.memory);
    f.send("https://marvel.champions-digital-game.com/#replay=abcdefghijkl");
    expect(f.location.hash).toBe("#replay=abcdefghijkl");
    expect(f.location.reload).toHaveBeenCalledTimes(1);
    f.send("https://example.com/");
    expect(f.location.reload).toHaveBeenCalledTimes(1);
  });

  it("doesn't start the page again for a sign-in code it already took (#1482)", async () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => void kept.set(key, value),
    });
    vi.useFakeTimers();
    try {
      const f = fakes([]);
      let safe = false;
      await Promise.all([
        startAppLinks(Promise.resolve(f.source), f.location, f.history, 10, f.memory, () => safe),
        vi.advanceTimersByTimeAsync(20),
      ]);
      // It arrives on a screen that can't be left yet; the player opens Account, which takes the code itself.
      f.send("marvelchampions://account/ABCD2345");
      expect(f.location.hash).toBe("#account=ABCD2345");
      noteAppCodeTaken("ABCD2345");
      f.location.hash = "";
      safe = true;
      await vi.advanceTimersByTimeAsync(3000);
      expect(f.location.reload).not.toHaveBeenCalled();
      // The same link again (a second press on the website) is passed over; a new sign-in's is not.
      f.send("marvelchampions://account/ABCD2345");
      expect(f.location.hash).toBe("");
      expect(f.location.reload).not.toHaveBeenCalled();
      f.send("marvelchampions://account/WXYZ6789");
      expect(f.location.hash).toBe("#account=WXYZ6789");
      expect(f.location.reload).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("does nothing on the web, and never holds the game back for a slow shell", async () => {
    await expect(startAppLinks(null)).resolves.toBeUndefined();
    const f = fakes([]);
    const slow: AppLinkSource = { ...f.source, launchLinks: () => new Promise(() => undefined) };
    const started = Date.now();
    await startAppLinks(Promise.resolve(slow), f.location, f.history, 20, f.memory);
    expect(Date.now() - started).toBeLessThan(500);
  });

  it("still opens a launch link the shell answers after the game started", async () => {
    const f = fakes([]);
    let answer: (links: string[]) => void = () => undefined;
    const late: AppLinkSource = { ...f.source, launchLinks: () => new Promise((resolve) => (answer = resolve)) };
    await startAppLinks(Promise.resolve(late), f.location, f.history, 10, f.memory);
    answer(["marvelchampions://replay/xqfaQSjheyfI"]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(f.location.hash).toBe("#replay=xqfaQSjheyfI");
    expect(f.location.reload).toHaveBeenCalledTimes(1);
  });

  it("doesn't bring back a launch link a newer link replaced, after the reload", async () => {
    const f = fakes([]);
    let answer: (links: string[]) => void = () => undefined;
    const source: AppLinkSource = { ...f.source, launchLinks: () => new Promise((resolve) => (answer = resolve)) };
    const starting = startAppLinks(Promise.resolve(source), f.location, f.history, 50, f.memory);
    await new Promise((resolve) => setTimeout(resolve, 0));
    f.send("marvelchampions://replay/newernewerXX");
    answer(["marvelchampions://replay/xqfaQSjheyfI"]);
    await starting;
    // The reload: the shell answers the same launch link again.
    const after = fakes(["marvelchampions://replay/xqfaQSjheyfI"]);
    after.location.hash = "#replay=newernewerXX";
    await startAppLinks(Promise.resolve(after.source), after.location, after.history, 50, f.memory);
    expect(after.history.replaceState).not.toHaveBeenCalled();
    expect(after.location.hash).toBe("#replay=newernewerXX");
  });

  it("doesn't bring back the launch link once a replay file opened after it has been read", async () => {
    const link = "marvelchampions://replay/xqfaQSjheyfI";
    const file = "mc-opened-file:17";
    const { memory } = fakes([]);
    const start = async (links: string[]) => {
      const run = fakes(links);
      await startAppLinks(Promise.resolve(run.source), run.location, run.history, 50, memory);
      return run.location.hash;
    };
    expect(await start([link])).toBe("#replay=xqfaQSjheyfI");
    expect(await start([file, link])).toBe("#openfile=17");
    expect(await start([link])).toBe("");
  });

  it("passes over the launch link for good when a replay file came before it", async () => {
    const link = "marvelchampions://replay/xqfaQSjheyfI";
    const f = fakes(["mc-opened-file:17", link]);
    await startAppLinks(Promise.resolve(f.source), f.location, f.history, 50, f.memory);
    expect(f.location.hash).toBe("#openfile=17");
    const after = fakes([link]);
    await startAppLinks(Promise.resolve(after.source), after.location, after.history, 50, f.memory);
    expect(after.location.hash).toBe("");
  });

  it("keeps a link that replaced a waiting replay file, after the reload", async () => {
    const f = fakes([]);
    await startAppLinks(Promise.resolve(f.source), f.location, f.history, 50, f.memory, () => false);
    f.send("mc-opened-file:17");
    f.send("marvelchampions://account/ABCD2345");
    // The reload: the shell still holds the file, and answers it first.
    const after = fakes(["mc-opened-file:17", "marvelchampions://account/ABCD2345"]);
    after.location.hash = f.location.hash;
    await startAppLinks(Promise.resolve(after.source), after.location, after.history, 50, f.memory);
    expect(after.location.hash).toBe("#account=ABCD2345");
    // And the file it replaced doesn't open later.
    after.location.hash = "";
    await startAppLinks(Promise.resolve(after.source), after.location, after.history, 50, f.memory);
    expect(after.location.hash).toBe("");
  });

  it("opens the file or link that came while the page was starting again for an earlier one", async () => {
    for (const [newer, hash] of [
      ["mc-opened-file:18", "#openfile=18"],
      ["marvelchampions://replay/newernewerXX", "#replay=newernewerXX"],
    ] as const) {
      const f = fakes([]);
      await startAppLinks(Promise.resolve(f.source), f.location, f.history, 50, f.memory);
      f.send("mc-opened-file:17");
      const after = fakes([newer]);
      after.location.hash = f.location.hash;
      await startAppLinks(Promise.resolve(after.source), after.location, after.history, 50, f.memory);
      expect(after.location.hash).toBe(hash);
      expect(after.location.reload).not.toHaveBeenCalled();
    }
  });

  it("doesn't start over for the file being read when the shell answers after the game started", async () => {
    const f = fakes([]);
    await startAppLinks(Promise.resolve(f.source), f.location, f.history, 50, f.memory);
    f.send("mc-opened-file:17");
    let answer: (links: string[]) => void = () => undefined;
    const slow = fakes([]);
    const source: AppLinkSource = { ...slow.source, launchLinks: () => new Promise((resolve) => (answer = resolve)) };
    slow.location.hash = f.location.hash;
    await startAppLinks(Promise.resolve(source), slow.location, slow.history, 10, f.memory);
    // Boot has read the file's token off the address by now.
    slow.location.hash = "";
    answer(["mc-opened-file:17"]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(slow.location.hash).toBe("");
    expect(slow.location.reload).not.toHaveBeenCalled();
  });

  it("keeps a newer link over the launch link", async () => {
    const f = fakes([]);
    let answer: (links: string[]) => void = () => undefined;
    const source: AppLinkSource = { ...f.source, launchLinks: () => new Promise((resolve) => (answer = resolve)) };
    const starting = startAppLinks(Promise.resolve(source), f.location, f.history, 50, f.memory);
    await new Promise((resolve) => setTimeout(resolve, 0));
    f.send("marvelchampions://replay/newernewerXX");
    answer(["marvelchampions://replay/xqfaQSjheyfI"]);
    await starting;
    expect(f.location.hash).toBe("#replay=newernewerXX");
  });

  it("waits to reload until the screen loses nothing by it", async () => {
    vi.useFakeTimers();
    try {
      const f = fakes([]);
      let safe = false;
      const starting = startAppLinks(Promise.resolve(f.source), f.location, f.history, 10, f.memory, () => safe);
      await vi.advanceTimersByTimeAsync(20);
      await starting;
      f.send("marvelchampions://replay/xqfaQSjheyfI");
      expect(f.location.reload).not.toHaveBeenCalled();
      safe = true;
      await vi.advanceTimersByTimeAsync(1000);
      expect(f.location.reload).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("reloadIsSafe (#862)", () => {
  it("holds a link back on screens with unsaved work", () => {
    expect(reloadIsSafe(["Title", "MusicButton"])).toBe(true);
    expect(reloadIsSafe(["Board", "ReplayTransportOverlay"])).toBe(true);
    expect(reloadIsSafe(["DeckBuilder"])).toBe(false);
    // Opened from the deck builder or Take your seats, Deck check is the only screen up, holding their work.
    expect(reloadIsSafe(["DeckCheck", "MusicButton"])).toBe(false);
    expect(reloadIsSafe(["Title", "SettingsOverlay", "SaveDataOverlay"])).toBe(false);
  });

  it("keeps an opened file waiting until the player leaves the online room they are in", () => {
    const place = { inRoom: false, hadRoom: false, ownGame: false };
    const file = "#openfile=17";
    // A game on this device alone is saved as it goes.
    expect(reloadCheck(file, ["Board"], place)).toBe(true);
    const inRoom = { ...place, inRoom: true, hadRoom: true };
    expect(reloadCheck(file, ["Board"], inRoom)).toBe(false);
    expect(reloadCheck("#replay=xqfaQSjheyfI", ["Board"], inRoom)).toBe(true);
    // The room closed under the game, which is still up.
    const closed = { ...place, hadRoom: true };
    expect(reloadCheck(file, ["Board"], closed)).toBe(false);
    expect(reloadCheck(file, ["ScenarioIntro"], closed)).toBe(false);
    expect(reloadCheck(file, ["Online"], closed)).toBe(false);
    expect(reloadCheck(file, ["Title"], closed)).toBe(true);
    // Later on the same page: a replay, or a game of one's own.
    expect(reloadCheck(file, ["Board", "ReplayTransportOverlay"], closed)).toBe(true);
    expect(reloadCheck(file, ["Board"], { ...closed, ownGame: true })).toBe(true);
    expect(reloadCheck(file, ["DeckBuilder"], place)).toBe(false);
  });
});

describe("hasAppPlugin (#862)", () => {
  it("reads the App plugin from the native bridge's list, and is false for a build without it", () => {
    expect(hasAppPlugin({ Capacitor: { PluginHeaders: [{ name: "App" }, { name: "ExternalBrowser" }] } })).toBe(true);
    expect(hasAppPlugin({ Capacitor: { PluginHeaders: [{ name: "ExternalBrowser" }] } })).toBe(false);
    expect(hasAppPlugin({})).toBe(false);
  });
});
