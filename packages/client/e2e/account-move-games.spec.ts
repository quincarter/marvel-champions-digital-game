import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors, waitFor } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide, startGame } from "./wave6-helpers-b.js";
import { SYNC, deckNames, fakeSyncServer, gameIds, putDeck } from "./sync-ui-helpers.js";
import { ANDROID_USER_AGENT, PAGE, installApp, signIn, stop } from "./account-data-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * "Move to another account" (#1159), end to end on one device with two accounts: pick from the first, review, set aside
 * and sign out, sign in to the second (never made, so the device is left with none first), add, come back to the first
 * and remove the moved games. The sign-in is the installed app's (a typed code, so no Clerk). `SHOT_DIR` saves the shots.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const SHOTS = process.env.SHOT_DIR ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
};

const account = (accountId: string, spaceId: string, keyByte: number, email: string) => ({
  email,
  accountId,
  spaceId,
  sessionToken: `mca.${accountId}.${"b".repeat(16)}.${"s".repeat(43)}`,
  dataKey: Buffer.alloc(32, keyByte).toString("base64"),
});
const FIRST = account("a".repeat(32), "c".repeat(32), 7, "ann@example.test");
const SECOND = account("e".repeat(32), "d".repeat(32), 9, "bo@example.test");

/**
 * Answers `/auth` as whichever account signs in next (`now.account`). Added after `installApp`, so these routes win
 * over its single account.
 */
async function twoAccounts(context: BrowserContext): Promise<{ account: typeof FIRST }> {
  const now = { account: FIRST };
  const devices = [{ id: "b".repeat(16), name: "App on Android", platform: "android", createdAt: 1, lastSeen: 1 }];
  await context.route(`${SYNC}/auth/**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    const path = new URL(request.url()).pathname;
    const { email, ...session } = now.account;
    const listed = { devices, currentDeviceId: devices[0]!.id };
    if (request.method() === "POST" && path === "/auth/session") {
      return route.fulfill({ status: 201, headers: CORS, json: { ...session, ...listed } });
    }
    if (path === "/auth/methods") {
      const methods = [{ id: "idn_own", kind: "email", label: email, removable: false }];
      return route.fulfill({ status: 200, headers: CORS, json: { methods } });
    }
    return route.fulfill({ status: 200, headers: CORS, json: listed });
  });
  return now;
}

/** The page's focus is on `key`; an arrow then shows the ring a mouse click hides (the first one only shows it). */
async function expectFocus(page: Page, key: string): Promise<void> {
  const read = () =>
    page.evaluate(() =>
      (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null; ringShown: boolean }> })
        .__mcFocusState.Account!(),
    );
  await waitFor(async () => (await read()).focus === key, `focus on ${key}`);
  if (!(await read()).ringShown) await page.keyboard.press("ArrowDown");
  expect(await read()).toEqual({ focus: key, ringShown: true });
}

async function signOut(page: Page): Promise<void> {
  await stop(page, "sign-out-this").click();
  await stop(page, "ok").click();
  await expect(stop(page, "app-browser")).toBeVisible({ timeout: 30_000 });
}

test("saves move from one account to another and leave the first only when asked", async ({ page, context }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await fakeSyncServer().install(context);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 11 });
  await settle(page);
  await putDeck(page, "deck-mine", "Mixed Up Deck");
  const [game] = await gameIds(page);
  await installApp(context);
  const now = await twoAccounts(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  await signIn(page, context);

  // Pick.
  const panel = page.locator(`${PAGE} mc-account-move-panel`);
  const pick = page.locator(`${PAGE} mc-account-move-pick`);
  await stop(page, "move:open").click();
  await expect(pick).toContainText("only copied");
  await stop(page, "move:select-all").click();
  await expect(pick).toContainText("Chosen: 1 game and 1 deck.");
  await shotAtSizes(page, SHOTS, "account-move-pick");

  // Review, then set aside and sign out.
  await stop(page, "move:next").click();
  await expect(panel).toContainText("Check the move");
  await expectFocus(page, "move:back");
  await shotAtSizes(page, SHOTS, "account-move-review");
  await stop(page, "move:start").click();
  await expect(panel).toContainText("Waiting to go to another account", { timeout: 60_000 });
  await shotAtSizes(page, SHOTS, "account-move-waiting");

  // It is the same after a restart.
  await page.reload();
  await waitForScene(page, "Account", 30_000);
  await expect(panel).toContainText("Waiting to go to another account", { timeout: 30_000 });

  now.account = SECOND;
  await signIn(page, context);
  await expect(panel).toContainText(`Add 2 items to ${SECOND.email}?`, { timeout: 60_000 });
  await stop(page, "move:deliver").click();
  await expect(panel).toContainText("Arrived: 1 game and 1 deck.", { timeout: 60_000 });
  await shotAtSizes(page, SHOTS, "account-move-delivered");

  await signOut(page);
  now.account = FIRST;
  await signIn(page, context);
  await stop(page, "move:remove").click();
  await expect(page.locator(PAGE)).toContainText("Remove 1 moved game?");
  await expectFocus(page, "cancel");
  await shotAtSizes(page, SHOTS, "account-move-remove");
  await stop(page, "ok").click();
  await expect(panel).toContainText("Removed 1 game from this account.", { timeout: 60_000 });
  expect(await gameIds(page)).not.toContain(game);
  expect(await deckNames(page)).toContain("Mixed Up Deck");
  await stop(page, "move:cancel").click();
  await expect(stop(page, "move:open")).toBeVisible();
  expect(errors).toEqual([]);
});
