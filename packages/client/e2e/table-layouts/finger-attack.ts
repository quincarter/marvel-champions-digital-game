import { expect, test, type Page } from "@playwright/test";
import { focusRect, hasText, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp } from "../wave6-helpers-b.js";
import { cardRect, cast, centre, finger } from "./shared.js";

/**
 * An attack by finger alone on a tablet held sideways (#659): the stacked minions fan out where they lie with what
 * each would take on it, and one is hit by pressing it there. No list of targets comes over the table.
 */
export function fingerAttackTest(keepLayout: (page: Page) => Promise<unknown>): void {
  test.describe("an attack by finger", () => {
    test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

    test("fans the minions out where they lie, and a press on one hits it", async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await keepLayout(page);
      await openApp(page, "screen=board&unlock=all&fixture=zola-full", { landing: "Board" });
      const { hero } = await cast(page);
      await waitFor(() => focusRect(page, "basic:attack"), "the table");
      await settle(page);
      const { tap } = await finger(page);
      await tap(centre((await focusRect(page, "basic:attack"))!));
      await settle(page);
      await tap(centre(await cardRect(page, hero)));
      await waitFor(() => focusRect(page, "strip:close:enemies"), "the minions fanned out");
      await settle(page);
      expect(await hasText(page, "legal targets"), "no list over the table").toBe(false);
      expect(await hasText(page, "-3"), "what they would take is on them").toBe(true);

      // The second of two alike, with the health to live through it: it may be read first, and is hit by the next press.
      const id = (
        await gameFacts<string[]>(
          page,
          "(s) => s.game.players[0].playArea.filter((i) => s.game.cardPool[s.game.instances[i].cardId].type === 'minion')",
        )
      )[1]!;
      const damage = () => gameFacts<number>(page, `(s) => s.game.instances["${id}"].damage`);
      const before = await damage();
      for (let press = 0; press < 2 && (await damage()) === before; press++) {
        await tap(centre(await cardRect(page, id)));
        await settle(page);
        await page.waitForTimeout(500);
      }
      expect(await damage(), "the pressed minion hit").toBe(before + 3);
      expect(errors).toEqual([]);
    });
  });
}
