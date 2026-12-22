import { expect, test, type Page } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { installMediaShell, mediaShell, steerMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/** Settings > Downloaded media > Repair (#1621): checks the installed files and downloads the damaged packs again. */

const media = (page: Page) => page.locator("mc-settings-media");
const repair = (page: Page) => media(page).locator('[data-stop="row:media:repair"]');

const status = (page: Page) => media(page).locator("[data-part=repair] .status");

async function openMediaSettings(page: Page): Promise<void> {
  await installMediaShell(page, ["card-art", "music"]);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await page.getByText("More", { exact: true }).first().click();
  await repair(page).scrollIntoViewIfNeeded();
}

test("Repair says when nothing is wrong, and downloads only the damaged pack when something is", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openMediaSettings(page);
  await repair(page).click();
  await expect(status(page)).toHaveText("Every downloaded file is fine. Nothing to repair.");
  expect((await mediaShell(page)).installs).toEqual([]);

  await steerMediaShell(page, { damaged: ["music-title"], checkMs: 1500, stepMs: 400 });
  await repair(page).click();
  await expect(repair(page)).toHaveAttribute("disabled", "");
  await expect(status(page)).toHaveText("Some files were damaged, missing or out of date. Downloading them again.");
  await expect(media(page).locator(".progress")).toBeVisible();
  await expect(status(page)).toHaveText("Repaired. Those files were downloaded again.");
  expect((await mediaShell(page)).installs).toEqual([["music-title"]]);
  await expect(repair(page)).not.toHaveAttribute("disabled", "");
  expect(errors).toEqual([]);
});
