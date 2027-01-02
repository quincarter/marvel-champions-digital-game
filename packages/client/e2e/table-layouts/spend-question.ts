/** A payment the game asks for as a decision (Team-Building Exercise's), paid at a wide table's own box. */
import { expect, test } from "@playwright/test";
import { focusRect, rectsOverlap, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { pending, shot, stop, type Layout } from "./held-pick.js";
import { centre } from "./shared.js";

export function spendQuestionTests(layout: Layout): void {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ])
    test(`a payment partway through an ability is made on the table at ${size.width}x${size.height}`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize(size);
      await layout.keep(page);
      await openApp(page, "screen=board&fixture=team-building-pay&unlock=all", { landing: "Board" });
      const tiles = ["i16", "i40", "i35"].map((id) => `exhaust:i21:${id}`);
      const tile = (option: string) =>
        waitFor(() => focusRect(page, `payment:${option}`), `the card ${option}`, 60_000);
      await tile(tiles[0]!);
      await settle(page);
      // A question answers no press for its first moment (`INLINE_ARM_MS`).
      await page.waitForTimeout(600);
      const press = async (at: Rect) => {
        const { x, y } = centre(at);
        await page.mouse.click(x, y);
        await settle(page);
      };
      const hand = () => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
      const before = await hand();
      const declines = (await stop(page, "decline"))!;
      for (const option of tiles) expect(rectsOverlap(await tile(option), declines), "clear of the box").toBe(false);
      await shot(page, layout.name, `spend-${size.width}`);

      await press(await tile(tiles[1]!));
      expect(await stop(page, "decline"), "Pay stands where it can be declined").toBeNull();
      await press(await waitFor(() => stop(page, "confirm"), "Pay"));
      expect(await pending(page), "too little sends nothing").toBe("spendResources");
      await press(await tile(tiles[2]!));
      await press(await waitFor(() => stop(page, "confirm"), "Pay"));
      await waitFor(async () => (await pending(page)) !== "spendResources", "the payment taken");
      const after = await hand();
      expect(before.filter((id) => !after.includes(id)).sort()).toEqual(["i21", "i4"]);
      expect(errors).toEqual([]);
    });
}
