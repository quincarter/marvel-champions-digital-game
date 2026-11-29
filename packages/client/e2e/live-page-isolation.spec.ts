import type { Page } from "@playwright/test";
import { activeScenes, findText } from "./helpers.js";
import { expect, liveContextConfig, openLive, projectStorage, test, traceAction } from "./live-page.js";

/**
 * The live page (`live-page.ts`) is only worth its speed if a test on it starts as a test on a fresh page would. These
 * tests run in order on one worker: the first leaves every kind of state behind, including writes an old screen makes
 * as it shuts down, and the second checks none of it reached it; then a failed test, a crashed page and a closed page
 * each give the next test a fresh context.
 */

test.describe.configure({ mode: "serial" });

type Window_ = {
  __mcLiveMark?: string;
  __mcGame: { scene: { getScene(key: string): { events: { once(e: string, f: () => void): void } } } };
};

/** What a fresh page starts with, read inside the page through the app's own modules. */
async function pageState(page: Page) {
  return page.evaluate(async () => {
    const { appSession, campaignService } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { settings: { darkMode: boolean; cardLanguage: string } };
      campaignService: () => unknown;
    };
    const { colorScheme } = (await import("/src/view/color-scheme.ts")) as unknown as { colorScheme: () => string };
    const { artLanguageNow } = (await import("/src/art/art-source.ts")) as unknown as { artLanguageNow: () => string };
    const rows = await new Promise<number>((resolve) => {
      const open = indexedDB.open("mc-live-isolation");
      open.onupgradeneeded = () => open.result.createObjectStore("rows");
      open.onsuccess = () => {
        const count = open.result.transaction("rows").objectStore("rows").count();
        count.onsuccess = () => {
          open.result.close();
          resolve(count.result);
        };
      };
    });
    return {
      mark: (window as unknown as Window_).__mcLiveMark ?? null,
      keys: Object.keys(localStorage).sort(),
      session: Object.keys(sessionStorage),
      rows,
      darkMode: appSession().settings.darkMode,
      cardLanguage: appSession().settings.cardLanguage,
      scheme: colorScheme(),
      language: artLanguageNow(),
      // The module a spec imports is the one the game runs on: one session, not a copy.
      oneSession:
        campaignService() === (window as unknown as { __mcCampaign?: { service: unknown } }).__mcCampaign?.service,
    };
  });
}

/**
 * The local storage keys once Title has written its own (it notes what it has shown a moment after it opens, as on any
 * fresh page): the keys stop changing for a second.
 */
async function settledKeys(page: Page): Promise<string[]> {
  let last = "";
  let still = 0;
  for (let i = 0; i < 80 && still < 4; i++) {
    const now = JSON.stringify(await page.evaluate(() => Object.keys(localStorage).sort()));
    still = now === last ? still + 1 : 0;
    last = now;
    await page.waitForTimeout(250);
  }
  return JSON.parse(last) as string[];
}

let cleanKeys: string[] = [];
let listenersAtStart = 0;
let consoleSeen = 0;

test("a test leaves storage, IndexedDB, settings, language, theme, listeners and late writes behind", async ({
  livePage: page,
}) => {
  await openLive(page);
  cleanKeys = await settledKeys(page);
  const clean = await pageState(page);
  expect(clean).toMatchObject({ rows: 0, darkMode: false, cardLanguage: "en", scheme: "light", language: "en" });
  expect(clean.oneSession).toBe(true);
  listenersAtStart = (page as unknown as { listenerCount(e: string): number }).listenerCount("console");

  page.on("console", () => consoleSeen++);
  await page.route("**/live-isolation-probe", (route) => route.fulfill({ body: "routed" }));
  await page.evaluate(async () => {
    const w = window as unknown as Window_;
    w.__mcLiveMark = "the live page";
    localStorage.setItem("mc-left-behind", "1");
    sessionStorage.setItem("mc-left-behind", "1");
    await new Promise<void>((resolve) => {
      const open = indexedDB.open("mc-live-isolation");
      open.onupgradeneeded = () => open.result.createObjectStore("rows");
      open.onsuccess = () => {
        const tx = open.result.transaction("rows", "readwrite");
        tx.objectStore("rows").put({ left: true }, "behind");
        tx.oncomplete = () => {
          open.result.close();
          resolve();
        };
      };
    });
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { settings: Record<string, unknown> };
    };
    appSession().settings = { ...appSession().settings, darkMode: true, cardLanguage: "es" };
    // Title writes as it shuts down, in a microtask, a timeout and a frame: the reset's stop must outwait all three.
    w.__mcGame.scene.getScene("Title").events.once("shutdown", () => {
      queueMicrotask(() => localStorage.setItem("mc-late-microtask", "1"));
      setTimeout(() => localStorage.setItem("mc-late-timeout", "1"), 0);
      requestAnimationFrame(() => localStorage.setItem("mc-late-frame", "1"));
      // Later work: a write a second on, a fetch that writes when it answers, an IndexedDB write, and a screen that
      // opens from a timer after the reset has stopped everything.
      setTimeout(() => localStorage.setItem("mc-late-second", "1"), 1000);
      // A timer that arms another, which writes: no screen opens, the reset must still wait for the second one.
      setTimeout(() => setTimeout(() => localStorage.setItem("mc-late-chained", "1"), 800), 300);
      // A fetch whose body is read, then written from.
      void fetch("/")
        .then((response) => response.text())
        .then(() => setTimeout(() => localStorage.setItem("mc-late-fetch", "1"), 200));
      const open = indexedDB.open("mc-live-isolation");
      open.onsuccess = () => {
        const tx = open.result.transaction("rows", "readwrite");
        tx.objectStore("rows").put({ late: true }, "late");
        tx.oncomplete = () => open.result.close();
      };
      setTimeout(() => {
        (w.__mcGame.scene.getScene("MusicScene") as unknown as { scene: { launch(k: string): void } }).scene.launch(
          "Credits",
        );
        setTimeout(() => localStorage.setItem("mc-late-from-late-screen", "1"), 300);
      }, 400);
    });
  });
  const dirty = await pageState(page);
  expect(dirty).toMatchObject({ rows: 1, darkMode: true, cardLanguage: "es", scheme: "dark", language: "es" });
  expect(await page.evaluate(() => fetch("/live-isolation-probe").then((r) => r.text()))).toBe("routed");
});

