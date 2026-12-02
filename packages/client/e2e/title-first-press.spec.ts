import { expect, test } from "@playwright/test";
import { activeScenes, findText, installPageHelpers, waitFor } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * A press on the Title the moment it can be pressed. The page stays on the void (`visibility: hidden`) until its reads have
 * landed, so a control the page does not show is not reported as found and is not pressed; the moment a control is found,
 * the point it is at hits the page's own control (never the route under it), and a press there opens its screen. Eight loads
 * in a row, pressing as soon as Decks is found.
 */
test("pressing Decks the moment the Title shows it opens Decks, every time", async ({ page }) => {
  test.setTimeout(150_000);
  await installPageHelpers(page);
  for (let round = 0; round < 8; round += 1) {
    await page.goto("about:blank");
    await openApp(page);
    const found = await waitFor(
      async () => {
        const matches = (await findText(page, "Decks", "Title")).sort((a, b) => a.text.length - b.text.length);
        return matches[0] ?? null;
      },
      "Decks on the Title",
      15_000,
    );
    const hit = await page.evaluate(
      ([x, y]) => {
        const el = document.elementFromPoint(x as number, y as number);
        return el?.localName === "mc-title-page";
      },
      [found.x, found.y] as const,
    );
    expect(hit, "round " + round + ": the reported control is what a press there hits").toBe(true);
    await page.mouse.move(found.x, found.y);
    await page.mouse.down();
    await page.mouse.up();
    await waitFor(
      async () => ((await activeScenes(page)).includes("Decks") ? true : null),
      "round " + round + ": Decks opens",
      10_000,
    );
  }
});
