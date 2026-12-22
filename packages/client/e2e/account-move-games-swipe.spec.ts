import { expect, test, type Page } from "@playwright/test";
import { installPageHelpers, settle, trackPageErrors } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { openApp, quietGuide } from "./wave6-helpers-b.js";
import { fakeSyncServer, putDeck } from "./sync-ui-helpers.js";
import { ANDROID_USER_AGENT, PAGE, enterSignInCode, installApp, signIn, stop } from "./account-data-helpers.js";
import { SECOND, twoAccounts } from "./account-move-helpers.js";

/**
 * Issue #227 on "Move to another account" (#1159): its rows and buttons sit on the Account page's scrolling body, so a
 * swipe that lifts over one must scroll or do nothing, never tick or press.
 */
test.use({ userAgent: ANDROID_USER_AGENT });

const DECKS = 14;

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

/** Drags onto the control from below and from above, lifting on it. */
async function swipeOnto(page: Page, key: string): Promise<void> {
  for (const drag of [120, -120]) {
    await stop(page, key).evaluate((element) => element.scrollIntoView({ block: "center" }));
    await settle(page);
    const box = (await stop(page, key).boundingBox())!;
    const to = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    await swipe(page, { x: to.x, y: to.y + drag }, to);
    await settle(page);
  }
}

test("a swipe that lifts over a row or a button of the move presses nothing", async ({ page, context }, info) => {
  test.skip(info.project.name !== "phone", "a touch swipe");
  test.setTimeout(300_000);
  const errors = trackPageErrors(page);
  await fakeSyncServer().install(context);
  await openApp(page);
  for (let i = 0; i < DECKS; i++) await putDeck(page, `deck-${i}`, `Deck ${i}`);
  await installApp(context);
  const now = await twoAccounts(context);
  await installPageHelpers(page);
  await quietGuide(page);
  await page.goto("/account");
  await waitForScene(page, "Account", 30_000);
  await signIn(page, context);

  const pick = page.locator(`${PAGE} mc-account-move-pick`);
  await swipeOnto(page, "move:open");
  await expect(pick).toHaveCount(0);

  await stop(page, "move:open").tap();
  await expect(pick).toContainText("Nothing chosen yet.");
  for (const key of ["move-item:deck:deck-5", "move:select-all", "move:back"]) {
    await swipeOnto(page, key);
    await expect(pick).toContainText("Nothing chosen yet.");
  }
  // A tap still ticks.
  await stop(page, "move-item:deck:deck-5").tap();
  await expect(pick).toContainText("Chosen: 1 deck.");

  // The question before this device's saves are replaced: no swipe answers it.
  await stop(page, "move:next").tap();
  await stop(page, "move:start").tap();
  await expect(stop(page, "app-browser")).toBeVisible({ timeout: 60_000 });
  now.account = SECOND;
  await enterSignInCode(page, context);
  const question = page.locator(`${PAGE} mc-account-existing-saves`);
  await expect(question).toContainText("Replace this device's saves?", { timeout: 60_000 });
  await expect(question).toContainText(`${DECKS} decks`);
  for (const key of ["existing-replace", "existing-cancel", "existing-backup"]) {
    await swipeOnto(page, key);
    await expect(question).toContainText("Replace this device's saves?");
  }
  await stop(page, "existing-cancel").tap();
  await expect(page.locator(`${PAGE} mc-account-move-panel`)).toContainText("Waiting to go to another account");
  expect(errors).toEqual([]);
});
