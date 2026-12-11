import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { activeScenes, installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import {
  SYNC_DATA,
  fakeSyncServer,
  openSyncScreen,
  storedSyncCode,
  syncStop,
  waitForSyncText,
} from "./sync-ui-helpers.js";
import { clickStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide, startGame } from "./wave6-helpers-b.js";

/**
 * Accounts are optional and never a gate (issue #1159; the owner's rule, 2026-12-10): signed-out play and
 * recovery-code sync keep working, and single player works with no connection. Nothing account-related loads or is
 * asked for until the player opens Account from Cloud sync: no request to an `/auth/` route, no Clerk script or chunk,
 * no account screen.
 * The e2e build has no `VITE_CLERK_PUBLISHABLE_KEY`: Cloud sync hides its Account button, and the Account page (reached
 * here by a provider-return address, the one other way in) shows its "not offered" state.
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
    // Host and path only: a provider's return address carries `__clerk_status` in its query, which is not Clerk loading.
    clerk: () => urls.filter((url) => /clerk/i.test(new URL(url).host + new URL(url).pathname)),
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

/**
 * A cold load of a sign-in provider's return address (`/account?mc-account=return&__clerk_status=...`): the app
 * opens the Account page, not the Title, so the page can finish the sign-in. With no key it only says "not offered".
 */
async function openAccountFromReturn(page: Page): Promise<void> {
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account?mc-account=return&__clerk_status=verified&unlock=all");
  await waitForScene(page, "Account", 30_000);
  await expect(page.locator(`${ACCOUNT_PAGE} .optional`)).toContainText("An account is optional");
  // The marker does not stick to the address.
  await expect.poll(() => page.evaluate(() => location.search)).not.toMatch(/mc-account|__clerk/);
}

/** Cloud sync names no Account button when this build has no sign-in service. */
async function expectNoAccountButton(page: Page): Promise<void> {
  const stops = (await routeStops(page, SYNC_DATA))?.stops ?? [];
  expect(stops.length, "Cloud sync's controls").toBeGreaterThan(0);
  expect(stops.some((stop) => stop.key === "sync:account")).toBe(false);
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

test("accounts are never a gate: Cloud sync has no Account button without a sign-in service, set up still works", async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  const seen = recordRequests(context);
  const cloud = fakeSyncServer();
  await cloud.install(context);
  await openApp(page);

  // No publishable key in the e2e build: the Account button is absent, and recovery-code Set up is untouched.
  await openSyncScreen(page);
  await syncStop(page, SYNC_DATA, "sync:setup");
  await expectNoAccountButton(page);
  await clickStop(page, "sync:setup", SYNC_DATA);
  await waitForSyncText(page, "Your recovery code");
  expect(await storedSyncCode(page)).toMatch(/^[2-9A-HJKMNP-Z]{25}$/);

  expect(seen.auth(), "no request to an /auth/ route").toEqual([]);
  expect(seen.clerk(), "no Clerk script or chunk fetched").toEqual([]);
  expect(await clerkScripts(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("a sign-in provider's return opens Account (not the Title), drops its marker, and Back leaves", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const seen = recordRequests(context);
  await openAccountFromReturn(page);
  // No key in this build: the return has nothing to finish, and the page says accounts aren't offered.
  await expect(page.locator(`${ACCOUNT_PAGE} .notice`)).toContainText(new RegExp(`${UNAVAILABLE}|${OFFLINE}`));
  await pressAccountBack(page);
  await waitForScene(page, "Title");
  expect(seen.auth(), "no request to an /auth/ route").toEqual([]);
  expect(seen.clerk(), "no Clerk script or chunk fetched").toEqual([]);
  expect(errors).toEqual([]);
});

test("accounts are never a gate: offline, Cloud sync names no Account and a single-player game still starts", async ({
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

  // Cloud sync, offline: no Account button (this build has no key) and no wall.
  await openSyncScreen(page);
  await syncStop(page, SYNC_DATA, "sync:setup");
  await expectNoAccountButton(page);
  // Escape backs out one overlay at a time, back to the Title.
  await waitFor(
    async () => {
      const up = await activeScenes(page);
      if (!up.includes(SYNC_DATA) && !up.includes("SaveDataOverlay") && !up.includes("SettingsOverlay")) return true;
      await page.keyboard.press("Escape");
      return null;
    },
    "Cloud sync, Save data and Settings closed",
    15_000,
  );
  await settle(page);

  // The Title and a single-player game, with no connection.
  await startSinglePlayer(page);

  expect(seen.auth(), "no request to an /auth/ route").toEqual([]);
  expect(seen.clerk(), "no Clerk script or chunk fetched").toEqual([]);
  expect(errors).toEqual([]);
});
