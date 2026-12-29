import type { Page } from "@playwright/test";
import { clickFocus, hasText, isSceneUp, settle } from "../../helpers.js";
import { answerChoice, declineMulligans, openApp, startGame } from "../../wave6-helpers-b.js";
import { keepLayoutIn } from "../layout-helpers.js";

export { focusedKey, rectOf, unreached } from "../layout-helpers.js";

export const LAYOUT = "face-off";

/** The page opens with this layout already chosen in Settings. */
export const keepLayout = (page: Page) => keepLayoutIn(page, LAYOUT);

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

/** Where the words are drawn on the table, wherever they are nested; null when out of sight. */
export const drawn = (page: Page, words: string) =>
  page.evaluate((wanted) => {
    type Drawn = {
      type: string;
      text?: string;
      visible: boolean;
      list?: Drawn[];
      getBounds?: () => { x: number; y: number; width: number; height: number };
    };
    const find = (list: Drawn[]): Drawn | undefined => {
      for (const each of list) {
        if (!each.visible) continue;
        if (each.type === "Text" && each.text?.replace(/\s+/g, " ").toLowerCase() === wanted.toLowerCase()) return each;
        const inside = each.list && find(each.list);
        if (inside) return inside;
      }
      return undefined;
    };
    const at = find(window.__mcGame!.scene.getScene("Board").children.list as never)?.getBounds?.();
    return at ? { x: at.x, y: at.y, width: at.width, height: at.height } : null;
  }, words);
