import { expect, test } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { installMediaShell, steerMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/** A download carries on with the game's window closed (#1621): Settings says so while one runs, and only for one that does. */
test("Settings says a download carries on when the game is closed", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installMediaShell(page, ["card-art", "art"]);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await page.getByText("More", { exact: true }).first().click();
  await steerMediaShell(page, { stepMs: 1000 });
  const download = page.locator('[data-stop="row:media:music:download"]');
  await download.scrollIntoViewIfNeeded();
  await download.click();
  const progress = page.locator("mc-settings-media .progress");
  await expect(progress.locator(".note")).toHaveText("You can close the game: the download carries on without it.");
  await progress.locator('[data-stop="row:media:cancel"]').click();
  await expect(progress).toHaveCount(0);
  expect(errors).toEqual([]);
});
