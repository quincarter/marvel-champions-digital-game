import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { clickStop, trackErrors, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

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

test("the map's way to the Market reads the Market's page first", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await openApp(page, "screen=campaign-map&stop=afterIssue1", { landing: "CampaignRun" });
  await clickStop(page, "market", "CampaignRun");
  await waitForScene(page, "CampaignStory", 40_000);
  await atBeat(page, 0);
  await clickStop(page, "next", "CampaignStory");
  await atBeat(page, 1);
  await clickStop(page, "next", "CampaignStory");
  await waitForScene(page, "CampaignMarket", 60_000);
  expect(errors).toEqual([]);
});

test("with a store that will not write, a read page still does not send the player back", async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "mc-story-pages-seen") throw new DOMException("full", "QuotaExceededError");
      write.call(this, key, value);
    };
  });
  const errors = trackErrors(page);
  await openApp(page, "screen=campaign-briefing&campaign=shadowland", { landing: "CampaignStory" });
  await atBeat(page, 0);
  await clickStop(page, "next", "CampaignStory");
  await atBeat(page, 1);
  await clickStop(page, "next", "CampaignStory");
  await waitForScene(page, "CampaignBriefing", 40_000);
  await settle(page);
  await page.waitForTimeout(2000);
  expect(await activeScenes(page)).not.toContain("CampaignStory");
  expect(errors).toEqual([]);
});

test("on a phone, a swipe across the picture leaves it and a tap turns it", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a touch screen");
  test.setTimeout(90_000);
  const errors = trackErrors(page);
  await openApp(page, "screen=campaign-briefing&campaign=shadowland", { landing: "CampaignStory" });
  await atBeat(page, 0);
  await settle(page);

  // A real touch sequence: the lift at the end of a swipe is what must not turn the page (#227).
  const size = page.viewportSize()!;
  const y = size.height / 2;
  await drag(page, { x: size.width * 0.8, y }, { x: size.width * 0.2, y });
  await page.waitForTimeout(800);
  expect(await beat(page)).toBe(0);

  await drag(page, { x: size.width / 2, y }, { x: size.width / 2, y });
  await atBeat(page, 1);
  expect(errors).toEqual([]);
});

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  const steps = 6;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= steps; i++) {
    const at = { x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...at, id: 1 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
