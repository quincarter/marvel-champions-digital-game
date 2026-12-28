import { expect, test, type Page } from "@playwright/test";
import { isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";

/**
 * A mouse gets the large card in a window narrower than a desktop's too (Couch mode at 175% and up on a 1080p screen, a
 * smaller browser window): inside the window, and off the card under the pointer. A finger never does.
 */

interface BoardDebug {
  tableGame(): { instances: Record<string, unknown> } | null;
  hitRect(id: string): Rect | null;
  hoverShown(): string | null;
  hoverRect(): Rect | null;
}

const board = <T>(page: Page, read: (debug: BoardDebug) => T): Promise<T> =>
  page.evaluate(`(${read.toString()})(window.__mcBoardDebug)`) as Promise<T>;

/** Every card on the table whose middle is in the window. */
const cardsOn = (page: Page): Promise<{ id: string; rect: Rect }[]> =>
  board(page, (debug) =>
    Object.keys(debug.tableGame()?.instances ?? {}).flatMap((id) => {
      const rect = debug.hitRect(id);
      if (!rect) return [];
      const [x, y] = [rect.x + rect.width / 2, rect.y + rect.height / 2];
      return x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight ? [{ id, rect }] : [];
    }),
  );

const apart = (a: Rect, b: Rect): boolean =>
  a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + b.height || b.y >= a.y + a.height;

for (const [width, height] of [
  [960, 540],
  [820, 1180],
  [1180, 820],
] as const) {
  test(`a mouse shows the large card at ${width}x${height}, on screen and off the card`, async ({ page }) => {
    test.skip(isPhonePage(page), "a mouse in a small window");
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await page.setViewportSize({ width, height });
    await openApp(page, "screen=board&fixture=ally-attachments", { landing: "Board" });
    await settle(page, { quietMs: 600, maxMs: 6000 });
    let shown = 0;
    for (const { id, rect } of await cardsOn(page)) {
      await page.mouse.move(2, 2);
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 4 });
      // A facedown card, or one with something over its middle, opens none.
      const open = await page
        .waitForFunction(
          (key) => {
            const debug = (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug;
            return debug.hoverShown() === key ? debug.hoverRect() : null;
          },
          id,
          { timeout: 2500 },
        )
        .then((handle) => handle.jsonValue())
        .catch(() => null);
      if (!open) continue;
      shown += 1;
      expect(apart(open, rect), `${id}'s large card is off it`).toBe(true);
      expect(open.x, id).toBeGreaterThanOrEqual(0);
      expect(open.y, id).toBeGreaterThanOrEqual(0);
      expect(open.x + open.width, id).toBeLessThanOrEqual(width);
      expect(open.y + open.height, id).toBeLessThanOrEqual(height);
    }
    expect(shown).toBeGreaterThanOrEqual(6);
    expect(errors).toEqual([]);
  });
}

test("a finger on a card opens no large card in a small window", async ({ browser, baseURL }, info) => {
  test.skip(info.project.name === "phone", "it opens its own touch window");
  test.setTimeout(180_000);
  const context = await browser.newContext({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    ...(baseURL ? { baseURL } : {}),
  });
  const page = await context.newPage();
  await openApp(page, "screen=board&fixture=ally-attachments", { landing: "Board" });
  await settle(page, { quietMs: 600, maxMs: 6000 });
  // Stinger, on the table: a tap on it is an ordinary press.
  const card = await waitFor(async () => (await cardsOn(page)).find(({ rect }) => rect.y > 300) ?? null, "a card");
  await page.touchscreen.tap(card.rect.x + card.rect.width / 2, card.rect.y + card.rect.height / 2);
  await page.waitForTimeout(1200);
  expect(await board(page, (debug) => debug.hoverShown())).toBeNull();
  await context.close();
});
