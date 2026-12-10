import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors } from "./helpers.js";
import {
  SYNC_DATA,
  fakeSyncServer,
  openSyncScreen,
  storedSyncCode,
  syncStop,
  waitForSyncText,
} from "./sync-ui-helpers.js";
import { clickStop, waitForScene } from "./wave6-helpers-a.js";
import { openApp, startGame } from "./wave6-helpers-b.js";

/**
 * Accounts are optional and never a gate (issue #1159; the owner's rule, 2026-12-10): signed-out play and
 * recovery-code sync keep working, and single player works with no connection. Nothing account-related loads or is
 * asked for until the player opens Account from Cloud sync: no request to an `/auth/` route, no Clerk script or chunk,
 * no account screen.
 * The e2e build has no `VITE_CLERK_PUBLISHABLE_KEY`, so the Account page shows its "not offered" state.
 */

const ACCOUNT_PAGE = "mc-account-page";
const UNAVAILABLE = "Accounts aren't offered in this version";
const OFFLINE = "Accounts need a connection";

/** Every request the context makes (pages and workers), and the ones an account would make. */
function recordRequests(context: BrowserContext) {
  const urls: string[] = [];
  context.on("request", (request) => urls.push(request.url()));
  return {
    urls,
    auth: () => urls.filter((url) => new URL(url).pathname.startsWith("/auth/")),
    clerk: () => urls.filter((url) => /clerk/i.test(url)),
  };
}

/** The scripts the page has loaded or holds, by URL (script tags and fetched resources), that name Clerk. */
const clerkScripts = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const urls = [
      ...Array.from(document.scripts, (script) => script.src),
      ...performance.getEntriesByType("resource").map((entry) => entry.name),
    ];
    const global = (window as unknown as { Clerk?: unknown }).Clerk;
    return [...urls.filter((url) => /clerk/i.test(url)), ...(global === undefined ? [] : ["window.Clerk"])];
  });

/** Starts a single-player game the way Table setup does and checks the engine has it. */
async function startSinglePlayer(page: Page): Promise<void> {
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 43523 });
  const started = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { status: string; game: unknown } } };
    };
    const { state } = appSession().store;
    return { status: state.status, hasGame: state.game !== null && state.game !== undefined };
  });
  expect(started.hasGame).toBe(true);
  expect(started.status).not.toBe("failed");
}

/** Cloud sync's Account button, then the Account page. */
async function openAccount(page: Page): Promise<void> {
  await openSyncScreen(page);
  await syncStop(page, SYNC_DATA, "sync:account");
  await clickStop(page, "sync:account", SYNC_DATA);
  await waitForScene(page, "Account");
  await expect(page.locator(`${ACCOUNT_PAGE} .optional`)).toContainText("An account is optional");
}

/** The page's Back (the top bar's back button), as a player presses it. */
async function pressAccountBack(page: Page): Promise<void> {
  await page.locator(`${ACCOUNT_PAGE} mc-top-bar [data-stop="back"]`).click();
  await expect
    .poll(async () => (await activeScenes(page)).includes("Account"), { message: "Account to close", timeout: 15_000 })
    .toBe(false);
  await settle(page);
}

test("accounts are never a gate: the Title and a single-player game ask nothing of accounts", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const seen = recordRequests(context);

  // A fresh profile (no stored session): the Title, then a single-player game.
  await openApp(page);
  await settle(page);
  expect(await activeScenes(page)).not.toContain("Account");
  await expect(page.locator(ACCOUNT_PAGE)).toHaveCount(0);
  await startSinglePlayer(page);
  expect(await activeScenes(page)).not.toContain("Account");
  await expect(page.locator(ACCOUNT_PAGE)).toHaveCount(0);

  expect(seen.auth(), "no request to an /auth/ route").toEqual([]);
  expect(seen.clerk(), "no Clerk script or chunk fetched").toEqual([]);
  expect(await clerkScripts(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("accounts are never a gate: Account says it is optional, Back leaves, recovery-code set up still works", async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const seen = recordRequests(context);
  const cloud = fakeSyncServer();
  await cloud.install(context);
  await openApp(page);

  await openAccount(page);
  // No publishable key in the e2e build: the page says accounts aren't offered, and still has its Back.
  await expect(page.locator(`${ACCOUNT_PAGE} .notice`)).toContainText(UNAVAILABLE);
  await expect(page.locator(`${ACCOUNT_PAGE} mc-top-bar [data-stop="back"]`)).toBeVisible();
  // Back returns to the screen Cloud sync was opened over (the Title); the sync overlays closed when Account opened.
  await pressAccountBack(page);
  await waitForScene(page, "Title");
  expect(await activeScenes(page)).not.toContain(SYNC_DATA);

  // Recovery-code sync is untouched: Cloud sync's Set up still makes and keeps a code.
  await openSyncScreen(page);
  await syncStop(page, SYNC_DATA, "sync:setup");
  await clickStop(page, "sync:setup", SYNC_DATA);
  await waitForSyncText(page, "Your recovery code");
  expect(await storedSyncCode(page)).toMatch(/^[2-9A-HJKMNP-Z]{25}$/);

  expect(seen.auth(), "no request to an /auth/ route").toEqual([]);
  expect(seen.clerk(), "no Clerk script or chunk fetched").toEqual([]);
  expect(await clerkScripts(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("accounts are never a gate: offline, Account says so and a single-player game still starts", async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const seen = recordRequests(context);
  // Marks the one-time "Set up cross-device sync?" question answered, so it does not sit over the Title.
  await fakeSyncServer().install(context);
  await openApp(page);

  // Every screen's code and the game's modules, loaded while the network is still there (as an installed app has
  // them on disk; `offline-single-player.spec.ts` does the same).
  await page.evaluate(async () => {
    const { SCENE_LOADERS } = (await import("/src/scenes/scene-table.ts")) as unknown as {
      SCENE_LOADERS: Record<string, () => Promise<unknown>>;
    };
    for (const load of Object.values(SCENE_LOADERS)) await load().catch(() => undefined);
    await import("/src/session.ts");
    const bake = (await import("/src/art/picture-bake-client.ts")) as unknown as {
      decodedBakedPicture: (url: string, slot: { width: number; height: number }, gray: boolean) => Promise<unknown>;
    };
    await bake.decodedBakedPicture("/card-art/bundles/cards/marvel-player-back.webp", { width: 1, height: 64 }, false);
  });

  await context.setOffline(true);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);

  // Account, offline: "not offered" (this build has no key) or "needs a connection", never a wall; Back leaves.
  await openAccount(page);
  await expect(page.locator(`${ACCOUNT_PAGE} .notice`)).toContainText(new RegExp(`${UNAVAILABLE}|${OFFLINE}`));
  await pressAccountBack(page);
  await waitForScene(page, "Title");

  // The Title and a single-player game, with no connection.
  await startSinglePlayer(page);

  expect(seen.auth(), "no request to an /auth/ route").toEqual([]);
  expect(seen.clerk(), "no Clerk script or chunk fetched").toEqual([]);
  expect(errors).toEqual([]);
});
