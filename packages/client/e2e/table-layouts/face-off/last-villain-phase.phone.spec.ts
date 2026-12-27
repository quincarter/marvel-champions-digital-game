/** The last villain phase on a phone (#659): opened again from the log and from the menu, with no tab on the table's edge. */
import { expect, test } from "@playwright/test";
import { focusRect, isSceneUp, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { continueRect, reachVillainRecap } from "../../overlay-helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre } from "../shared.js";
import { keepLayout } from "./helpers.js";

test("the last villain phase opens from the log and from the menu", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=attackers", { landing: "Board" });
  await settle(page);
  const recapUp = () => isSceneUp(page, "VillainPhaseOverlay");
  const tap = async (rect: Rect) => {
    const at = centre(rect);
    await page.touchscreen.tap(at.x, at.y);
    await settle(page);
  };
  const shutRecap = async () => {
    await tap((await waitFor(() => continueRect(page), "the recap's Close"))!);
    await waitFor(async () => !(await recapUp()), "the table again");
    await settle(page);
  };
  await reachVillainRecap(page, true);
  await shutRecap();
  expect(await focusRect(page, "villain-review"), "no tab on the table's edge").toBeNull();

  const logLine = await page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { logTickerRect(): Rect } }).__mcBoardDebug.logTickerRect(),
  );
  await tap(logLine);
  await page.getByRole("button", { name: /villain phase/i }).tap();
  await waitFor(recapUp, "the recap from the log");
  await settle(page);
  await shutRecap();

  await page.touchscreen.tap(355, 20);
  await waitFor(() => isSceneUp(page, "PauseOverlay"), "the menu");
  await settle(page);
  await page.getByRole("button", { name: "Last villain phase" }).tap();
  await waitFor(recapUp, "the recap from the menu");
  expect(await isSceneUp(page, "PauseOverlay"), "the menu made way").toBe(false);
  expect(errors).toEqual([]);
});
