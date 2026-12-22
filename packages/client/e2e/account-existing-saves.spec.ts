import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide, startGame } from "./wave6-helpers-b.js";
import { SYNC, deckNames, fakeSyncServer, gameIds, putDeck, type FakeSyncServer } from "./sync-ui-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * Signing in on a device that already has saves, to an account that has other saves (#1159): the Account page stops on
 * "This device already has saves" before anything is sent. Cancel leaves the device signed out with its saves; Use the
 * account's saves replaces them; Add this device's saves keeps both. The sign-in is the installed app's (a typed code, so
 * no Clerk), as in `app-sign-in.spec.ts`. The account's saves are sealed in the page with the account's data key.
 * `SHOT_DIR` saves the question at every size.
 */
test.use({
  userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36",
});

const SHOTS = process.env.SHOT_DIR ?? "";
const PAGE = "mc-account-page";
const CODE = "ABCD2345";
const ACCOUNT = "a".repeat(32);
const DEVICE = "b".repeat(16);
const SPACE = "c".repeat(32);
const TOKEN = `mca.${ACCOUNT}.${DEVICE}.${"s".repeat(43)}`;
const DATA_KEY = Buffer.alloc(32, 7).toString("base64");
const THEIRS = "The account's deck";
const MINE = "This Device's Deck";

const stop = (page: Page, key: string) => page.locator(`${PAGE} [data-stop="${key}"]`);
const batches = (cloud: FakeSyncServer) => cloud.requests.filter((request) => request.endsWith("/batch")).length;
const recordCount = (cloud: FakeSyncServer) => cloud.spaces.get(SPACE)!.records.size;

/** The account's space, holding one deck another device put there. */
async function seedAccount(page: Page): Promise<void> {
  await page.evaluate(
    async ({ sync, session, name }) => {
      const account = (await import("/src/sync/account/account-session.ts")) as unknown as {
        accountCredentials: (stored: object) => Promise<{ spaceId: string; token: string }>;
      };
      const records = (await import("/src/sync/sync-records.ts")) as unknown as {
        sealRecord: (
          creds: object,
          key: string,
          value: unknown,
          stamp: number,
        ) => Promise<{ recordKey: string; data: string }>;
      };
      const creds = await account.accountCredentials(session);
      const headers = { Authorization: `Bearer ${creds.token}`, "Content-Type": "application/json" };
      await fetch(`${sync}/sync/${creds.spaceId}`, { method: "POST", headers, body: "{}" });
      const at = Date.now();
      const { recordKey, data } = await records.sealRecord(
        creds,
        "db:mc-decks:decks:theirs",
        { id: "theirs", name, updatedAt: at },
        at,
      );
      await fetch(`${sync}/sync/${creds.spaceId}/batch`, {
        method: "POST",
        headers,
        body: JSON.stringify({ ops: [{ key: recordKey, baseVersion: 0, data }] }),
      });
    },
    {
      sync: SYNC,
      session: { token: TOKEN, accountId: ACCOUNT, spaceId: SPACE, dataKey: DATA_KEY },
      name: THEIRS,
    },
  );
}

