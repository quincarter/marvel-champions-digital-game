import { expect, test, type Page } from "@playwright/test";
import { settle, trackPageErrors } from "./helpers.js";
import { installWave6Helpers, waitForScene } from "./wave6-helpers-a.js";

/**
 * Game over in Spanish: a conceded game (`?screen=gameover`) draws every line of the screen in Spanish, on a phone and
 * on a desktop. The text is read off the scene's own Text objects. `GAME_OVER_SHOTS` names a folder to screenshot into.
 */

const SHOTS = process.env.GAME_OVER_SHOTS ?? "";

const sizes = [
  { name: "se", viewport: { width: 375, height: 667 } },
  { name: "pixel", viewport: { width: 412, height: 924 } },
  { name: "desktop", viewport: { width: 1440, height: 900 } },
] as const;

/** English words the debrief is built from: any of them in a drawn line is an untranslated string. */
const ENGLISH =
  /\b(the|was|conceded|defeated|damage|stage|hit points|left|hero|thwart|dealt|wins|scheme|game|rounds|run it back|same seed|back to title|final blow|new in|dmg)\b/i;

async function drawnText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as any).__mcGame;
    const scene = game.scene.getScene("GameOver");
    const out: string[] = [];
    const walk = (child: any): void => {
      if (child.type === "Text" && child.visible && typeof child.text === "string" && child.text.trim()) {
        out.push(child.text as string);
      }
      for (const inner of child.list ?? []) walk(inner);
    };
    for (const child of scene.children.list as any[]) walk(child);
    return out;
  });
}

for (const size of sizes) {
  test(`Game over reads in Spanish at ${size.name}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size.viewport);
    await page.addInitScript(() => {
      localStorage.setItem("mc-settings", JSON.stringify({ version: 1, cardLanguage: "es" }));
    });
    await installWave6Helpers(page);
    await page.goto("/?screen=gameover");
    await waitForScene(page, "GameOver", 60_000);
    await settle(page, { quietMs: 800, maxMs: 6000 });
    // The Spanish card names arrive after the first draw; give the redraw a moment.
    await page.waitForTimeout(1200);

    const lines = await drawnText(page);
    const joined = lines.join(" | ");
    expect(joined).toMatch(/abandon/i);
    expect(joined).toMatch(/Volver al título/i);
    expect(
      lines.filter((line) => ENGLISH.test(line)),
      `English left on screen: ${joined}`,
    ).toEqual([]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/gameover-es-${size.name}.png` });
    expect(errors).toEqual([]);
  });
}
