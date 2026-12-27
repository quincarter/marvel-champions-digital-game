/** A finger held on a card on a phone: the quick look at it, apart from the Inspect sheet a press opens. */
import { expect, test, type Page } from "@playwright/test";
import { isSceneUp, settle, trackPageErrors } from "../../helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { cardRect, cast, centre, hoverShown, openGame } from "./helpers.js";

type At = { readonly x: number; readonly y: number };

/** Longer than a hold, shorter than two. */
const HELD_MS = 600;

async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: At) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [at] : [] });
  return {
    hold: async (at: At) => {
      await send("touchStart", at);
      await page.waitForTimeout(HELD_MS);
      await send("touchEnd");
      await settle(page);
    },
    tap: async (at: At) => {
      await send("touchStart", at);
      await page.waitForTimeout(40);
      await send("touchEnd");
      await settle(page);
    },
    swipe: async (from: At, by: number) => {
      await send("touchStart", from);
      for (let step = 1; step <= 6; step++) await send("touchMove", { x: from.x + (by * step) / 6, y: from.y });
      await page.waitForTimeout(HELD_MS);
      await send("touchEnd");
      await settle(page);
    },
  };
}

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`a held card shows large until the next press at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openGame(page);
    const touch = await finger(page);
    const { villain, hero } = await cast(page);
    const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
    const before = await gameFacts<number>(page, "(s) => s.version");
    const inspecting = () => isSceneUp(page, "InspectOverlay");

    for (const id of [villain, hero, hand[0]!]) {
      const lies = await cardRect(page, id);
      await touch.hold({ x: lies.x + 12, y: lies.y + lies.height / 2 });
      expect(await hoverShown(page), "the card held, after the finger is gone").toBe(id);
      expect(await inspecting(), "no sheet").toBe(false);
      // The next press only puts it away, though it lands on another card.
      await touch.tap(centre(await cardRect(page, id === hero ? villain : hero)));
      expect(await hoverShown(page), "put away").toBeNull();
      expect(await inspecting(), "and nothing else pressed").toBe(false);
    }

    const lies = centre(await cardRect(page, villain));
    await touch.hold(lies);
    await touch.tap({ x: size.width / 2, y: size.height - 32 });
    expect(await inspecting(), "its Inspect button").toBe(true);
    expect(await hoverShown(page)).toBeNull();
    await page.keyboard.press("Escape");
    await settle(page);

    // A key only puts it away too: the table under it is not played unseen.
    await touch.hold(lies);
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await hoverShown(page)).toBeNull();
    expect(await isSceneUp(page, "PauseOverlay"), "Escape does not reach the table").toBe(false);

    const card = centre(await cardRect(page, hand[1]!));
    await touch.swipe(card, 60);
    expect(await hoverShown(page), "a swipe is not a hold").toBeNull();
    expect(await inspecting()).toBe(false);

    await touch.tap(lies);
    expect(await inspecting(), "a press opens the sheet").toBe(true);
    expect(await gameFacts<number>(page, "(s) => s.version"), "the game has not moved").toBe(before);
    expect(errors).toEqual([]);
  });
