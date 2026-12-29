import { expect, test, type Page } from "@playwright/test";
import { focusRect, pressKey, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { centre, focusedKey, openGame, walkTo } from "./helpers.js";

/** The × beside "Play a card to put it here" (#659): it turns the text off, and the choice is a setting. */

const CROSS = "playAreaHint";

const saved = (page: Page) =>
  page.evaluate(
    () => (JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as { playAreaHint?: boolean }).playAreaHint,
  );

for (const by of ["mouse", "keyboard"])
  test(`the × turns the empty play area's text off, by ${by}`, async ({ page }) => {
    const errors = trackPageErrors(page);
    await openGame(page);
    const cross = (await focusRect(page, CROSS))!;
    expect(cross).not.toBeNull();
    if (by === "mouse") {
      const at = centre(cross);
      await page.mouse.click(at.x, at.y);
    } else {
      await walkTo(page, CROSS, async (way) => {
        await page.keyboard.press(`Arrow${way[0]!.toUpperCase()}${way.slice(1)}`);
        await settle(page, { quietMs: 200, maxMs: 1500 });
      });
      await pressKey(page, "Enter");
    }
    await waitFor(async () => ((await focusRect(page, CROSS)) === null ? true : null), "the × is gone");
    expect(await saved(page)).toBe(false);
    // The keys still have a way on from where the × was.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => focusedKey(page)).not.toBeNull();
    expect(errors).toEqual([]);
  });