/** The app's shell and the `/auth` routes an app sign-in uses, added once the device has its saves. */
async function installApp(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const shell = window as unknown as { Capacitor: object; androidBridge: object };
    // `@capacitor/core` replaces the global once a chunk loads it, and tells an Android app by this bridge.
    shell.androidBridge = { postMessage: () => {} };
    shell.Capacitor = { isNativePlatform: () => true, PluginHeaders: [] };
  });
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "*",
  };
  const devices = [{ id: DEVICE, name: "App on Android", platform: "android", createdAt: 1, lastSeen: Date.now() }];
  await context.route(`${SYNC}/auth/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.method() === "POST" && request.url().endsWith("/auth/session")) {
      const json = {
        sessionToken: TOKEN,
        accountId: ACCOUNT,
        spaceId: SPACE,
        dataKey: DATA_KEY,
        devices,
        currentDeviceId: DEVICE,
      };
      return route.fulfill({ status: 201, headers, json });
    }
    return route.fulfill({ status: 200, headers, json: { devices, currentDeviceId: DEVICE } });
  });
  await context.route("https://marvel.champions-digital-game.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>The website</title>" }),
  );
}

/** A device with a game and a deck of its own, and an account with another deck: on the Account page, signed out. */
async function setUp(page: Page, context: BrowserContext): Promise<{ cloud: FakeSyncServer; game: string }> {
  const cloud = fakeSyncServer();
  await cloud.install(context);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 11 });
  await settle(page);
  await putDeck(page, "deck-mine", MINE);
  const [game] = await gameIds(page);
  await seedAccount(page);
  await installApp(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  return { cloud, game: game! };
}

/** Signs in with the app's code, up to the question. */
async function signInToQuestion(page: Page, context: BrowserContext): Promise<void> {
  const opened = context.waitForEvent("page");
  await stop(page, "app-browser").click();
  await (await opened).close();
  await stop(page, "app-code-field").click();
  await page.keyboard.type(CODE);
  await page.keyboard.press("Enter");
  await expect(page.locator(PAGE)).toContainText("This device already has saves");
}

test("signing in with saves on both sides asks first; Cancel changes nothing", async ({ page, context }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const { cloud, game } = await setUp(page, context);
  const sent = batches(cloud);
  const records = recordCount(cloud);

  await signInToQuestion(page, context);
  await expect(page.locator(PAGE)).toContainText("This device: 1 game");
  await expect(page.locator(PAGE)).toContainText("The account already holds saves");
  for (const key of ["existing-replace", "existing-merge", "existing-cancel", "existing-backup"])
    await expect(stop(page, key)).toBeVisible();
  await expect(page.locator(`${PAGE} mc-account-profile-links`)).toHaveCount(0);
  expect(batches(cloud)).toBe(sent);
  await shotAtSizes(page, SHOTS, "account-existing-saves");

  await stop(page, "existing-cancel").click();
  await expect(stop(page, "app-browser")).toBeVisible();
  expect(batches(cloud)).toBe(sent);
  expect(recordCount(cloud)).toBe(records);
  expect(await gameIds(page)).toEqual([game]);
  expect(await deckNames(page)).toEqual([MINE]);
  expect(await page.evaluate(() => localStorage.getItem("mcsync.account"))).toBeNull();
  expect(errors).toEqual([]);
});

test("Use the account's saves replaces this device's saves", async ({ page, context }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const { cloud } = await setUp(page, context);
  const records = recordCount(cloud);
  await signInToQuestion(page, context);

  await stop(page, "existing-replace").click();
  await expect(page.locator(PAGE)).toContainText("App on Android", { timeout: 30_000 });
  await waitFor(
    async () => ((await deckNames(page)).join() === THEIRS ? true : null),
    "the account's deck replaces this device's",
    30_000,
  );
  expect(await gameIds(page)).toEqual([]);
  // Nothing of this device's went up.
  expect(recordCount(cloud)).toBe(records);
  expect(errors).toEqual([]);
});

test("Add this device's saves keeps both", async ({ page, context }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  const { cloud, game } = await setUp(page, context);
  const records = recordCount(cloud);
  await signInToQuestion(page, context);

  await stop(page, "existing-merge").click();
  await expect(page.locator(PAGE)).toContainText("App on Android", { timeout: 30_000 });
  await waitFor(
    async () => {
      const decks = await deckNames(page);
      return decks.includes(MINE) && decks.includes(THEIRS) ? true : null;
    },
    "both decks are on this device",
    30_000,
  );
  expect(await gameIds(page)).toEqual([game]);
  await waitFor(
    async () => (recordCount(cloud) > records ? true : null),
    "this device's saves reach the account",
    30_000,
  );
  expect(errors).toEqual([]);
});
