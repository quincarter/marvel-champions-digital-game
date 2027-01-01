import { expect, test, type Page } from "@playwright/test";
import { pressKey, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/** Where everything a player can choose is drawn. */
const places = (page: Page): Promise<unknown[]> =>
  page.evaluate(() => {
    const board = (window as unknown as { __mcBoardDebug?: { allFocusRects(): unknown[] } }).__mcBoardDebug;
    return board?.allFocusRects() ?? [];
  });

/**
 * Settings' Performance test on a real table: it closes Settings and Pause, redraws every layout, and gives the player's
 * own table back. Its numbers decide how the game draws by default, so a redraw that stops happening inside the test
 * (and would read as 0 ms) has to show here.
 */
test("the performance test times every layout's redraw on the open table and puts the table back", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "one size is enough: the test draws the same way at every size");
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openApp(page, "screen=board&fixture=crowded", { landing: "Board" });
  await waitFor(async () => (await places(page)).length > 5 || null, "the table drawn", 20_000);
  // Its first draws are still without the fonts and pictures that set some sizes.
  await settle(page, { quietMs: 1000, maxMs: 15_000 });
  const before = await places(page);

  await pressKey(page, "Escape");
  await page.locator('#mc-ui [data-scene="PauseOverlay"] [data-stop="settings"]').click();
  await page.locator('#mc-ui [data-scene="SettingsOverlay"] [data-stop="tab:display"]').click();
  const row = page.locator('#mc-ui [data-scene="SettingsOverlay"] [data-stop="row:performance-test"]');
  await row.scrollIntoViewIfNeeded();
  await row.click();

  const result = page.locator('#mc-ui [data-scene="EndTurnConfirmOverlay"]');
  await expect(result).toContainText("Rebuild", { timeout: 90_000 });
  const text = await result.getByText(/Rebuild \d+ ms/).innerText();
  expect(text).toMatch(/\d+ Hz/);
  const rebuilds = [...text.matchAll(/Rebuild (\d+) ms/g)].map((found) => Number(found[1]));
  expect(rebuilds.length).toBeGreaterThan(1);
  for (const ms of rebuilds) expect(ms).toBeGreaterThan(0);
  await expect(page.locator('#mc-ui [data-scene="PauseOverlay"], #mc-ui [data-scene="SettingsOverlay"]')).toHaveCount(
    0,
  );

  await pressKey(page, "Escape");
  await expect(result).toHaveCount(0);
  await expect.poll(() => places(page)).toEqual(before);
  expect(errors).toEqual([]);
});
