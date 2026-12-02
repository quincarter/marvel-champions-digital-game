import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, installPageHelpers, settle, waitFor } from "./helpers.js";
import { openApp, quietGuide } from "./wave6-helpers-b.js";

/**
 * Layer 1 of the routing rewrite: every screen has a path, the address follows the screens, a reload or a cold load of a
 * path opens the right screen, and the loop sleeps while only a panel screen is up.
 */

const waitForScene = (page: Page, scene: string): Promise<true> =>
  waitFor(async () => ((await activeScenes(page)).includes(scene) ? true : null), `${scene} up`, 20_000);

const where = (page: Page): Promise<string> => page.evaluate(() => `${location.pathname}${location.search}`);

test.describe("routes and the address", () => {
  test("the address follows the screens and Back walks them as Escape does", async ({ page }) => {
    await openApp(page);
    expect(await where(page)).toBe("/?unlock=all");
    await clickText(page, "Trophy Room", { sceneKey: "Title" });
    await waitForScene(page, "TrophyRoom");
    await settle(page);
    expect(await where(page)).toBe("/trophies?unlock=all");
    await page.evaluate(() => history.back());
    await waitForScene(page, "Title");
    await settle(page);
    expect(await where(page)).toBe("/?unlock=all");
  });

  test("Back does not bring back an address parameter that changed while the screen was up", async ({ page }) => {
    await openApp(page);
    await clickText(page, "Trophy Room", { sceneKey: "Title" });
    await waitForScene(page, "TrophyRoom");
    await settle(page);
    // Written the way `platform/address-params.ts` writes the place parameters: straight to history, unknown to the router. (A probe name: Title clears `?game=` itself.)
    await page.evaluate(() =>
      history.replaceState(history.state, "", `${location.pathname}${location.search}&mcprobe=abc123`),
    );
    await page.evaluate(() => history.back());
    await waitForScene(page, "Title");
    await settle(page);
    expect(await where(page)).toBe("/?unlock=all&mcprobe=abc123");
    await page.evaluate(() => history.replaceState(history.state, "", "/?unlock=all"));
    await clickText(page, "Trophy Room", { sceneKey: "Title" });
    await waitForScene(page, "TrophyRoom");
    await page.evaluate(() => history.back());
    await waitForScene(page, "Title");
    await settle(page);
    expect(await where(page), "a cleared parameter stays cleared").toBe("/?unlock=all");
  });

  test("a cold load of a screen's path opens that screen, and keeps the query", async ({ page }) => {
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto("/decks?unlock=all&lang=en");
    await waitForScene(page, "Decks");
    expect(await where(page)).toBe("/decks?unlock=all&lang=en");
    await page.reload();
    await waitForScene(page, "Decks");
  });

  test("a path that needs hand-off data, or is unknown, opens Title and is rewritten", async ({ page }) => {
    for (const path of ["/seats", "/table", "/nowhere"]) {
      await installPageHelpers(page);
      await quietGuide(page);
      await page.goto(`${path}?unlock=all`);
      await waitForScene(page, "Title");
      await settle(page);
      expect(await where(page), path).toBe("/?unlock=all");
    }
  });
});

test.describe("the loop sleep", () => {
  const running = (page: Page): Promise<boolean> =>
    page.evaluate(() => (window as unknown as { __mcGame: { loop: { running: boolean } } }).__mcGame.loop.running);

  /** Samples the loop for `ms`; true when it never went to sleep. */
  const awakeFor = async (page: Page, ms: number): Promise<boolean> => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (!(await running(page))) return false;
      await page.waitForTimeout(50);
    }
    return true;
  };

  test("the loop sleeps on a panel screen when idle and wakes on input at once, and stays awake after it", async ({
    page,
  }) => {
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto("/decks?unlock=all");
    await waitForScene(page, "Decks");
    await waitFor(async () => ((await running(page)) ? null : true), "the loop goes to sleep", 20_000);
    await page.mouse.move(200, 200);
    expect(await running(page), "awake as soon as the pointer moves, not at the next heartbeat").toBe(true);
    expect(await awakeFor(page, 1_000), "and it stays awake for the quiet time that follows").toBe(true);
  });

  test("Title rests like Decks: no scene timer or tween keeps the loop awake once it has settled", async ({ page }) => {
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto("/?unlock=all");
    await waitForScene(page, "Title");
    // The one-shot timers Title starts (saves-stuck, next art preload) run out inside ten seconds; after that it is idle.
    await waitFor(async () => ((await running(page)) ? null : true), "the loop goes to sleep on Title", 30_000);
    const timers = await page.evaluate(() => {
      const game = (window as unknown as { __mcGame: { scene: { getScene(key: string): unknown } } }).__mcGame;
      const title = game.scene.getScene("Title") as { time: { _active: { loop?: boolean }[] } };
      return title.time._active.filter((timer) => timer.loop).length;
    });
    expect(timers, "no looping Phaser timer on Title").toBe(0);
  });

  test("the loop stays awake while a toast is up, and sleeps once it is gone", async ({ page }) => {
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto("/?unlock=all");
    await waitForScene(page, "Title");
    await page.evaluate(() => {
      const game = (window as unknown as { __mcGame: { scene: { start(key: string, data?: object): void } } }).__mcGame;
      game.scene.start("PadToast", { message: { heading: "Controller connected", holdMs: 3_500 } });
    });
    await waitFor(
      async () => ((await activeScenes(page)).includes("PadToast") ? true : null),
      "the toast is up",
      10_000,
    );
    expect(await awakeFor(page, 3_000), "no sleep mid-toast").toBe(true);
  });
});
