import { expect, test, type Page } from "@playwright/test";
import { clickFocus, focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { closeTableView, openPicked, rectOf } from "./helpers.js";

/** The hero's and the villain's own cards on their sides (#659): shown, tucked under the edge, or left out. */

interface CardAt {
  readonly mode: string;
  readonly rest: Rect;
  readonly edge: Rect | null;
}

const cards = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { characterCards(): CardAt[] } }).__mcBoardDebug.characterCards(),
  );

const pick = async (page: Page, stop: string) => {
  await clickFocus(page, "tableView");
  await page.locator(`[data-stop$="${stop}"]`).click();
  await closeTableView(page);
};

test("Table view shows, tucks and hides the hero's and the villain's cards", async ({ page }) => {
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await openPicked(page);
  await expect(page.locator('[data-stop$="cards-shown"]')).toBeVisible();
  await closeTableView(page);

  await waitFor(async () => ((await cards(page)).length === 2 ? true : null), "both cards on their sides");
  expect((await cards(page)).map((card) => card.mode)).toEqual(["shown", "shown"]);

  await pick(page, "cards-tucked");
  await settle(page);
  const tucked = await cards(page);
  expect(tucked.map((card) => card.mode)).toEqual(["tucked", "tucked"]);
  const [mine, theirs] = [await rectOf(page, "myPiles"), await rectOf(page, "encounter")];
  for (const { rest } of tucked)
    for (const pile of [mine, theirs])
      expect(rest.x + rest.width <= pile.x || rest.x >= pile.x + pile.width, "no pile under a card's edge").toBe(true);

  await pick(page, "cards-hidden");
  await settle(page);
  expect(await cards(page)).toEqual([]);

  // Only this layout has the choice.
  await clickFocus(page, "tableView");
  await page.locator('[data-stop="layout:classic"]').click();
  await expect(page.locator('[data-stop$="cards-shown"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the hero's attack is dragged from the edge of a tucked card, as from the side it lies under", async ({
  page,
}) => {
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await openPicked(page);
  await page.locator('[data-stop$="cards-tucked"]').click();
  await closeTableView(page);
  await clickFocus(page, "basic:changeForm");
  await settle(page);
  const edge = (await cards(page)).map((card) => card.edge!).sort((a, b) => a.x - b.x)[0]!;
  const at = { x: edge.x + edge.width - 3, y: edge.y + edge.height / 2 };
  const { hero, villain } = await gameFacts<{ hero: string; villain: string }>(
    page,
    "(s) => ({ hero: s.game.players[0].identity.instanceId, villain: s.game.activeVillainId })",
  );
  const to = (await focusRect(page, `card:${villain}`))!;
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 14, at.y - 8);
  await page.mouse.move(at.x + 26, at.y - 20);
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2);
  const aim = () =>
    page.evaluate(() =>
      (
        window as unknown as { __mcBoardDebug: { dragAim(): { source?: string; over?: string } | null } }
      ).__mcBoardDebug.dragAim(),
    );
  await expect.poll(aim).toMatchObject({ source: hero, over: villain });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(errors).toEqual([]);
});
