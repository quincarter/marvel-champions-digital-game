import { expect, type Page } from "@playwright/test";
import { settle } from "../helpers.js";
import { installWave6Helpers, visibleTexts } from "../wave6-helpers-a.js";
import { openApp } from "../wave6-helpers-b.js";
import { boardUp, press, startDevGame, waitForBoardText } from "../x-men-helpers.js";
import { swipeOnto } from "./collapsed-choice.js";
import { keepLayoutIn } from "./layout-helpers.js";

interface Debug {
  readonly costCounters: (max: number) => boolean;
  readonly costStepValue: () => number | null;
}

/** The number the open question holds. */
const held = (page: Page): Promise<number | null> =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug: Debug }).__mcBoardDebug.costStepValue());

/**
 * "Remove how many?" of 30 counters. The question is Power Man's own, widened by a dev hook, since no official card's
 * cost offers that many; so Confirm is left to the unit tests.
 */
async function askThirty(page: Page, layout: string): Promise<void> {
  await keepLayoutIn(page, layout);
  await installWave6Helpers(page);
  await openApp(page);
  await startDevGame(page, "startPowerManChiDevGame");
  await boardUp(page);
  const asked = await page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: Debug }).__mcBoardDebug.costCounters(30),
  );
  expect(asked, "the question is open").toBe(true);
  await waitForBoardText(page, /^Remove how many chi counters\?$/i, "the how-many question");
  await settle(page, { quietMs: 400, maxMs: 3000 });
  expect(await held(page)).toBe(1);
}

/** The question's button. It sits at the foot of the screen: a count elsewhere on the table can read "20" too. */
async function button(page: Page, label: string): Promise<{ readonly x: number; readonly y: number }> {
  const found = (await visibleTexts(page)).filter((t) => t.scene === "Board" && t.text === label);
  expect(found.length, `"${label}" is offered`).toBeGreaterThan(0);
  return found.sort((a, b) => b.y - a.y)[0]!;
}

/** A finger that swipes the cards over the question and lifts on a quick number picks nothing (#227's rule). */
export async function swipePicksNoNumber(page: Page, layout: string): Promise<void> {
  await askThirty(page, layout);
  const twenty = await button(page, "20");
  await swipeOnto(page, { x: twenty.x, y: twenty.y, width: 0, height: 0 });
  expect(await held(page)).toBe(1);
}

/** Of 30 counters, 21 in two presses: a quick number, then + (#1821). */
export async function pickTwentyOne(page: Page, phone: boolean, layout: string): Promise<void> {
  await askThirty(page, layout);
  const twenty = await button(page, "20");
  await press(page, phone, twenty.x, twenty.y);
  await expect.poll(() => held(page)).toBe(20);
  const more = await button(page, "+");
  await press(page, phone, more.x, more.y);
  await expect.poll(() => held(page)).toBe(21);
}
