import {
  test as base,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { activeScenes, installPageHelpers, waitFor } from "./helpers.js";

/**
 * The live page: one game per Playwright worker, booted once and put back to a fresh start before each test by the
 * `__mcResetForTest` dev hook (`src/dev/reset-for-test.ts`), instead of a new context and page that boot the whole game
 * again for every test.
 *
 * A spec opts in by importing `test` (and `expect`) from here, asking for the `livePage` fixture, and opening its
 * screen with `openLive` instead of `openApp` / `page.goto`. `live-page-isolation.spec.ts` proves the reset.
 *
 * What it guarantees, and what it refuses:
 * - Before each test: Title (or the `?screen=` jump `openLive` names) with local and session storage, IndexedDB,
 *   settings, language and theme as a fresh page has them (`__mcResetForTest`). The project's viewport is put back.
 * - After each test: the routes, listeners and media emulation the test added are removed; nothing else is touched.
 * - A test that fails, or a page that crashes or closes, gets its context thrown away: the next test gets a fresh one,
 *   booted again. A failed test keeps its screenshot (and its trace when the run records traces).
 * - `page` and `context` are not available in a live spec (use `livePage` and `livePage.context()`), and a context
 *   option the test changes (`test.use({ locale })`, a viewport, a storage state file...) fails the test: the live
 *   context was made with the project's options and cannot change them.
 * - The live page always has `?unlock=all` (`progression.ts` reads it once, at load), and keeps what a module caches
 *   for the life of the page. So a spec that plays a game, reloads, needs things locked or adds init scripts stays on
 *   a fresh page (`openApp`). A converted spec that turns flaky goes back to a fresh page.
 */

/** Every live page boots with this, and keeps it. */
const LIVE_QUERY = "unlock=all";
/** The guide off and its chooser seen, as `quietGuide` (`wave6-helpers-b.ts`) sets for a fresh page. */
const QUIET_GUIDE = JSON.stringify({ version: 1, level: "off", chooserSeen: true });

/** The context options the live context is made with, read from the project; a test may not change any of them. */
const CONTEXT_OPTIONS = [
  "baseURL",
  "viewport",
  "screen",
  "deviceScaleFactor",
  "hasTouch",
  "isMobile",
  "userAgent",
  "locale",
  "timezoneId",
  "geolocation",
  "permissions",
  "colorScheme",
  "reducedMotion",
  "forcedColors",
  "javaScriptEnabled",
  "offline",
  "extraHTTPHeaders",
  "httpCredentials",
  "ignoreHTTPSErrors",
  "bypassCSP",
  "acceptDownloads",
  "serviceWorkers",
  "storageState",
  "contextOptions",
] as const;
type ContextOption = (typeof CONTEXT_OPTIONS)[number];

type ResetOptions = { readonly query?: string; readonly storage?: Readonly<Record<string, string>> };

/**
 * The local storage a fresh page of the project starts with: the `storageState` entries for the app's own origin.
 * Anything this cannot reproduce (a storage state file, cookies, another origin's storage) is refused.
 */
export function projectStorage(
  storageState: BrowserContextOptions["storageState"],
  baseURL: string | undefined,
): Record<string, string> {
  if (storageState === undefined) return {};
  if (typeof storageState === "string") throw new Error("live page: a storageState file is not supported");
  if (storageState.cookies.length > 0) throw new Error("live page: storageState cookies are not supported");
  const origin = baseURL ? new URL(baseURL).origin : null;
  const entries: Record<string, string> = {};
  for (const state of storageState.origins) {
    if (state.origin !== origin) throw new Error(`live page: storageState for ${state.origin} is not the app's origin`);
    // The reset clears IndexedDB and cannot write it back: a state that carries some is refused, not dropped.
    const indexedDB = (state as { indexedDB?: readonly unknown[] }).indexedDB;
    if (indexedDB && indexedDB.length > 0) throw new Error("live page: storageState IndexedDB is not supported");
    for (const { name, value } of state.localStorage) entries[name] = value;
  }
  return entries;
}

/**
 * The one context configuration a live page is made with, from the test's option fixtures, and the storage its reset
 * starts from, validated on that same configuration. `contextOptions` is refused outright: it can carry any option
 * (a storage state among them) past the checks, and the suite never sets it.
 */
export function liveContextConfig(asked: Readonly<Record<string, unknown>>): {
  readonly options: BrowserContextOptions;
  readonly storage: Record<string, string>;
} {
  const { contextOptions, ...direct } = asked;
  if (contextOptions && Object.keys(contextOptions as object).length > 0) {
    throw new Error("live page: contextOptions is not supported; set the option itself or use a fresh page");
  }
  const options = Object.fromEntries(
    Object.entries(direct).filter(([, value]) => value !== undefined),
  ) as BrowserContextOptions;
  return { options, storage: projectStorage(options.storageState, options.baseURL) };
}

/** What a trace mode asks of one test: record it, and keep the recording given how it ended. */
export interface TraceAction {
  readonly record: boolean;
  keep(status: TestInfo["status"], expectedStatus: TestInfo["expectedStatus"]): boolean;
}

/**
 * Playwright's trace modes, for one test on its `retry`: the same recordings and the same ones kept as Playwright's
 * own context fixture. A mode this does not know is refused.
 */
export function traceAction(mode: string, retry: number): TraceAction {
  const always = () => true;
  const onFailure = (status: TestInfo["status"], expected: TestInfo["expectedStatus"]) => status !== expected;
  switch (mode) {
    case "off":
      return { record: false, keep: () => false };
    case "on":
      return { record: true, keep: always };
    case "retain-on-failure":
      return { record: true, keep: onFailure };
    case "on-first-retry":
      return { record: retry === 1, keep: always };
    case "on-all-retries":
      return { record: retry > 0, keep: always };
    case "retain-on-first-failure":
      return { record: retry === 0, keep: onFailure };
    default:
      throw new Error(`live page: trace mode "${mode}" is not supported`);
  }
}

/** The worker's live page and its context, which this owner alone makes, replaces and closes. */
class LiveSession {
  #context: BrowserContext | null = null;
  #page: Page | null = null;
  #broken = false;
  #tracing = false;
  #options: Readonly<Record<ContextOption, unknown>> | null = null;
  #config: BrowserContextOptions | null = null;
  #recording = false;
  #storage: Readonly<Record<string, string>> = {};
  /** How many contexts were made: 1 unless a test failed or the page crashed or closed. */
  boots = 0;

  constructor(
    private readonly browser: Browser,
    readonly trace: {
      readonly mode: string;
      readonly screenshots: boolean;
      readonly snapshots: boolean;
      readonly sources: boolean;
    },
  ) {}

  get options(): Readonly<Record<ContextOption, unknown>> | null {
    return this.#options;
  }

  get storage(): Readonly<Record<string, string>> {
    return this.#storage;
  }

  /**
   * The live page, made (or made again) and booted to Title. The first test's context options make the context, and
   * every later test must ask for the same ones: a context cannot change them, so a test that does fails here.
   */
  async page(asked: Readonly<Record<ContextOption, unknown>>): Promise<Page> {
    if (this.#options) {
      const changed = CONTEXT_OPTIONS.filter((key) => !sameOption(asked[key], this.#options![key]));
      if (changed.length > 0) {
        throw new Error(`live page: this test changes ${changed.join(", ")}; give it a fresh page (@playwright/test)`);
      }
    } else {
      const config = liveContextConfig(asked);
      this.#config = config.options;
      this.#storage = config.storage;
      this.#options = asked;
    }
    if (this.#page && (this.#broken || this.#page.isClosed())) await this.discard();
    if (this.#page) return this.#page;
    // Exactly the configuration `liveContextConfig` validated, nothing merged in after.
    const context = await this.browser.newContext(this.#config!);
    if (this.trace.mode !== "off") {
      await context.tracing.start({
        screenshots: this.trace.screenshots,
        snapshots: this.trace.snapshots,
        sources: this.trace.sources,
      });
      this.#tracing = true;
    }
    const page = await context.newPage();
    page.on("crash", () => {
      this.#broken = true;
    });
    context.on("close", () => {
      this.#broken = true;
    });
    this.#context = context;
    this.#page = page;
    this.#broken = false;
    this.boots++;
    await installPageHelpers(page);
    // The mark that has the app install `__mcResetForTest` and its async tracking (`src/dev/install-reset-for-test.ts`).
    await page.addInitScript(() => {
      (window as { __mcLivePage?: boolean }).__mcLivePage = true;
    });
    await page.goto(`/?${LIVE_QUERY}`);
    await waitFor(
      async () =>
        (await page.evaluate(
          () => typeof (window as { __mcResetForTest?: unknown }).__mcResetForTest === "function",
        )) && (await activeScenes(page)).includes("Title"),
      "the live page boots to Title",
      30000,
    );
    return page;
  }

  /** Starts the test's trace chunk when its trace mode records this test. */
  async startTrace(record: boolean): Promise<void> {
    this.#recording = record && this.#tracing;
    if (this.#recording) await this.#context!.tracing.startChunk();
  }

  /**
   * Ends the test's trace chunk: written to `path` when given, dropped otherwise. True when it was written. A crashed
   * or closed context has no chunk to give, as with Playwright's own fixture.
   */
  async stopTrace(path: string | null): Promise<boolean> {
    if (!this.#recording || this.#broken || !this.#context) return false;
    this.#recording = false;
    return this.#context.tracing.stopChunk(path ? { path } : {}).then(
      () => path !== null,
      () => false,
    );
  }

  /** The page crashed or its context closed: it is replaced before the next test. */
  get broken(): boolean {
    return this.#broken || !this.#page || this.#page.isClosed();
  }

  /** Marks the page for replacement: the next test gets a fresh context. */
  breakPage(): void {
    this.#broken = true;
  }

  async discard(): Promise<void> {
    const context = this.#context;
    this.#context = null;
    this.#page = null;
    this.#tracing = false;
    await context?.close().catch(() => undefined);
  }
}

type Listener = (...args: never[]) => unknown;

/** Records each listener added to `page` until `stop`, so the fixture removes those and leaves its own. */
function recordListeners(page: Page): { readonly listeners: [string, Listener][]; stop(): void } {
  const listeners: [string, Listener][] = [];
  const target = page as unknown as Record<string, (event: string, listener: Listener) => unknown>;
  const names = ["on", "addListener", "once", "prependListener", "prependOnceListener"] as const;
  const originals = names.map((name) => [name, target[name]] as const);
  for (const [name, original] of originals) {
    if (typeof original !== "function") continue;
    target[name] = function (this: unknown, event: string, listener: Listener) {
      listeners.push([event, listener]);
      return original.call(this, event, listener);
    };
  }
  return {
    listeners,
    stop: () => {
      for (const [name, original] of originals) if (typeof original === "function") target[name] = original;
    },
  };
}

function sameOption(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

export const test = base.extend<{ livePage: Page }, { liveSession: LiveSession }>({
  liveSession: [
    async ({ browser }, use, workerInfo) => {
      const trace = workerInfo.project.use.trace;
      const options = typeof trace === "string" ? { mode: trace } : (trace ?? { mode: "off" });
      traceAction(options.mode, 0); // refuses a mode the fixture cannot honour, before any test runs
      const session = new LiveSession(browser, {
        mode: options.mode,
        screenshots: (options as { screenshots?: boolean }).screenshots ?? true,
        snapshots: (options as { snapshots?: boolean }).snapshots ?? true,
        sources: (options as { sources?: boolean }).sources ?? true,
      });
      await use(session);
      await session.discard();
    },
    { scope: "worker" },
  ],

  livePage: async (
    {
      liveSession,
      baseURL,
      viewport,
      screen,
      deviceScaleFactor,
      hasTouch,
      isMobile,
      userAgent,
      locale,
      timezoneId,
      geolocation,
      permissions,
      colorScheme,
      reducedMotion,
      forcedColors,
      javaScriptEnabled,
      offline,
      extraHTTPHeaders,
      httpCredentials,
      ignoreHTTPSErrors,
      bypassCSP,
      acceptDownloads,
      serviceWorkers,
      storageState,
      contextOptions,
    },
    use,
    testInfo,
  ) => {
    // Fail closed: a context option this test sets that the live context was not made with (`LiveSession.page`).
    const asked: Record<ContextOption, unknown> = {
      baseURL,
      viewport,
      screen,
      deviceScaleFactor,
      hasTouch,
      isMobile,
      userAgent,
      locale,
      timezoneId,
      geolocation,
      permissions,
      colorScheme,
      reducedMotion,
      forcedColors,
      javaScriptEnabled,
      offline,
      extraHTTPHeaders,
      httpCredentials,
      ignoreHTTPSErrors,
      bypassCSP,
      acceptDownloads,
      serviceWorkers,
      storageState,
      contextOptions,
    };
    const page = await liveSession.page(asked);
    const trace = traceAction(liveSession.trace.mode, testInfo.retry);
    await liveSession.startTrace(trace.record);
    if (viewport) await page.setViewportSize(viewport);
    const added = recordListeners(page);
    storages.set(page, liveSession.storage);

    await use(page);
    added.stop();

    // Any test that did not pass (an expected failure too) may have left the page anywhere: it is replaced.
    const failed = testInfo.status !== "passed";
    const unexpected = testInfo.status !== testInfo.expectedStatus;
    if (unexpected && !liveSession.broken) {
      const shot = await page.screenshot().catch(() => null);
      if (shot) await testInfo.attach("screenshot", { body: shot, contentType: "image/png" });
    }
    const tracePath = trace.keep(testInfo.status, testInfo.expectedStatus) ? testInfo.outputPath("trace.zip") : null;
    if (await liveSession.stopTrace(tracePath)) {
      await testInfo.attach("trace", { path: tracePath!, contentType: "application/zip" }).catch(() => undefined);
    }
    if (failed || liveSession.broken) {
      // Whatever the test left behind, the next one starts on a fresh context.
      liveSession.breakPage();
      return;
    }
    for (const [event, listener] of added.listeners) page.removeListener(event as "load", listener as () => void);
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await page.context().unrouteAll({ behavior: "ignoreErrors" });
    await page.emulateMedia({
      colorScheme: colorScheme ?? null,
      reducedMotion: reducedMotion ?? null,
    });
  },

  // A live spec has no fresh page or context to hand out: asking for one is a mistake, so it fails.
  page: async ({ browserName }, use) => {
    void [browserName, use];
    throw new Error("live page: use the livePage fixture, not page");
  },
  context: async ({ browserName }, use) => {
    void [browserName, use];
    throw new Error("live page: use livePage.context(), not context");
  },
});

export { expect } from "@playwright/test";

/** The storage each live page's reset starts from (the project's `storageState`), set by the `livePage` fixture. */
const storages = new WeakMap<Page, Readonly<Record<string, string>>>();

/**
 * `openApp` for the live page: resets it (fresh storage with the suite's settings, the guide quiet unless `quiet` is
 * false, Title or the `query`'s `?screen=` jump) and waits for `landing` (Title by default). `query` is the address
 * query without the `?`; the live page's `unlock=all` is always part of it. A reset that fails fails the test (and the
 * fixture replaces the page for the next one).
 */
export async function openLive(
  page: Page,
  query = "",
  options: { quiet?: boolean; landing?: string; storage?: Readonly<Record<string, string>> | undefined } = {},
): Promise<void> {
  const base = storages.get(page);
  if (!base) throw new Error("openLive: not a live page (ask for the livePage fixture)");
  const storage = {
    ...base,
    ...(options.quiet === false ? {} : { "mc-guide": QUIET_GUIDE }),
    ...options.storage,
  };
  const reset: ResetOptions = { query: [LIVE_QUERY, query.replace(/^\?/, "")].filter(Boolean).join("&"), storage };
  await page.evaluate(
    (o) => (window as unknown as { __mcResetForTest: (o: ResetOptions) => Promise<string> }).__mcResetForTest(o),
    reset,
  );
  const landing = options.landing ?? "Title";
  await waitFor(
    async () => ((await activeScenes(page)).includes(landing) ? true : null),
    `the live page lands on ${landing}`,
    30000,
  );
}
