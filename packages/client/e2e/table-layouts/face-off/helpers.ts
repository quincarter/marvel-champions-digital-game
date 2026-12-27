import type { Page } from "@playwright/test";
import { clickFocus, hasText, isSceneUp, settle, zoneRect } from "../../helpers.js";
import { answerChoice, declineMulligans, openApp, startGame, type Rect } from "../../wave6-helpers-b.js";

export const LAYOUT = "face-off";

/** The page opens with this layout already chosen in Settings. */
export const keepLayout = (page: Page) =>
  page.addInitScript((tableLayout) => {
    const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...settings, tableLayout }));
  }, LAYOUT);

/** A game at the first turn, opened on today's table, with this layout then picked in Table view as a player does. */
export async function openPicked(page: Page, scenarioId = "rhino"): Promise<void> {
  await openApp(page, "unlock=all");
  await startGame(page, { scenarioId, decks: ["core-spider-man-justice"], seed: 7 });
  // A scenario's own setup question comes before the mulligan.
  while ((await isSceneUp(page, "ChoiceOverlay")) && !(await hasText(page, "Mulligan", "ChoiceOverlay")))
    await answerChoice(page);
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

/** The key of the stop with the focus ring. */
export const focusedKey = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey() ?? "",
  );

/** The stops no run of D-pad presses reaches from the first card in hand. */
export const unreached = (page: Page) =>
  page.evaluate(async () => {
    const { spatialStep } = (await import("/src/view/spatial-nav.ts" as string)) as {
      spatialStep: (keys: string[], rectOf: (key: string) => unknown, from: string, direction: string) => string | null;
    };
    const debug = (
      window as unknown as { __mcBoardDebug: { allFocusRects(): [string, unknown][]; focusedKey(): string } }
    ).__mcBoardDebug;
    const rects = new Map(debug.allFocusRects());
    const reached = new Set([debug.focusedKey()]);
    for (const key of reached)
      for (const direction of ["left", "right", "up", "down"]) {
        const next = spatialStep([...rects.keys()], (stop) => rects.get(stop), key, direction);
        if (next) reached.add(next);
      }
    return [...rects.keys()].filter((key) => !reached.has(key));
  });
