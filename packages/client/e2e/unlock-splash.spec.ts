import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "./helpers.js";
import { clickStop, hasStop, installWave6Helpers, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * The unlock splash after a campaign's win (#1524): the Finale's "Show what I unlocked" plays it, Escape skips to its
 * end, and Continue opens the next box; a win whose splash was never seen plays it on the next Saga visit, once.
 * `UNLOCK_SPLASH_SHOTS=<dir>` saves a picture of the end state.
 */

const SHOTS = process.env.UNLOCK_SPLASH_SHOTS ?? "";

/** NeXt Evolution played to its win, with the unlocks read again: Age of Apocalypse is the next box. */
async function finishedNextEvol(page: Page): Promise<string> {
  return page.evaluate(async () => {
    const fixtures = (await import("/src/campaign/dev-fixtures.ts")) as {
      seedFinishedRun(service: unknown, campaignId: string): Promise<{ id: string; status: string }>;
    };
    const { refreshUnlocks } = (await import("/src/progression/progression.ts")) as {
      refreshUnlocks(): Promise<boolean>;
    };
    const service = (window as unknown as { __mcCampaign: { service: unknown } }).__mcCampaign.service;
    const record = await fixtures.seedFinishedRun(service, "next_evol");
    await refreshUnlocks();
    return record.id;
  });
}

/** Skips the animation where it plays (a test browser asking for reduced motion opens on the end state). */
async function skipToEnd(page: Page): Promise<void> {
  await expect
    .poll(
      async () => (await hasStop(page, "skip", "CampaignUnlocks")) || hasStop(page, "continue", "CampaignUnlocks"),
      {
        timeout: 20000,
      },
    )
    .toBe(true);
  if (await hasStop(page, "skip", "CampaignUnlocks")) await page.keyboard.press("Escape");
}

async function startScene(page: Page, key: string, data: object): Promise<void> {
  await page.evaluate(
    ({ key, data }) => {
      const game = (window as unknown as { __mcGame: any }).__mcGame;
      for (const scene of game.scene.getScenes(true))
        if (scene.sys.settings.key !== "MusicScene") game.scene.stop(scene.sys.settings.key);
      game.scene.start(key, data);
    },
    { key, data },
  );
}

test("the Finale's Show what I unlocked plays the splash; Escape skips it and Continue opens the next box", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "");
  const runId = await finishedNextEvol(page);
  await startScene(page, "CampaignFinale", { runId });
  await waitForScene(page, "CampaignFinale", 40000);
  await expect.poll(() => hasStop(page, "expert", "CampaignFinale"), { timeout: 20000 }).toBe(true);
  await clickStop(page, "primary", "CampaignFinale");
  await waitForScene(page, "CampaignUnlocks", 30000);
  await skipToEnd(page);
  await expect.poll(() => hasStop(page, "continue", "CampaignUnlocks"), { timeout: 10000 }).toBe(true);
  await expect(page.getByText(/Age of Apocalypse/i).first()).toBeVisible();
  await settle(page, { quietMs: 800, maxMs: 4000 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/splash-end.png` });
  await clickStop(page, "continue", "CampaignUnlocks");
  await expect
    .poll(() =>
      page.evaluate(() => {
        const game = (window as unknown as { __mcGame: any }).__mcGame;
        return ["CampaignRoster", "CampaignBalanced"].find((key) => game.scene.isActive(key)) ?? null;
      }),
    )
    .not.toBeNull();
  expect(errors).toEqual([]);
});

test("a win whose splash was never seen plays it on the next Saga visit, and only once", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "");
  await finishedNextEvol(page);
  await startScene(page, "CampaignSaga", {});
  await waitForScene(page, "CampaignUnlocks", 40000);
  await skipToEnd(page);
  await expect.poll(() => hasStop(page, "back", "CampaignUnlocks"), { timeout: 10000 }).toBe(true);
  await clickStop(page, "back", "CampaignUnlocks");
  await waitForScene(page, "CampaignSaga", 30000);
  await settle(page, { quietMs: 1500, maxMs: 5000 });
  expect(await page.evaluate(() => (window as any).__mcGame.scene.isActive("CampaignUnlocks"))).toBe(false);
  // The mark is saved, not only remembered by this page load: after a reload the Saga still plays nothing.
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("mc-unlock-splash-seen") ?? "null"));
  expect(stored?.seen).toContain("next_evol");
  await page.reload();
  await openApp(page, "");
  await startScene(page, "CampaignSaga", {});
  await waitForScene(page, "CampaignSaga", 30000);
  await settle(page, { quietMs: 1500, maxMs: 5000 });
  // Null rather than false when this page load has not fetched the splash's scene yet.
  expect(await page.evaluate(() => (window as any).__mcGame.scene.isActive("CampaignUnlocks"))).not.toBe(true);
  expect(errors).toEqual([]);
});
