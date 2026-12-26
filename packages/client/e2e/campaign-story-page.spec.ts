import { expect, test, type Page } from "@playwright/test";
import { activeScenes, openApp, settle, waitFor } from "./helpers.js";
import { clickStop, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * Story pages (#1682): Shadowland's full-page picture stands before issue #1. Next turns it, Continue lands on the
 * Briefing, and the same run never shows it again. The other campaign specs switch the pages off
 * (`installWave6Helpers`); this one does not install that.
 */

const beat = (page: Page): Promise<number | null> =>
  page.evaluate(() => {
    const story = (window as unknown as { __mcCampaignStoryDebug?: { beat(): number; drawn(): boolean } })
      .__mcCampaignStoryDebug;
    return story?.drawn() ? story.beat() : null;
  });

const atBeat = (page: Page, wanted: number): Promise<unknown> =>
  waitFor(async () => ((await beat(page)) === wanted ? true : null), `story beat ${wanted}`, 30_000);

test("a story page shows before its mission, leads on to the Briefing, and does not come back", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  await openApp(page, "screen=campaign-briefing&campaign=shadowland", { landing: "CampaignStory" });
  await atBeat(page, 0);
  await clickStop(page, "next", "CampaignStory");
  await atBeat(page, 1);
  await clickStop(page, "next", "CampaignStory");
  await waitForScene(page, "CampaignBriefing", 40_000);
  await settle(page);

  const runId = await page.evaluate(
    () => Object.keys(JSON.parse(localStorage.getItem("mc-story-pages-seen") ?? "{}") as object)[0],
  );
  expect(runId, "the run remembers its page").toBeTruthy();
  await page.evaluate((id) => {
    const game = (window as unknown as { __mcGame: any }).__mcGame;
    for (const active of game.scene.getScenes(true))
      if (active.sys.settings.key !== "MusicScene") game.scene.stop(active.sys.settings.key);
    game.scene.start("CampaignBriefing", { runId: id });
  }, runId);
  await waitForScene(page, "CampaignBriefing", 40_000);
  await settle(page);
  expect(await activeScenes(page)).not.toContain("CampaignStory");
  expect(errors).toEqual([]);
});
