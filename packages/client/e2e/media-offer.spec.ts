import { expect, test, type Page } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { installMediaShell, mediaShell, steerMediaShell } from "./media-shell.js";
import { openApp } from "./wave6-helpers-b.js";

/** The Title's banner for media the installed app could download (#1721, `view/media-offer.ts`). */

const banner = (page: Page) => page.locator("mc-title-banner");
const button = (page: Page, key: string) => banner(page).locator(`[data-stop="${key}"]`);

/** A player past the first launch, whose record says `record`; `shell` steers the simulated downloader from the start. */
async function openTitle(page: Page, installed: string[], record: object, metered = false): Promise<void> {
  await installMediaShell(page, installed);
  // No update on offer, whatever GitHub's latest release is: its banner goes before the media's.
  await page.route("https://api.github.com/**", (route) => route.abort());
  await page.addInitScript(
    ([kept, onMobileData]) => {
      (window as unknown as { __mediaShell: { metered: boolean } }).__mediaShell.metered = onMobileData;
      // Only at the first load: a reload keeps what the player answered.
      if (sessionStorage.getItem("seeded"))
        return localStorage.setItem("mc-media-setup", sessionStorage.getItem("kept")!);
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("mc-media-setup", kept);
    },
    [
      JSON.stringify({ finished: true, whySeen: true, parts: ["cards", "music"], removed: [], ...record }),
      metered,
    ] as const,
  );
  await openApp(page);
}

/** Loads the page again as the next launch would, with the record this one left. */
async function relaunch(page: Page): Promise<void> {
  await page.evaluate(() => sessionStorage.setItem("kept", localStorage.getItem("mc-media-setup")!));
  await openApp(page);
}

test("Title offers the art to a player whose first launch never had it, and downloads it", async ({ page }) => {
  const errors = trackPageErrors(page);
  await openTitle(page, ["card-art", "music"], {});
  await expect(banner(page)).toContainText("Hero, scenario and comic art");
  await steerMediaShell(page, { stepMs: 200 });
  await button(page, "media-download").click();
  await expect(banner(page)).toHaveCount(0);
  await expect(page.locator("mc-media-strip")).toBeVisible();
  const asked = (await mediaShell(page)).installs.flat();
  expect(asked).toContain("art-campaigns");
  expect(asked.every((name) => name.startsWith("art-"))).toBe(true);
  expect(errors).toEqual([]);
});

test("closing the offer is remembered at the next launch", async ({ page }) => {
  await openTitle(page, ["card-art", "music"], {});
  await expect(button(page, "media-download")).toBeVisible();
  await button(page, "update-dismiss").click();
  await expect(banner(page)).toHaveCount(0);
  // The answer itself: at the next launch the banner could still be on its way when nothing is found.
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("mc-media-setup")!).asked as string[]))
    .toContain("art");
  await relaunch(page);
  await expect.poll(async () => (await mediaShell(page)).calls).toContain("media_packs_state");
  await page.waitForTimeout(500);
  await expect(banner(page)).toHaveCount(0);
  expect((await mediaShell(page)).installs).toEqual([]);
});

test("on mobile data Title says an update's art waits for Wi-Fi, and downloads it when asked", async ({ page }) => {
  await openTitle(page, ["card-art", "music", "art-heroes"], { parts: ["cards", "art", "music"] }, true);
  await expect(banner(page)).toContainText("WAITING FOR WI-FI");
  await button(page, "media-now").click();
  await expect.poll(async () => Object.keys((await mediaShell(page)).installed)).toContain("art-campaigns");
  await expect(banner(page)).toHaveCount(0);
});

test("a download that stops says so on Title, and Try again finishes it", async ({ page }) => {
  await openTitle(page, ["card-art", "music"], {});
  await steerMediaShell(page, { fails: true });
  await button(page, "media-download").click();
  await expect(banner(page)).toContainText("DOWNLOAD STOPPED");
  await steerMediaShell(page, { fails: false });
  await button(page, "media-retry").click();
  await expect.poll(async () => Object.keys((await mediaShell(page)).installed)).toContain("art-campaigns");
  await expect(banner(page)).toHaveCount(0);
});
