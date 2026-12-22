import { expect, test, type Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Couch mode draws the canvas in FIT with black bars, painted on `#game` (`ui/render-resolution.ts`). `#game` is above the
 * routed Lit pages, so those bars once covered every page: a saved couch mode started the game on a black screen.
 */

test.use({ viewport: { width: 1920, height: 1080 } });

/** The share of the window's pixels that are black or the page's own near-black ground, as the player sees it. */
async function blackShare(page: Page): Promise<number> {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d")!;
    context.drawImage(bitmap, 0, 0);
    const { data: px } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let black = 0;
    for (let i = 0; i < px.length; i += 4) if (Math.max(px[i]!, px[i + 1]!, px[i + 2]!) <= 16) black += 1;
    return black / (px.length / 4);
  }, png);
}

for (const darkMode of [false, true]) {
  test(`a saved couch mode starts on a Title that can be seen (${darkMode ? "dark" : "light"})`, async ({
    page,
  }, info) => {
    const errors = trackErrors(page);
    await page.addInitScript(
      (settings) => localStorage.setItem("mc-settings", settings),
      JSON.stringify({ version: 1, couchMode: "250%", darkMode }),
    );
    await openApp(page, "unlock=all");
    await settle(page);

    // Couch mode is on: the bars' colour is on #game, and the canvas under the page is hidden.
    const game = page.locator("#game");
    expect(await game.evaluate((el) => (el as HTMLElement).style.background)).not.toBe("");
    const ground = () => game.evaluate((el) => getComputedStyle(el).backgroundColor);
    await expect(page.locator("mc-app")).toHaveAttribute("data-canvas", "hidden");
    await expect(page.locator("#mc-boot-loader")).toHaveCount(0);
    if (SHOT)
      await page.screenshot({ path: `${SHOT}/couch-title-${darkMode ? "dark" : "light"}-${info.project.name}.png` });
    expect(await blackShare(page)).toBeLessThan(0.5);
    expect(await ground()).toBe("rgba(0, 0, 0, 0)");

    // While the canvas shows, its bars are black again.
    await page.evaluate(() => document.querySelector("mc-app")!.removeAttribute("data-canvas"));
    expect(await ground()).toBe("rgb(0, 0, 0)");
    expect(errors).toEqual([]);
  });
}