test("the next test on the same page starts as a fresh page does", async ({ livePage: page }) => {
  await openLive(page);
  const state = await pageState(page);
  expect(state.mark, "the same page: the game was not booted again").toBe("the live page");
  expect(await settledKeys(page)).toEqual(cleanKeys);
  expect(state).toMatchObject({
    session: [],
    rows: 0,
    darkMode: false,
    cardLanguage: "en",
    scheme: "light",
    language: "en",
    oneSession: true,
  });
  expect(await findText(page, "NEW GAME", "Title")).not.toHaveLength(0);
  // The screen the old one opened late was stopped too, and nothing of the late work landed.
  expect(await activeScenes(page)).not.toContain("Credits");
  // The last test's listener and route are gone; the fixture's own are not.
  expect((page as unknown as { listenerCount(e: string): number }).listenerCount("console")).toBe(listenersAtStart);
  const seen = consoleSeen;
  await page.evaluate(() => console.log("after the reset"));
  expect(consoleSeen).toBe(seen);
  expect(await page.evaluate(() => fetch("/live-isolation-probe").then((r) => r.text()))).not.toBe("routed");
});

test("a test that fails leaves its page behind", async ({ livePage: page }) => {
  test.fail();
  await openLive(page);
  await page.evaluate(() => localStorage.setItem("mc-left-by-a-failure", "1"));
  expect("this test", "fails on purpose").toBe("a pass");
});

test("after a failed test the next one gets a fresh context, booted again", async ({ livePage: page }) => {
  await openLive(page);
  const state = await pageState(page);
  expect(state.mark, "a new page, not the one the failed test had").toBeNull();
  expect(await settledKeys(page)).toEqual(cleanKeys);
  await page.evaluate(() => ((window as unknown as Window_).__mcLiveMark = "before the crash"));
  // The renderer dies, as a page can mid-test.
  const cdp = await page.context().newCDPSession(page);
  const crashed = page.waitForEvent("crash");
  void cdp.send("Page.crash").catch(() => undefined);
  await crashed;
});

test("after a crash the next one gets a fresh context", async ({ livePage: page }) => {
  await openLive(page);
  expect((await pageState(page)).mark).toBeNull();
  await page.evaluate(() => ((window as unknown as Window_).__mcLiveMark = "before the close"));
  await page.close();
});

test("after a closed page the next one gets a fresh context", async ({ livePage: page }) => {
  await openLive(page);
  const state = await pageState(page);
  expect(state.mark).toBeNull();
  expect(await settledKeys(page)).toEqual(cleanKeys);
});

test.describe("with another locale", () => {
  test.use({ locale: "es-ES" });

  // Expected to fail: the fixture refuses the locale before the body runs ("this test changes locale").
  test.fail(
    "a test that changes a context option fails in the fixture, not on the live page's options",
    async ({ livePage }) => {
      expect(livePage, "never reached").toBeNull();
    },
  );
});

