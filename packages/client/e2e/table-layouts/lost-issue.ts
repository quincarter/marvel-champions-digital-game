import { expect, type Page } from "@playwright/test";
import { activeScenes, waitFor } from "../helpers.js";
import { clickStop, installWave6Helpers, routeStops, trackErrors } from "../wave6-helpers-a.js";
import { openApp } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";

/**
 * Losing a campaign issue on a new table (#659): the table tears open where it stands, the loss is in the log at once,
 * and the ways on lead straight to their screens. The Classic table still goes to Game over.
 */

export const LOST = "CampaignLostOverlay";

export async function openBattle(
  page: Page,
  tableLayout: string,
  view: "Board" | "SetupDeal" = "Board",
): Promise<void> {
  await keepLayoutIn(page, tableLayout);
  await installWave6Helpers(page);
  await openApp(
    page,
    `screen=campaign-battle&campaign=gmw&stop=afterIssue1${view === "SetupDeal" ? "&view=setup" : ""}`,
    {
      landing: view,
    },
  );
}

export async function lose(page: Page, tableLayout: string): Promise<void> {
  await openBattle(page, tableLayout);
  await page.evaluate(async () => {
    const { appSession } = await import("/src/session.ts" as string);
    const { store } = appSession();
    await store.dispatch({ type: "concede", playerId: store.state.game.firstPlayerId });
  });
}

/** How each attempt in the campaign's log ended. */
export const outcomes = (page: Page): Promise<string[]> =>
  page.evaluate(async () => {
    const { campaignService } = await import("/src/session.ts" as string);
    const [run] = await campaignService().storage.list();
    return (await campaignService().load(run.id)).history.map((entry: { outcome: string }) => entry.outcome);
  });

export const ways = async (page: Page): Promise<string[]> =>
  ((await routeStops(page, LOST))?.stops ?? []).map((s) => s.key);

/** Takes a way on. The page takes no press for its first half second. */
export async function take(page: Page, way: string): Promise<void> {
  await page.waitForTimeout(800);
  await clickStop(page, way, LOST);
}

/** The table tears open, the loss is logged once, and the first way on leads to the Briefing. */
export async function tearsOpen(page: Page, tableLayout: string): Promise<void> {
  const errors = trackErrors(page);
  await lose(page, tableLayout);
  await expect
    .poll(() => ways(page), { timeout: 30_000 })
    .toEqual(["again", "edit-decks", "map", "same-hands", "result"]);
  const lost = page.locator("mc-lost-issue");
  await expect(lost).toContainText("Issue #2");
  await expect(lost).toContainText("The Collector");
  // The table is still there under it, with nothing else over it.
  expect(await activeScenes(page)).toEqual(expect.arrayContaining(["Board", LOST]));
  expect((await activeScenes(page)).filter((key) => /GameOver|Choice|TeamUp/.test(key))).toEqual([]);
  expect((await outcomes(page)).filter((outcome) => outcome === "lost")).toHaveLength(1);
  await take(page, "again");
  // The Briefing, or the Market it sends a run on to that has not shopped yet.
  await waitFor(
    async () => (await activeScenes(page)).some((key) => /^Campaign(Briefing|Market)/.test(key)) || null,
    "the lost issue's Briefing",
    40_000,
  );
  await expect(lost).toHaveCount(0);
  expect(errors).toEqual([]);
}
