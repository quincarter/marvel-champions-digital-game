import { expect, test, type Page } from "@playwright/test";
import { focusRect, isSceneUp, waitFor, zoneRect } from "../../helpers.js";
import { findVisibleText, gameFacts, openApp } from "../../wave6-helpers-b.js";
import { centre, keepLayout, newGame } from "./helpers.js";

/** Hela's captive Odin is a card of his own by the schemes, never one of the minions (#659). */

async function odinByTheSchemes(page: Page): Promise<void> {
  await keepLayout(page);
  await openApp(page, "unlock=all");
  await newGame(page, "hela");
  // Held on the main scheme, he is in nobody's area.
  const odin = await gameFacts<string>(
    page,
    "(s) => Object.keys(s.game.instances).find((id) => s.game.instances[id].cardId === '21139a')",
  );
  const tile = await waitFor(() => focusRect(page, `card:${odin}`), "Odin's tile");

  const schemes = (await zoneRect(page, "threat"))!;
  expect(centre(tile).x).toBeGreaterThanOrEqual(schemes.x);
  expect(centre(tile).x).toBeLessThanOrEqual(schemes.x + schemes.width);
  expect(centre(tile).y).toBeGreaterThanOrEqual(schemes.y);
  expect(centre(tile).y).toBeLessThanOrEqual(schemes.y + schemes.height);

  // The heading over the minions, where there is one, counts Garm and not him.
  for (const { text } of await findVisibleText(page, "minion")) expect(text).toMatch(/^1 minion\b/i);

  const press = test.info().title.includes("finger")
    ? page.touchscreen.tap(centre(tile).x, centre(tile).y)
    : page.mouse.click(centre(tile).x, centre(tile).y);
  await press;
  await waitFor(async () => ((await isSceneUp(page, "SchemeFanOverlay")) ? true : null), "the captives read large");
}

test("Odin is a card by the schemes, pressed by a mouse", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await odinByTheSchemes(page);
});

test.describe("a phone", () => {
  test.use({ hasTouch: true, viewport: { width: 412, height: 924 } });
  test("Odin is a card by the schemes, pressed by a finger", async ({ page }) => odinByTheSchemes(page));
});
