import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide } from "./wave6-helpers-b.js";
import { SYNC, fakeSyncServer } from "./sync-ui-helpers.js";
import { ANDROID_USER_AGENT, PAGE, installApp, signIn, stop } from "./account-data-helpers.js";

/**
 * Issue #227 on "Ways to sign in" (#1159): Remove and Add sit on the Account page's scrolling body, so a swipe that lifts
 * over one of them must scroll or do nothing, never ask to remove or start an add.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
};
const METHODS = [
  { id: "eac_google", kind: "google", label: "ann@gmail.test", removable: true },
  { id: "idn_own", kind: "email", label: "ann@example.test", removable: true },
];

/** After `installApp`, so this route wins over its `/auth/**`. */
async function fakeMethods(context: BrowserContext): Promise<void> {
  await context.route(`${SYNC}/auth/methods**`, (route) =>
    route.request().method() === "OPTIONS"
      ? route.fulfill({ status: 204, headers: CORS })
      : route.fulfill({ status: 200, headers: CORS, json: { methods: METHODS } }),
  );
}

/** A finger's drag from `from` to `to`, lifted at `to`. */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const steps = 10;
  const at = (i: number) => ({ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at(i), id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

test("a swipe that lifts over Remove or Add presses nothing", async ({ page, context }, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await fakeSyncServer().install(context);
  await openApp(page);
  await installApp(context);
  await fakeMethods(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  await signIn(page, context);

  const untouched = async () => {
    await settle(page);
    await expect(stop(page, "ok")).toHaveCount(0);
    await expect(page.locator(`${PAGE} mc-account-add-method`)).toHaveCount(0);
  };
  for (const key of ["method:eac_google:remove", "method:idn_own:remove", "method-add:discord", "method-add:email"]) {
    // From below the button up onto it, and from above down onto it: the page scrolls either way.
    for (const drag of [120, -120]) {
      await stop(page, key).evaluate((element) => element.scrollIntoView({ block: "center" }));
      await settle(page);
      const box = (await stop(page, key).boundingBox())!;
      const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      await swipe(page, { x: to.x, y: to.y + drag }, to);
      await untouched();
    }
  }
  // A tap still presses.
  await stop(page, "method-add:email").tap();
  await expect(page.locator(`${PAGE} mc-account-add-method`)).toHaveCount(1);
  expect(errors).toEqual([]);
});
