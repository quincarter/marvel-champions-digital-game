/** The new tables' game log (#659) on a phone: a finger scrolls it without pressing anything, and a tap goes back. */
import { expect, test } from "@playwright/test";
import { findText, installPageHelpers, isSceneUp, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, hook, type Rect } from "../../wave6-helpers-b.js";
import { centre, expectOnScreen, finger } from "../shared.js";
import { openLog, playToThirdTurn, tableLog } from "../table-log.js";
import { keepLayout, LAYOUT } from "./helpers.js";

test("a swipe lifted over undo or a filter presses nothing, a tap does, upright and on its side", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await playToThirdTurn(page, LAYOUT);
  await openLog(page, true);
  const log = tableLog(page);
  const { swipe, tap } = await finger(page);
  const commands = () => gameFacts<number>(page, "(s) => s.commandTrail.length");
  const at = async (selector: string) => centre((await log.locator(selector).first().boundingBox())!);

  /** The middle of the picture nearest `y`. */
  const pictureBy = async (y: number) => {
    const all = (await log.locator("button.pic").all()).map(async (each) => centre((await each.boundingBox())!));
    return (await Promise.all(all)).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]!;
  };
  const latest = async () => {
    await log.evaluate((element) => (element as HTMLElement & { jumpToLatest(): void }).jumpToLatest());
    await settle(page);
  };

  const before = await commands();
  for (const size of [
    { width: 390, height: 844 },
    { width: 860, height: 360 },
  ]) {
    await page.setViewportSize(size);
    await settle(page);
    // Turned, it is still on the newest row.
    for (const selector of [".close", ".filter", ".undo"])
      expectOnScreen(page, (await log.locator(selector).first().boundingBox())!, selector);
    const undo = await at(".undo");
    await swipe({ x: undo.x, y: undo.y + 120 }, undo, 15);
    await latest();
    // From a button itself, a picture's in the middle of the list: the list goes with the finger, and it under it.
    const top = () => log.locator(".scroller").evaluate((scroller) => scroller.scrollTop);
    const from = await top();
    const held = await pictureBy(size.height / 2);
    await swipe(held, { x: held.x, y: held.y - 100 }, 15);
    await settle(page);
    expect(await top()).toBeGreaterThan(from);
    expect(await isSceneUp(page, "InspectOverlay")).toBe(false);
    await latest();
    const filter = await at('[data-stop="filter:cards"]');
    await swipe(filter, { x: filter.x, y: filter.y + 120 }, 15);
    await swipe({ x: filter.x, y: filter.y + 120 }, filter, 15);
    await settle(page);
    expect(await commands()).toBe(before);
    await expect(log.locator('[data-stop="filter:all"]')).toHaveAttribute("aria-pressed", "true");
    await tap(await at('[data-stop="filter:cards"]'));
    await expect(log.locator('[data-stop="filter:cards"]')).toHaveAttribute("aria-pressed", "true");
    await tap(await at('[data-stop="filter:all"]'));
    await expect(log.locator('[data-stop="filter:all"]')).toHaveAttribute("aria-pressed", "true");
  }

  await settle(page);
  await tap(await at(".undo"));
  await waitFor(async () => ((await commands()) < before ? true : null), "the move taken back");
  expect(errors).toEqual([]);
});

test("a decision that steps aside for the log keeps its question and its way back in sight", async ({ page }) => {
  test.setTimeout(150_000);
  await installPageHelpers(page);
  await keepLayout(page);
  await page.goto("/?screen=board&fixture=killer-instinct");
  const sheet = () =>
    waitFor(
      async () => (await findText(page, "Being turned up as a boost card ·", "ChoiceOverlay"))[0] ?? null,
      "the decision's sheet",
      120_000,
    );
  await sheet();
  await settle(page);
  await openLog(page, true);
  const back = await waitFor(
    () =>
      page.evaluate(() => {
        type Debug = { allRects(): [string, Rect | null][] };
        const debug = (window as unknown as { __mcChoiceDebug?: Debug }).__mcChoiceDebug;
        return debug?.allRects().find(([key]) => key === "peek-back")?.[1] ?? null;
      }),
    "the way back to the decision",
  );
  expectOnScreen(page, back, "the way back");
  const panel = (await tableLog(page).boundingBox())!;
  expect(back.y, "clear of the log").toBeGreaterThanOrEqual(panel.y + panel.height);
  const { x, y } = centre(back);
  await page.touchscreen.tap(x, y);
  await sheet();
  expect(await hook<boolean>(page, "__mcBoardDebug", "logOpen")).toBe(false);
});
