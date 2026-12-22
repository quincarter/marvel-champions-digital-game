import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { installPageHelpers, trackPageErrors } from "./helpers.js";
import { SYNC, fakeSyncServer } from "./sync-ui-helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { quietGuide } from "./wave6-helpers-b.js";

/**
 * Signing in from an installed app (issue #1482): the app opens the game's website in the player's browser and takes the
 * code it comes back with, typed or by the `marvelchampions://account/<code>` link (which the shell puts on the address
 * as `#account=<code>`). The page is told it runs in the Android app; the sync service answers for one account. The
 * website's half needs Clerk, which no e2e build has: `sync/account/app-sign-in.test.ts` runs both halves together.
 */
test.use({
  userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36",
});

const PAGE = "mc-account-page";
const CODE = "ABCD2345";
const ACCOUNT = "a".repeat(32);
const DEVICE = "b".repeat(16);

interface Grant {
  readonly verifier: string;
  readonly code: string;
}

/** The app's shell, and the two `/auth` routes an app sign-in uses. Answers the grants the app tried to redeem. */
async function installApp(context: BrowserContext): Promise<Grant[]> {
  const grants: Grant[] = [];
  await context.addInitScript(() => {
    const shell = window as unknown as { Capacitor: object; androidBridge: object };
    // `@capacitor/core` replaces the global once a chunk loads it, and tells an Android app by this bridge.
    shell.androidBridge = { postMessage: () => {} };
    shell.Capacitor = { isNativePlatform: () => true, PluginHeaders: [] };
  });
  await fakeSyncServer().install(context);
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
      const { grant } = request.postDataJSON() as { grant: Grant };
      grants.push(grant);
      if (grant.code !== CODE)
        return route.fulfill({ status: 401, headers, json: { reason: "unauthorized", error: "Not signed in." } });
      const json = {
        sessionToken: `mca.${ACCOUNT}.${DEVICE}.${"s".repeat(43)}`,
        accountId: ACCOUNT,
        spaceId: "c".repeat(32),
        dataKey: Buffer.alloc(32, 7).toString("base64"),
        devices,
        currentDeviceId: DEVICE,
      };
      return route.fulfill({ status: 201, headers, json });
    }
    return route.fulfill({ status: 200, headers, json: { devices, currentDeviceId: DEVICE } });
  });
  // The website the app opens: never reached for real.
  await context.route("https://marvel.champions-digital-game.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<title>The website</title>" }),
  );
  return grants;
}

async function openAccount(page: Page, address = "/account"): Promise<void> {
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto(address);
  await waitForScene(page, "Account", 30_000);
}

const stop = (page: Page, key: string) => page.locator(`${PAGE} [data-stop="${key}"]`);

/** Presses "Sign in with your browser" and answers the address the app opened there. */
async function signInInBrowser(page: Page, context: BrowserContext): Promise<URL> {
  const opened = context.waitForEvent("page");
  await stop(page, "app-browser").click();
  const site = await opened;
  await site.waitForURL(/champions-digital-game/);
  const url = new URL(site.url());
  await site.close();
  return url;
}

test("an installed app signs in through the website and the code typed back", async ({ page, context }) => {
  const errors = trackPageErrors(page);
  const grants = await installApp(context);
  await openAccount(page);
  await expect(stop(page, "app-browser")).toBeVisible();
  await expect(stop(page, "google")).toHaveCount(0);
  await expect(stop(page, "email")).toHaveCount(0);

  const url = await signInInBrowser(page, context);
  expect(url.origin + url.pathname).toBe("https://marvel.champions-digital-game.com/account");
  expect(url.searchParams.get("app")).toMatch(/^[A-Za-z0-9_-]{43}$/);

  // A wrong code says so, and Try again goes back to the code.
  const field = page.locator(`${PAGE} [data-stop="app-code-field"]`);
  await field.click();
  await page.keyboard.type("ZZZZ-9999");
  await stop(page, "app-code-submit").click();
  await expect(page.locator(`${PAGE} .notice`)).toContainText("That code didn't work");
  await page.locator(PAGE).getByText("Try again").click();

  await field.click();
  await page.keyboard.type("abcd-2345");
  await page.keyboard.press("Enter");
  await expect(page.locator(PAGE)).toContainText("App on Android");
  expect(grants.map((grant) => grant.code)).toEqual(["ZZZZ9999", CODE]);
  // The secret stayed in the app: the website was only ever given its hash.
  expect(url.href).not.toContain(grants[0]!.verifier);
  expect(errors).toEqual([]);
});

test("the website's link back signs the app in, also after the app was closed", async ({ page, context }) => {
  const errors = trackPageErrors(page);
  const grants = await installApp(context);
  await openAccount(page);
  await signInInBrowser(page, context);

  // The link starts the app again, on its front page, with the code on the address.
  await page.goto(`/#account=${CODE}`);
  await waitForScene(page, "Account", 30_000);
  await expect(page.locator(PAGE)).toContainText("App on Android");
  expect(grants).toHaveLength(1);
  expect(new URL(page.url()).hash).toBe("");
  expect(errors).toEqual([]);
});

test("a link back while a game is on the address opens Account, not the game", async ({ page, context }) => {
  const grants = await installApp(context);
  await openAccount(page);
  await signInInBrowser(page, context);
  await openAccount(page, `/?game=some-game#account=${CODE}`);
  await expect(page.locator(PAGE)).toContainText("App on Android");
  expect(grants).toHaveLength(1);
  expect(new URL(page.url()).searchParams.has("game")).toBe(false);
});

test("a link back that this app never asked for signs nothing in", async ({ page, context }) => {
  const grants = await installApp(context);
  await openAccount(page, `/#account=${CODE}`);
  await expect(page.locator(`${PAGE} .notice`)).toContainText("That code didn't work");
  expect(grants).toEqual([]);
  expect(new URL(page.url()).hash).toBe("");
});
