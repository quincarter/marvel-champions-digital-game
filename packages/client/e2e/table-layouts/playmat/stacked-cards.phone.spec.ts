import { expect, test, type Page } from "@playwright/test";
import { clickFocus, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { stops } from "../shared.js";
import { keepLayout, laidOut } from "./helpers.js";

/**
 * Table view's Stacked cards (#659): on a phone, where a stack's front card is a cut of its art, the player asks for
 * the full card and gets it with every other card still beside it, and has the art back again.
 */

const panel = (page: Page) => page.locator("mc-table-view-page");

async function upgrades(page: Page): Promise<{ readonly front: Rect; readonly stack: readonly Rect[] }> {
  const ids = await gameFacts<string[]>(
    page,
    "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'upgrade')",
  );
  const cards = (await stops(page)).filter(([key]) => ids.some((id) => key === `card:${id}`)).map(([, rect]) => rect);
  // One lies on another card, under its badge.
  const stack = cards.filter(({ height }) => height < 75).sort((a, b) => a.x - b.x);
  return { front: stack.reduce((a, b) => (b.width > a.width ? b : a)), stack };
}

const shape = ({ width, height }: Rect) => width / height;

test("the front of a closed stack is the full card or its art, as Table view says", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const start = await upgrades(page);
  expect(shape(start.front), "its art, wider than a card").toBeGreaterThan(1);

  const pick = async (choice: string) => {
    await clickFocus(page, "tableView");
    await panel(page).locator(`[data-stop="option:stacks-${choice}"]`).tap();
    await panel(page).locator('[data-stop="done"]').tap();
    await panel(page).waitFor({ state: "detached" });
    await settle(page);
  };
  await pick("card");
  const whole = await waitFor(async () => {
    const now = await upgrades(page);
    return shape(now.front) < 0.8 ? now : null;
  }, "the full card in front");
  expect(shape(whole.front)).toBeCloseTo(5 / 7, 1);
  expect(whole.stack).toHaveLength(start.stack.length);
  whole.stack.forEach(({ x, width }, index) => {
    expect(width, "enough of each to press").toBeGreaterThan(10);
    const next = whole.stack[index + 1];
    if (next) expect(x + width, "none covers another").toBeLessThanOrEqual(next.x + 1);
  });

  await pick("art");
  await waitFor(async () => (shape((await upgrades(page)).front) > 1 ? true : null), "its art in front");
  expect(errors).toEqual([]);
});
