import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressEndTurn, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { answerChoiceSheet } from "../../wave6-helpers-a.js";
import { teamUpGone } from "../layout-helpers.js";
import { click, manualPhase, rect } from "../villain-helpers.js";
import { keepLayout } from "./helpers.js";

/** Nothing comes up over what has to be read or pressed (issue #659). */

const FULL = "screen=board&unlock=all&fixture=play-area-full&enemies=1";

async function open(page: Page): Promise<void> {
  await openApp(page, FULL, { landing: "Board" });
  await teamUpGone(page);
  await settle(page);
}

test("ANSWER in the villain phase never shows the choice sheet over it for a frame", async ({ page }) => {
  const errors = trackPageErrors(page);
  await manualPhase(page, "face-off");
  await open(page);
  await pressEndTurn(page);
  // The turn's own questions come first, on the choice sheet with no villain phase behind it.
  await waitFor(async () => {
    if (await rect(page, "startRect")) return true;
    const up = await activeScenes(page);
    if (up.includes("ChoiceOverlay") && !up.includes("VillainPhaseOverlay")) await answerChoiceSheet(page);
    return null;
  }, "the villain phase");
  await click(page, "startRect");
  await waitFor(async () => {
    const asked = await gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
    if (asked === "chooseMinionToActivate" && (await rect(page, "answerRect"))) return true;
    for (const name of ["answerRect", "nextRect", "flipRect", "resolveRect"])
      if (await rect(page, name)) return void (await click(page, name));
    return null;
  }, "the minion order question");
  await page.evaluate(() => {
    const scope = window as unknown as { __mcGame: any; __sheetOver: number };
    scope.__sheetOver = 0;
    scope.__mcGame.events.on("postrender", () => {
      const { scene } = scope.__mcGame;
      const sheet = scene.getScene("ChoiceOverlay").sys;
      const above = scene.getIndex("ChoiceOverlay") > scene.getIndex("VillainPhaseOverlay");
      if (sheet.isActive() && sheet.settings.visible && above) scope.__sheetOver += 1;
    });
  });
  await click(page, "answerRect");
  await settle(page);
  expect(await page.evaluate(() => (window as unknown as { __sheetOver: number }).__sheetOver)).toBe(0);
  expect(errors).toEqual([]);
});
