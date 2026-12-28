/** A payment the game asks for as a decision (Team-Building Exercise's), paid from a phone's hand and table. */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, keepLayout, laidOut } from "./helpers.js";

const hand = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
const stop = (page: Page, key: string) =>
  page.evaluate((name) => {
    const hook = window as unknown as { __mcChoiceDebug?: { allRects(): [string, Rect | null][] } };
    return hook.__mcChoiceDebug?.allRects().find(([each]) => each === name)?.[1] ?? null;
  }, key);

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`cards in play and in hand pay where they lie at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&fixture=team-building-pay", { landing: "Board" });
    await laidOut(page);
    const tiles = ["i16", "i40", "i35"].map((id) => `exhaust:i21:${id}`);
    const tile = (option: string) =>
      waitFor(() => focusRect(page, `payment:${option}`), `the card ${option} beside the hand`);
    await tile(tiles[0]!);
    // A question answers no press for its first moment (`INLINE_ARM_MS`).
    await page.waitForTimeout(600);
    const before = await hand(page);
    const tap = async (at: Rect) => {
      const { x, y } = centre(at);
      await page.touchscreen.tap(x, y);
      await settle(page);
    };

    // Picked and taken back pays nothing, and with nothing picked it can be declined.
    expect(await stop(page, "decline")).not.toBeNull();
    await tap(await tile(tiles[0]!));
    expect(await stop(page, "decline"), "Pay stands where it can be declined").toBeNull();
    await tap(await tile(tiles[0]!));

    // Short: a press on Pay sends nothing. The card that exhausts them pays its own resource too.
    await tap(await tile(tiles[1]!));
    const pay = await waitFor(() => stop(page, "confirm"), "Pay");
    await tap(pay);
    expect(await pending(page)).toBe("spendResources");
    await tap(await tile(tiles[2]!));
    await tap(await waitFor(() => stop(page, "confirm"), "Pay"));
    await waitFor(async () => (await pending(page)) !== "spendResources", "the payment taken");
    const after = await hand(page);
    expect(before.filter((id) => !after.includes(id)).sort(), "the card played and the one spent").toEqual([
      "i21",
      "i4",
    ]);
    expect(errors).toEqual([]);
  });
