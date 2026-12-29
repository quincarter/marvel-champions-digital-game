import { expect, test, type Page } from "@playwright/test";
import { isSceneUp, settle, trackPageErrors, waitFor, waitForText } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

/** A game set up on a phone (#659): the cards to choose from are large enough to read, and a tap answers the mulligan. */

const rects = async (page: Page) =>
  new Map(
    await page.evaluate(() =>
      (window as unknown as { __mcSetupDealDebug: { rects(): [string, Rect][] } }).__mcSetupDealDebug.rects(),
    ),
  );

const hand = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`the mulligan is answered by touch at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=setup-deal&unlock=all&scenario=klaw&deck=core-iron-man-aggression", {
      landing: "SetupDeal",
    });
    await waitForText(page, "Keep all", { sceneKey: "SetupDeal", timeoutMs: 60_000 });
    await settle(page);

    const cards = await hand(page);
    const placed = await rects(page);
    const confirm = placed.get("confirm")!;
    for (const id of cards) {
      const card = placed.get(`option:${id}`)!;
      expect(card.width).toBeGreaterThanOrEqual(95);
      expect(card.y + card.height, "clear of the buttons").toBeLessThan(confirm.y);
    }
    const thrown = cards[1]!;
    const spot = centre(placed.get(`option:${thrown}`)!);
    await page.touchscreen.tap(spot.x, spot.y);
    await settle(page);
    const press = centre((await rects(page)).get("confirm")!);
    await page.touchscreen.tap(press.x, press.y);
    await waitFor(async () => ((await isSceneUp(page, "Board")) ? true : null), "the first turn", 30_000);
    await laidOut(page);
    const after = await hand(page);
    expect(after).toHaveLength(cards.length);
    expect(after).not.toContain(thrown);
    expect(errors).toEqual([]);
  });
