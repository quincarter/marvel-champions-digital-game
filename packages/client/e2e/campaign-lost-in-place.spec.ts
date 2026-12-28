import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText } from "./helpers.js";
import { keepLayoutIn } from "./table-layouts/layout-helpers.js";
import { clickStop, installWave6Helpers, routeStops, trackErrors, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Losing a campaign issue on a new table (#659): the table tears open where it stands, the loss is in the log at once,
 * and the ways on lead straight to their screens. The Classic table still goes to Game over.
 */

const LOST = "CampaignLostOverlay";

async function lose(page: Page, tableLayout: string): Promise<void> {
  await keepLayoutIn(page, tableLayout);
  await installWave6Helpers(page);
  await openApp(page, "screen=campaign-battle&campaign=gmw&stop=afterIssue1", { landing: "Board" });
  await page.evaluate(async () => {
    const { appSession } = await import("/src/session.ts" as string);
    const { store } = appSession();
    await store.dispatch({ type: "concede", playerId: store.state.game.firstPlayerId });
  });
}

/** How each attempt in the campaign's log ended. */
const outcomes = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const { campaignService } = await import("/src/session.ts" as string);
    const [run] = await campaignService().list();
    return (await campaignService().load(run.id)).history.map((entry: { outcome: string }) => entry.outcome);
  });

const ways = async (page: Page): Promise<string[]> => ((await routeStops(page, LOST))?.stops ?? []).map((s) => s.key);

test("a lost issue tears the Playmat open, is logged once, and leads to its Briefing", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await lose(page, "playmat");
  await expect
    .poll(() => ways(page), { timeout: 30_000 })
    .toEqual(["again", "edit-decks", "map", "same-hands", "result"]);
  const lost = page.locator("mc-lost-issue");
  await expect(lost).toContainText(/rewind issue #2/i);
  await expect(lost).toContainText("The Collector");
  // The table is still there under it, with nothing else over it.
  expect(await activeScenes(page)).toEqual(expect.arrayContaining(["Board", LOST]));
  expect((await activeScenes(page)).filter((key) => /GameOver|Choice|TeamUp/.test(key))).toEqual([]);
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  await clickStop(page, "again", LOST);
  await waitForScene(page, "CampaignBriefing", 40_000);
  await expect(lost).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("from Face-off's lost issue the result opens, and Continue goes on to the logged Rewind", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await lose(page, "face-off");
  await expect.poll(() => ways(page), { timeout: 30_000 }).toContain("result");
  await clickStop(page, "result", LOST);
  await waitForScene(page, "GameOver", 40_000);
  await clickText(page, "Continue the campaign", { sceneKey: "GameOver" });
  await waitForScene(page, "CampaignRewind", 40_000);
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  expect(errors).toEqual([]);
});

test("the Classic table still goes to Game over, with the loss not yet logged", async ({ page }) => {
  test.setTimeout(120_000);
  await lose(page, "classic");
  await waitForScene(page, "GameOver", 40_000);
  expect(await outcomes(page)).not.toContain("lost");
});
