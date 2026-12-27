import type { Page } from "@playwright/test";
import { clickFocus, settle, zoneRect } from "../../helpers.js";
import { declineMulligans, openApp, startGame, type Rect } from "../../wave6-helpers-b.js";

export const LAYOUT = "face-off";

/** A game at the first turn, opened on today's table, with this layout then picked in Table view as a player does. */
export async function openPicked(page: Page, scenarioId = "rhino"): Promise<void> {
  await openApp(page, "unlock=all");
  await startGame(page, { scenarioId, decks: ["core-spider-man-justice"], seed: 7 });
  await declineMulligans(page);
  await settle(page);
  await clickFocus(page, "tableView");
  await page.locator(`[data-stop="layout:${LAYOUT}"]`).click();
}

export async function closeTableView(page: Page): Promise<void> {
  await page.locator('[data-stop="done"]').click();
  await page.locator("mc-table-view-page").waitFor({ state: "detached" });
  await settle(page);
}

export async function rectOf(page: Page, zone: string): Promise<Rect> {
  const rect = await zoneRect(page, zone);
  if (!rect) throw new Error(`the table has no ${zone}`);
  return rect;
}
