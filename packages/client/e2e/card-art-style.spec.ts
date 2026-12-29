import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Card art style (issue #1539): Settings ▸ Cards ▸ Card art style switches the cards of the Core Set and waves 1 and 2
 * between the official scans and bluefireF5ran's version 2 style ones (`bundles/cards-v2/<code>.png`). Official is the
 * default.
 */

const V2_SCAN = /\/card-art(?:-[a-z]{2})?\/bundles\/cards-v2\/01\d{3}[a-z]?\.png/;

const storedCoreArt = (page: Page): Promise<string | undefined> =>
  page.evaluate(() => {
    const raw = localStorage.getItem("mc-settings");
    return raw ? (JSON.parse(raw) as { coreArt?: string }).coreArt : undefined;
  });

/** Every card-art URL the page asks for from now on. */
function trackArt(page: Page): string[] {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/card-art")) asked.push(request.url());
  });
  return asked;
}

test("a new player sees the official scans", async ({ page }) => {
  const asked = trackArt(page);
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await expect
    .poll(() => asked.some((url) => /\/bundles\/cards\/01\d{3}[a-z]?\.png/.test(url)), { timeout: 30000 })
    .toBe(true);
  await settle(page);
  expect(asked.filter((url) => V2_SCAN.test(url))).toEqual([]);
});

test("a saved Version 2 style draws the Core Set cards from the V2 scans", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mc-settings", JSON.stringify({ version: 1, coreArt: "v2" })));
  const drawn = page.waitForRequest(V2_SCAN, { timeout: 60000 });
  await openApp(page, "screen=board&seed=79874", { landing: "Board" });
  await drawn;
});

test("Version 2 style covers the wave 1 and 2 boxes too", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mc-settings", JSON.stringify({ version: 1, coreArt: "v2" })));
  const drawn = [/04\d{3}[a-z]?/, /10\d{3}[a-z]?/].map((code) =>
    page.waitForRequest(new RegExp(`/bundles/cards-v2/${code.source}\\.png`), { timeout: 60000 }),
  );
  await openApp(page, "screen=board&scenario=crossbones&deck=hawkeye-leadership&seed=5", { landing: "Board" });
  await Promise.all(drawn);
});

test("picking Version 2 style in Settings saves it and the table behind redraws in it", async ({ page }, info) => {
  const errors = trackPageErrors(page);
  await openApp(page, "screen=settings", { landing: "SettingsOverlay" });
  const settings = page.locator('#mc-ui [data-scene="SettingsOverlay"] mc-settings-page');
  await expect(settings).toBeVisible();
  await settings.getByText("Cards", { exact: true }).first().click();

  const option = settings.locator('[data-stop="row:core-art:v2"]');
  await option.evaluate((element) => element.scrollIntoView({ block: "center" }));
  await expect(option).toBeVisible();
  const drawn = page.waitForRequest(V2_SCAN, { timeout: 30000 });
  const box = (await option.boundingBox())!;
  if (info.project.name === "phone") await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  else await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

  await expect.poll(() => storedCoreArt(page), { timeout: 5000 }).toBe("v2");
  await drawn;
  expect(errors).toEqual([]);
});
