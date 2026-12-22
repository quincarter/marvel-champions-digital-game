import { expect, test, type Page } from "@playwright/test";
import manifest from "../../../assets/manifest.json" with { type: "json" };
import { trackPageErrors } from "./helpers.js";
import { installMediaShell, mediaShell, steerMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/** Settings > Downloaded media > Add from a file (#1621): installs the packs of an all-media file, with no network. */

const line = (page: Page) => page.locator("mc-settings-media [data-part=file]");
const sumsOf = (names: readonly string[]): string[] =>
  (manifest.bundles as { name: string; sha256?: string }[])
    .filter((b) => names.includes(b.name))
    .map((b) => b.sha256 ?? "");

test("Add from a file installs what is missing from the file, and says when a file is no use", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installMediaShell(page, ["card-art", "music-title"]);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  await page.getByText("More", { exact: true }).first().click();
  const add = line(page).locator('[data-stop="row:media:file"]');
  await add.scrollIntoViewIfNeeded();
  await expect(line(page).locator('[data-stop="row:media:file:link"]')).toBeVisible();

  // The dialog closed: nothing said, nothing started.
  await add.click();
  await expect(line(page).locator(".status")).toHaveCount(0);
  await steerMediaShell(page, { file: ["ff".repeat(32)] });
  await add.click();
  await expect(line(page).locator(".status")).toContainText("nothing for this version");

  await steerMediaShell(page, { file: sumsOf(["music-title", "music-packs", "music-outcomes"]), stepMs: 200 });
  await add.click();
  await expect(line(page).locator(".status")).toHaveText("Adding the file…");
  await expect(line(page).locator(".status")).toHaveText("Added. Everything new in that file is installed.");
  const shell = await mediaShell(page);
  expect(shell.installs.map((names) => [...names].sort())).toEqual([["music-outcomes", "music-packs"]]);
  expect(shell.fromFile).toEqual([true]);
  expect(errors).toEqual([]);
});
