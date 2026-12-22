import { expect, test, type Page } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { installMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/** Settings > Downloaded media > Remove all (#1621): everything downloaded goes, once the player says yes. */

const line = (page: Page) => page.locator("mc-settings-media [data-part=clear]");

test("Remove all asks first, then removes every part and stays gone", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installMediaShell(page, ["card-art", "music"]);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await page.getByText("More", { exact: true }).first().click();
  const button = line(page).locator('[data-stop="row:media:clear"]');
  await button.scrollIntoViewIfNeeded();

  await button.click();
  await expect(line(page)).toContainText("Remove all the pictures and music?");
  await line(page).locator('[data-stop="row:media:clear:link"]').click();
  await expect(line(page)).toContainText("Deleting the game?");

  await button.click();
  await expect(line(page)).toContainText("Remove all the pictures and music?");
  // The question has to have been up for a moment: a double press is not an answer.
  await page.waitForTimeout(900);
  await button.click();
  // Nothing left to remove, so neither this line nor any part's Remove is offered.
  await expect(line(page)).toHaveCount(0);
  await expect(page.locator('mc-settings-media [data-stop$=":remove"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
