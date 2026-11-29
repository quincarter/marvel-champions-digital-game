import { test as base, type BrowserContextOptions, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, waitFor } from "./helpers.js";

/**
 * The live page: one game per Playwright worker, booted once and put back to a fresh start before each spec by the
 * `__mcResetForTest` dev hook (`src/dev/reset-for-test.ts`), instead of a new page that boots the whole game again.
 *
 * A spec opts in by importing `test` (and `expect`) from here instead of `@playwright/test`, and opening its screen
 * with `openLive` instead of `openApp` / `page.goto`. Its `page` is then the worker's live page.
 *
 * Only for specs that start on a screen and stay on screens: Title, Settings, Stats, Decks, Rules, Extras, the lobby
 * panels. The live page always has `?unlock=all` (`progression.ts` reads it once, at load), knows nothing of a spec's
 * `test.use(...)` options, and keeps what a module caches for the life of the page. A spec that plays a game, reloads,
 * routes requests, needs things locked or sets its own context options stays on a fresh page (`openApp`). A converted
 * spec that turns flaky goes back to a fresh page.
 */

/** Every live page boots with this, and keeps it. */
const LIVE_QUERY = "unlock=all";
/** The guide off and its chooser seen, as `quietGuide` (`wave6-helpers-b.ts`) sets for a fresh page. */
const QUIET_GUIDE = JSON.stringify({ version: 1, level: "off", chooserSeen: true });

type ResetOptions = { readonly query?: string; readonly storage?: Readonly<Record<string, string>> };

/** The local storage the project's `storageState` gives a fresh page (`playwright.config.ts`: the suite's settings). */
function projectStorage(storageState: BrowserContextOptions["storageState"]): Record<string, string> {
  if (!storageState || typeof storageState === "string") return {};
  return Object.fromEntries(
    storageState.origins.flatMap((origin) => origin.localStorage.map(({ name, value }) => [name, value])),
  );
}

const boots = new WeakMap<Page, Record<string, string>>();

async function bootLivePage(page: Page): Promise<void> {
  await page.goto(`/?${LIVE_QUERY}`);
  await waitFor(
    async () =>
      (await page.evaluate(() => typeof (window as { __mcResetForTest?: unknown }).__mcResetForTest === "function")) &&
      (await activeScenes(page)).includes("Title"),
    "the live page boots to Title",
    30000,
  );
}

export const test = base.extend<object, { livePage: Page }>({
  livePage: [
    async ({ browser }, use, workerInfo) => {
      const options = workerInfo.project.use;
      const context = await browser.newContext({
        baseURL: options.baseURL,
        viewport: options.viewport,
        screen: options.screen,
        deviceScaleFactor: options.deviceScaleFactor,
        hasTouch: options.hasTouch,
        isMobile: options.isMobile,
        userAgent: options.userAgent,
        locale: options.locale,
        reducedMotion: options.reducedMotion,
        storageState: options.storageState,
      });
      const page = await context.newPage();
      boots.set(page, projectStorage(options.storageState));
      await installPageHelpers(page);
      await bootLivePage(page);
      await use(page);
      await context.close();
    },
    { scope: "worker" },
  ],

  // A spec's `page` is the worker's live page, at the project's own size, with nothing left from the spec before.
  page: async ({ livePage }, use, testInfo) => {
    const viewport = testInfo.project.use.viewport;
    if (viewport) await livePage.setViewportSize(viewport);
    await use(livePage);
    await livePage.unrouteAll({ behavior: "ignoreErrors" });
    for (const event of ["pageerror", "console", "dialog", "request", "response", "requestfailed"] as const) {
      livePage.removeAllListeners(event);
    }
    await livePage.emulateMedia({ colorScheme: null, reducedMotion: testInfo.project.use.reducedMotion ?? null });
  },
});

export { expect } from "@playwright/test";

/**
 * `openApp` for the live page: resets it (fresh storage with the suite's settings, the guide quiet unless `quiet` is
 * false, Title or the `query`'s `?screen=` jump) and waits for `landing` (Title by default). `query` is the address
 * query without the `?`; the live page's `unlock=all` is always part of it.
 */
export async function openLive(
  page: Page,
  query = "",
  options: { quiet?: boolean; landing?: string; storage?: Readonly<Record<string, string>> } = {},
): Promise<void> {
  const storage = {
    ...boots.get(page),
    ...(options.quiet === false ? {} : { "mc-guide": QUIET_GUIDE }),
    ...options.storage,
  };
  const reset: ResetOptions = { query: [LIVE_QUERY, query.replace(/^\?/, "")].filter(Boolean).join("&"), storage };
  const run = () =>
    page.evaluate(
      (o) => (window as unknown as { __mcResetForTest: (o: ResetOptions) => Promise<string> }).__mcResetForTest(o),
      reset,
    );
  try {
    await run();
  } catch {
    // The spec before left the page unusable (closed a context, crashed the tab): boot it again, then reset.
    await bootLivePage(page);
    await run();
  }
  const landing = options.landing ?? "Title";
  await waitFor(
    async () => ((await activeScenes(page)).includes(landing) ? true : null),
    `the live page lands on ${landing}`,
    30000,
  );
}
