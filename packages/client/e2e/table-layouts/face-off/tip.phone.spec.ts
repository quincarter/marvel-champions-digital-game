/** A guide tip on a phone (#659): one line over the title row, off every card, until it is opened. */
import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { continueRect } from "../../overlay-helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre } from "../shared.js";
import { keepLayout } from "./helpers.js";

test("a tip waits on the title row and opens with a tap", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "screen=board&fixture=tips", { landing: "Board", quiet: false });
  const tap = async (rect: Rect) => {
    const at = centre(rect);
    await page.touchscreen.tap(at.x, at.y);
    await settle(page);
  };
  const controls = () =>
    page.evaluate(
      () =>
        (
          window as unknown as { __mcBoardDebug: { tipRects(): { focusables: Rect[] } | null } }
        ).__mcBoardDebug.tipRects()?.focusables ?? null,
    );
  // The game opens on the first villain phase's recap; one harmless action after it raises the tip.
  const flip = await waitFor(async () => {
    const close = await continueRect(page);
    if (close) await tap(close);
    return close ? null : focusRect(page, "basic:changeForm");
  }, "the player's turn");
  await tap(flip!);
  const folded = (await waitFor(controls, "the tip"))!;
  expect(folded).toHaveLength(2);
  const menu = (await focusRect(page, "tableView"))!;
  for (const rect of folded) {
    expect(rect.y + rect.height, "on the title row").toBeLessThanOrEqual(40);
    expect(rect.x + rect.width, "short of its buttons").toBeLessThanOrEqual(menu.x);
  }
  await tap(folded[0]!);
  // Its ×, "Turn tips off" and "Got it".
  const opened = (await waitFor(async () => {
    const rects = await controls();
    return rects?.length === 3 ? rects : null;
  }, "the tip in full"))!;
  await tap(opened[2]!);
  expect(await controls(), "gone").toBeNull();
  expect(errors).toEqual([]);
});