test.describe("what the live page refuses and keeps", () => {
  const BASE = "http://localhost:5193";
  const origin = (extra: object = {}) => ({
    origin: BASE,
    localStorage: [{ name: "mc-settings", value: "{}" }],
    ...extra,
  });

  test("a storage state it cannot reproduce is refused, by the option or nested in contextOptions", () => {
    expect(projectStorage({ cookies: [], origins: [origin()] }, BASE)).toEqual({ "mc-settings": "{}" });
    expect(() => projectStorage("state.json", BASE)).toThrow(/file/);
    expect(() =>
      projectStorage(
        {
          cookies: [
            {
              name: "a",
              value: "b",
              domain: "localhost",
              path: "/",
              expires: -1,
              httpOnly: false,
              secure: false,
              sameSite: "Lax",
            },
          ],
          origins: [],
        },
        BASE,
      ),
    ).toThrow(/cookies/);
    expect(() => projectStorage({ cookies: [], origins: [{ ...origin(), origin: "http://elsewhere" }] }, BASE)).toThrow(
      /origin/,
    );
    expect(() =>
      projectStorage(
        { cookies: [], origins: [origin({ indexedDB: [{ name: "mc-decks", version: 1, stores: [] }] })] },
        BASE,
      ),
    ).toThrow(/IndexedDB/);
    // contextOptions could carry a storage state (or anything) past those checks: it is refused whatever it holds.
    expect(() => liveContextConfig({ baseURL: BASE, contextOptions: { storageState: "state.json" } })).toThrow(
      /contextOptions/,
    );
    expect(liveContextConfig({ baseURL: BASE, locale: "en-US", contextOptions: {} }).options).toEqual({
      baseURL: BASE,
      locale: "en-US",
    });
  });

  test("each trace mode records and keeps what Playwright's own fixture would", () => {
    const passed = ["passed", "passed"] as const;
    const failed = ["failed", "passed"] as const;
    const run = (mode: string, retry: number) => {
      const action = traceAction(mode, retry);
      return { record: action.record, passed: action.keep(...passed), failed: action.keep(...failed) };
    };
    expect(run("off", 0)).toEqual({ record: false, passed: false, failed: false });
    expect(run("on", 0)).toEqual({ record: true, passed: true, failed: true });
    expect(run("retain-on-failure", 0)).toEqual({ record: true, passed: false, failed: true });
    expect(run("retain-on-failure", 1)).toEqual({ record: true, passed: false, failed: true });
    expect(run("on-first-retry", 0).record).toBe(false);
    expect(run("on-first-retry", 1)).toEqual({ record: true, passed: true, failed: true });
    expect(run("on-first-retry", 2).record).toBe(false);
    expect(run("on-all-retries", 0).record).toBe(false);
    expect(run("on-all-retries", 2)).toEqual({ record: true, passed: true, failed: true });
    expect(run("retain-on-first-failure", 0)).toEqual({ record: true, passed: false, failed: true });
    expect(run("retain-on-first-failure", 1).record).toBe(false);
    expect(() => traceAction("sometimes", 0)).toThrow(/not supported/);
  });
});

test("the e2e build is a production build with only the test hooks on", async ({ livePage: page }) => {
  test.skip(!!process.env.E2E_DEV_SERVER, "the dev server is a development build");
  await openLive(page);
  const flags = await page.evaluate(() => (window as unknown as { __mcBuildFlags: unknown }).__mcBuildFlags);
  expect(flags).toEqual({ dev: false, prod: true, testHooks: true });
});

/** What a page's timers do, in the page: run on a live page (tracked) and on a fresh page (native), they must agree. */
async function timerBehaviour(page: Page) {
  return page.evaluate(async () => {
    const seen: unknown[] = [];
    const first = setTimeout(
      function (this: unknown, a: unknown, b: unknown) {
        seen.push(this === window, a, b);
      },
      5,
      "a",
      2,
    );
    const second = setTimeout(() => seen.push("cancelled by clearTimeout"), 5);
    const third = setTimeout(() => seen.push("cancelled by clearInterval"), 5);
    clearTimeout(second);
    clearInterval(third);
    const interval = setInterval(() => seen.push("interval"), 5);
    (window as unknown as { __mcStringTimer?: number }).__mcStringTimer = 0;
    setTimeout("window.__mcStringTimer = 1", 5);
    await new Promise((resolve) => setTimeout(resolve, 40));
    clearInterval(interval);
    return {
      firstIsNumber: typeof first === "number",
      idsIncrease: second > first && third > second,
      seen: seen.filter((x) => x !== "interval"),
      intervalRan: seen.includes("interval"),
      stringRan: (window as unknown as { __mcStringTimer?: number }).__mcStringTimer,
      fetchIsNative: typeof fetch === "function" && (await fetch("/")).ok,
    };
  });
}

test("a live page's timers behave as a fresh page's: receiver, arguments, ids, cancelling, intervals", async ({
  livePage: page,
}, testInfo) => {
  await openLive(page);
  const live = await timerBehaviour(page);
  expect(live).toMatchObject({ seen: [true, "a", 2], intervalRan: true, stringRan: 1, fetchIsNative: true });
  // A fresh context of the same browser: no live mark, so the app installs no tracking and its timers are native.
  const fresh = await page.context().browser()!.newContext({ baseURL: testInfo.project.use.baseURL });
  try {
    const other = await fresh.newPage();
    await other.goto("/?unlock=all");
    expect(await other.evaluate(() => "__mcResetForTest" in window)).toBe(false);
    expect(await timerBehaviour(other)).toEqual(live);
  } finally {
    await fresh.close();
  }
});
