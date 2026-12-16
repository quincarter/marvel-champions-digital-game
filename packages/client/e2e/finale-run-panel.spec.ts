import { expect, test, type Page } from "@playwright/test";
import { trackPageErrors } from "./helpers.js";
import { installWave6Helpers, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The Finale's run panel (#1525): a finished run's Finale shows what the run took (its issues won and lost) and, once the
 * progress worker has measured it, the champion points and the achievements the run earned.
 */

/** Rise of Red Skull played to its win: the run's first campaign win, so it earns points and The Whole Saga. */
async function finishedTrors(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const fixtures = (await import("/src/campaign/dev-fixtures.ts")) as {
      seedFinishedRun(service: unknown, campaignId: string): Promise<{ id: string }>;
    };
    const service = (window as unknown as { __mcCampaign: { service: unknown } }).__mcCampaign.service;
    return (await fixtures.seedFinishedRun(service, "trors")).id;
  });
}

for (const size of [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 375, height: 667 },
  { name: "tablet", width: 1024, height: 768 },
]) {
  test(`the Finale shows the run's panel with its points and achievements (${size.name})`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: size.width, height: size.height });
    await installWave6Helpers(page);
    await openApp(page, "");
    const runId = await finishedTrors(page);
    await page.evaluate((id) => {
      const game = (window as unknown as { __mcGame: any }).__mcGame;
      for (const scene of game.scene.getScenes(true))
        if (scene.sys.settings.key !== "MusicScene") game.scene.stop(scene.sys.settings.key);
      game.scene.start("CampaignFinale", { runId: id });
    }, runId);
    await waitForScene(page, "CampaignFinale", 40000);
    const panel = page.locator("mc-finale-run");
    await expect(panel.getByText("Your run")).toBeAttached({ timeout: 20000 });
    await expect(panel.getByText("Issues won")).toBeAttached();
    await expect(panel.getByText("Champion points")).toBeAttached({ timeout: 20000 });
    await expect(panel.getByText(/The Whole Saga/)).toBeAttached();
    if (size.name === "desktop") {
      // It fills the copy column's top, and the buttons stay on screen under it.
      await expect(panel).toBeInViewport();
      await expect(page.getByText(/Show what I unlocked/i).first()).toBeInViewport();
    }
    if (size.name === "tablet") {
      // The panel scrolls inside itself there, and the page keys move it, so its achievements need no mouse.
      await expect(panel).toHaveAttribute("more", "", { timeout: 10000 });
      await page.keyboard.press("PageDown");
      await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    }
    expect(errors).toEqual([]);
  });
}
