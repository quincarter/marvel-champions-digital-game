import { expect, test, type Page } from "@playwright/test";
import { clickFocus, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { finger } from "../shared.js";
import { centre, heroMatIs, openGame, rectOf } from "./helpers.js";

/**
 * A phone has the Playmat table, so it chooses that table's mats and schemes side too (#659): from Table view, by
 * finger, and a swipe of the panel that lifts over one of them chooses nothing.
 */

const panel = (page: Page) => page.locator("mc-table-view-page");
const option = (page: Page, key: string) => panel(page).locator(`[data-stop="option:${key}"]`);
const saved = (page: Page) =>
  page.evaluate(() => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as { layoutOptions?: unknown };
    return JSON.stringify(settings.layoutOptions ?? null);
  });
const schemesRightOfVillain = async (page: Page) =>
  (await rectOf(page, "threat")).x > (await rectOf(page, "villain")).x;

test("a phone picks a mat and moves the schemes, and a swipe's lift picks neither", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await openGame(page);
  await heroMatIs(page, "red");
  expect(await schemesRightOfVillain(page)).toBe(false);

  await clickFocus(page, "tableView");
  const { swipe } = await finger(page);
  const before = await saved(page);
  for (const key of ["hero-leadership-pages", "schemes-right"]) {
    await option(page, key).evaluate((control) => control.scrollIntoView({ block: "center" }));
    await page.waitForTimeout(300);
    const top = () => option(page, key).evaluate((control) => control.getBoundingClientRect().y);
    const at = centre((await option(page, key).boundingBox())!);
    const from = await top();
    // The panel scrolls down under the finger, which lifts where the control was.
    await swipe({ x: at.x, y: at.y - 90 }, at, 30);
    await waitFor(async () => (Math.abs((await top()) - from) > 20 ? true : null), `the panel scrolled by ${key}`);
    await page.waitForTimeout(500);
    expect(await saved(page), `a lift over ${key}`).toBe(before);
  }

  await option(page, "hero-leadership-pages").tap();
  await heroMatIs(page, "blue");
  await option(page, "schemes-right").tap();
  await waitFor(async () => ((await schemesRightOfVillain(page)) ? true : null), "the schemes on the right");

  await panel(page).locator('[data-stop="done"]').tap();
  await panel(page).waitFor({ state: "detached" });
  await settle(page);
  await heroMatIs(page, "blue");
  expect(await schemesRightOfVillain(page)).toBe(true);
  expect(errors).toEqual([]);
});
