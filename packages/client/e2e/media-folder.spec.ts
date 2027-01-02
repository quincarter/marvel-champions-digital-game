import { expect, test, type Page } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { installMediaShell, mediaShell, steerMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/** Settings > Downloaded media: the folder it is kept in (#1827). */

const line = (page: Page) => page.locator("mc-settings-media [data-part=folder]");
const button = (page: Page, id = "") => line(page).locator(`[data-stop="row:media:folder${id}"]`);

async function openFolder(page: Page): Promise<void> {
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await page.getByText("More", { exact: true }).first().click();
  await button(page).scrollIntoViewIfNeeded();
}

/** The question takes no answer for its first moments, as a double press would give one. */
const READ_MS = 800;

test("the player moves the downloads to another folder, and back", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installMediaShell(page, ["card-art", "music"]);
  await openFolder(page);
  await expect(line(page).locator(".path")).toContainText("com.quincarter.marvelchampions");
  await steerMediaShell(page, { moveMs: 150 });
  await button(page).click();
  await expect(button(page, ":leave")).toBeVisible();
  await page.waitForTimeout(READ_MS);
  await button(page).click();
  await expect(page.locator("mc-settings-media .progress")).toBeVisible();
  await expect(line(page).locator(".status")).toHaveText("Done. Everything was moved here.");
  await expect(line(page).locator(".path")).toHaveText("D:\\Games\\Marvel Champions Media");

  // Cancelled on the way back: the chosen folder stays.
  await button(page, ":default").click();
  await expect(button(page, ":leave")).toBeVisible();
  await page.waitForTimeout(READ_MS);
  await button(page).click();
  await page.locator('mc-settings-media [data-stop="row:media:cancel"]').click();
  await expect(line(page).locator(".status")).toHaveText("Move cancelled. Everything is still in this folder.");
  await expect(line(page).locator(".path")).toHaveText("D:\\Games\\Marvel Champions Media");
  expect(errors).toEqual([]);
});

test("the Title says a missing folder is missing; it downloads nothing, and is used again once it is back", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await installMediaShell(page, ["card-art", "music"]);
  await page.addInitScript(() => {
    (window as unknown as { __mediaShell: { folder: object } }).__mediaShell.folder = {
      root: "E:\\Marvel Champions Media",
      chosen: true,
      missing: true,
    };
    // A player whose next launch would fetch every part they chose.
    localStorage.setItem(
      "mc-media-setup",
      JSON.stringify({ finished: true, whySeen: true, parts: ["cards", "art", "music"], removed: [] }),
    );
  });
  // No update on offer, whatever GitHub's latest release is: its banner goes before this one.
  await page.route("https://api.github.com/**", (route) => route.abort());
  await openApp(page);
  const title = page.locator("mc-title-banner");
  await expect(title).toContainText("MEDIA FOLDER NOT FOUND");
  await title.locator('[data-stop="media-look"]').click();
  await expect(title).toContainText("MEDIA FOLDER NOT FOUND");
  await title.locator('[data-stop="media-folder"]').click();
  await expect(page.locator("mc-settings-media .notice")).toContainText("plug it in");
  await expect(page.locator("mc-settings-media .part")).toHaveCount(1);
  expect((await mediaShell(page)).installs).toEqual([]);
  await steerMediaShell(page, { folder: { root: "E:\\Marvel Champions Media", chosen: true, missing: false } });
  await button(page).click();
  await expect(page.locator("mc-settings-media [data-part=music]")).toBeVisible();
  await expect(page.locator("mc-settings-media .notice")).toHaveCount(0);
  await expect(title).toHaveCount(0);
  expect(errors).toEqual([]);
});
