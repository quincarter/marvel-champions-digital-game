import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { installPageHelpers, trackPageErrors } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide } from "./wave6-helpers-b.js";
import { SYNC, fakeSyncServer } from "./sync-ui-helpers.js";
import { ANDROID_USER_AGENT, PAGE, SPACE, installApp, signIn, stop } from "./account-data-helpers.js";
import { shotAtSizes } from "./shot-sizes.js";

/**
 * "Ways to sign in" and "Cloud space used" on the signed-in Account page (#1159): the list, a removal the server refuses
 * as the last way in, a removal that goes through, adding one, and the space line with its warning. The sign-in is the
 * installed app's (a typed code, so no Clerk), where adding happens on the website: the add step ends at "Open the
 * website". The website's own steps need Clerk and are covered by the unit tests. `SHOT_DIR` saves the shots.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const SHOTS = process.env.SHOT_DIR ?? "";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};

interface Method {
  id: string;
  kind: "google" | "discord" | "email";
  label: string;
  removable: boolean;
}

/** `/auth/methods`: removing Discord works, removing Google is answered "that is the last way in". */
async function fakeMethods(context: BrowserContext): Promise<string[]> {
  let methods: Method[] = [
    { id: "eac_google", kind: "google", label: "ann@gmail.test", removable: true },
    { id: "idn_linked", kind: "email", label: "ann@gmail.test", removable: false },
    { id: "eac_discord", kind: "discord", label: "ann", removable: true },
  ];
  const removed: string[] = [];
  await context.route(`${SYNC}/auth/methods**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS });
    if (request.method() === "DELETE") {
      const id = request.url().split("/").at(-1)!;
      if (id === "eac_google") {
        return route.fulfill({ status: 409, headers: CORS, json: { reason: "last-method", error: "last way in" } });
      }
      removed.push(id);
      methods = methods.filter((method) => method.id !== id);
    }
    return route.fulfill({ status: 200, headers: CORS, json: { methods } });
  });
  return removed;
}

/** The space as nearly full, whatever the fake holds. */
async function fakeNearlyFull(context: BrowserContext): Promise<void> {
  await context.route(`${SYNC}/sync/${SPACE}`, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const json = { cursor: 0, bytes: 8_500_000, maxBytes: 10_000_000, records: 0, createdAt: 1, epoch: 1_000 };
    return route.fulfill({ status: 200, headers: CORS, json });
  });
}

/** Returns the ids removed. The methods route goes in after `installApp`'s `/auth/**`, so it wins. */
async function openSignedIn(page: Page, context: BrowserContext): Promise<string[]> {
  await openApp(page);
  await installApp(context);
  const removed = await fakeMethods(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  await signIn(page, context);
  return removed;
}

test("ways to sign in and cloud space", async ({ page, context }) => {
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await fakeSyncServer().install(context);
  await fakeNearlyFull(context);
  const removed = await openSignedIn(page, context);
  const section = page.locator(`${PAGE} mc-account-methods`);
  await expect(section).toContainText("ann@gmail.test");
  await expect(section).toContainText("comes with Google or Discord");
  const space = page.locator(`${PAGE} mc-account-space`);
  await expect(space).toContainText("8.1 MB of 9.5 MB used");
  await expect(space).toContainText("nearly full");
  await stop(page, "method-add:email").scrollIntoViewIfNeeded();
  await shotAtSizes(page, SHOTS, "account-sign-in-methods");

  // The server's last word on the last way in.
  await stop(page, "method:eac_google:remove").click();
  await expect(page.locator(PAGE)).toContainText("Remove Google (ann@gmail.test)?");
  await expect(page.locator(PAGE)).toContainText("stay signed in");
  await shotAtSizes(page, SHOTS, "account-sign-in-remove-ask");
  await stop(page, "ok").click();
  await expect(section).toContainText("your only way in");
  expect(removed).toEqual([]);

  await stop(page, "method:eac_discord:remove").click();
  await stop(page, "cancel").click();
  await stop(page, "method:eac_discord:remove").click();
  await stop(page, "ok").click();
  await expect(stop(page, "method:eac_discord:remove")).toHaveCount(0);
  expect(removed).toEqual(["eac_discord"]);

  // Adding: an installed app sends the player to the website.
  await stop(page, "method-add:email").click();
  await expect(section).toContainText("website");
  await expect(stop(page, "method-site")).toBeVisible();
  await shotAtSizes(page, SHOTS, "account-sign-in-add-in-app");
  await stop(page, "method-cancel").click();
  await expect(stop(page, "method-add:email")).toBeVisible();
  expect(errors).toEqual([]);
});
