import { expect, test, type Page } from "@playwright/test";
import { isPhonePage, settle, waitFor } from "./helpers.js";
import { villainDebugRect } from "./overlay-helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";

/**
 * A mouse gets the large card in a window narrower than a desktop's too (Couch mode at 175% and up on a 1080p screen, a
 * smaller browser window): inside the window, and off the card under the pointer. A finger never does.
 */

interface BoardDebug {
  tableGame(): { instances: Record<string, { cardId: string }> } | null;
  hitRect(id: string): Rect | null;
  hoverShown(): string | null;
  hoverRect(): Rect | null;
  villainFooter(): Rect | null;
}

const board = <T>(page: Page, read: (debug: BoardDebug) => T): Promise<T> =>
  page.evaluate(`(${read.toString()})(window.__mcBoardDebug)`) as Promise<T>;

/** Every card on the table whose middle is in the window. */
const cardsOn = (page: Page): Promise<{ id: string; cardId: string; rect: Rect }[]> =>
  board(page, (debug) =>
    Object.entries(debug.tableGame()?.instances ?? {}).flatMap(([id, { cardId }]) => {
      const rect = debug.hitRect(id);
      if (!rect) return [];
      const [x, y] = [rect.x + rect.width / 2, rect.y + rect.height / 2];
      return x > 0 && y > 0 && x < window.innerWidth && y < window.innerHeight ? [{ id, cardId, rect }] : [];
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
    // The scene hears its first move once it is ready.
    await page.mouse.move(4, 4, { steps: 3 });
    const none: string[] = [];
    for (const { rect, cardId } of await cardsOn(page)) {
      await page.mouse.move(2, 2);
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 4 });
      const open = await page
        .waitForFunction(
          () => {
            const debug = (window as unknown as { __mcBoardDebug: BoardDebug }).__mcBoardDebug;
            // The card the pointer is on: an attachment can lie over its host's middle.
            const on = debug.hoverShown();
            const card = on === null ? null : debug.hitRect(on);
            const large = debug.hoverRect();
            return card && large ? { card, large } : null;
          },
          undefined,
          { timeout: 4000 },
        )
        .then((handle) => handle.jsonValue())
        .catch(() => null);
      if (!open) {
        none.push(cardId);
        continue;
      }
      const { card, large } = open;
      expect(apart(large, card), `${cardId}'s large card is off it`).toBe(true);
      expect(large.x, cardId).toBeGreaterThanOrEqual(0);
      expect(large.y, cardId).toBeGreaterThanOrEqual(0);
      expect(large.x + large.width, cardId).toBeLessThanOrEqual(width);
      expect(large.y + large.height, cardId).toBeLessThanOrEqual(height);
    }
    // Only Spider-Man's panel (its VIEW button is at the middle) and the facedown encounter deck open none.
    expect(none.filter((cardId) => cardId !== "01001a" && cardId !== "01101")).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("the villain phase in an upright window: hand cards and, while peeking, the table still open the large card", async ({
  page,
}) => {
  test.skip(isPhonePage(page), "a mouse in a small window");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.addInitScript(() =>
    localStorage.setItem(
      "mc-settings",
      JSON.stringify({ version: 1, villainAutoAdvance: "off", flipEncounterCards: false, holdEncounterCards: false }),
    ),
  );
  await installWave6Helpers(page);
  await page.goto("/?screen=villain-decision");
  /** Rests the mouse on the first card `pick` takes that opens its large card, and answers with that and the answers. */
  const hoverOpens = async (what: string, pick: (card: Rect) => boolean) => {
    await settle(page, { quietMs: 600, maxMs: 6000 });
    for (const { rect } of (await cardsOn(page)).filter((card) => pick(card.rect))) {
      await page.mouse.move(2, 2);
      // Many moves over several frames, as a real mouse makes: from the phase's panel, a few in one frame are lost.
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2, { steps: 20 });
      await page.waitForTimeout(900);
      const large = await board(page, (debug) => debug.hoverRect());
      if (!large) continue;
      expect(apart(large, rect), `the large card ${what} is off its card`).toBe(true);
      expect(large.y + large.height).toBeLessThanOrEqual(1180);
      return { large, footer: (await board(page, (debug) => debug.villainFooter()))! };
    }
    throw new Error(`no card opened its large card ${what}`);
  };
  // START VILLAIN PHASE, then past the card spotlights, to the first decision docked in the phase's panel.
  await waitFor(() => villainDebugRect(page, "peekRect"), "PEEK AT TABLE", 60_000);
  const footer = (await board(page, (debug) => debug.villainFooter()))!;
  await page.mouse.click(footer.x + footer.width / 2, footer.y + footer.height / 2);
  await waitFor(
    async () => {
      if (await villainDebugRect(page, "answerRect")) return true;
      await page.mouse.click(410, 540);
      await page.waitForTimeout(1500);
      return null;
    },
    "a docked decision",
    90_000,
  );
  const docked = await hoverOpens("beside the docked decision", (card) => card.y > footer.y - 300);
  expect(apart(docked.large, docked.footer), "the hand card's large card is clear of the answers").toBe(true);
  const peek = (await villainDebugRect(page, "peekRect"))!;
  await page.mouse.click(peek.x + peek.width / 2, peek.y + peek.height / 2);
  await waitFor(() => villainDebugRect(page, "bannerRect"), "the peek banner", 10_000);
  const banner = (await villainDebugRect(page, "bannerRect"))!;
  const peeking = await hoverOpens("while peeking", () => true);
  expect(apart(peeking.large, peeking.footer), "clear of the answers while peeking").toBe(true);
  expect(apart(peeking.large, banner), "clear of the peek banner").toBe(true);
  expect(errors).toEqual([]);
});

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
  // A redraw opens the popover for wherever the pointer last was, with no delay: a finger's must not.
  await page.setViewportSize({ width: 1170, height: 820 });
  await settle(page, { quietMs: 600, maxMs: 6000 });
  expect(await board(page, (debug) => debug.hoverShown())).toBeNull();
  await context.close();
});
