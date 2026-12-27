import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { focusedKey, keepLayout } from "./helpers.js";

/**
 * A row of cards that scrolls (#659): the finger or the mouse that swipes it picks nothing where it lifts, and neither
 * does the press that stops the row while it still glides. Scrolling moves what is drawn: the table is not built again.
 */

test.use({ hasTouch: true });

type At = { readonly x: number; readonly y: number };

/** The rects of the row's cards on screen, left to right, by focus key. */
const cardsIn = (page: Page, zone: string) =>
  page.evaluate((name) => {
    const debug = (
      window as unknown as {
        __mcBoardDebug: {
          allFocusRects(): [string, { x: number; y: number; width: number; height: number }][];
          zoneRect(name: string): { x: number; y: number; width: number; height: number } | null;
        };
      }
    ).__mcBoardDebug;
    const at = debug.zoneRect(name)!;
    return debug
      .allFocusRects()
      .filter(([key, r]) => {
        const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
        return key.startsWith("card:") && x > at.x && x < at.x + at.width && y > at.y && y < at.y + at.height;
      })
      .sort(([, a], [, b]) => a.x - b.x);
  }, zone);

/** What a press on a card would change: the scenes up, the ring, the game and how often the table was built. */
const facts = async (page: Page) => ({
  scenes: await page.evaluate(() =>
    window
      .__mcGame!.scene.getScenes(true)
      .map((scene) => scene.sys.settings.key)
      .filter((key) => /Overlay|Choice/.test(key)),
  ),
  ring: await focusedKey(page),
  inPlay: await gameFacts<number>(page, "(s) => s.game.players[0].playArea.length"),
  builds: await page.evaluate(() => (window as unknown as { __builds: number }).__builds),
});

/** Counts each time the table's first object is a new one, which is a table drawn from scratch. */
const countBuilds = (page: Page) =>
  page.evaluate(() => {
    const board = window.__mcGame!.scene.getScene("Board");
    let first = board.children.list[0];
    const count = window as unknown as { __builds: number };
    count.__builds = 0;
    board.events.on("postupdate", () => {
      if (board.children.list[0] === first) return;
      first = board.children.list[0];
      count.__builds++;
    });
  });

async function pointer(page: Page, touch: boolean) {
  const cdp = await page.context().newCDPSession(page);
  const finger = (type: "touchStart" | "touchMove" | "touchEnd", at?: At) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
  return touch
    ? {
        down: (at: At) => finger("touchStart", at),
        move: (at: At) => finger("touchMove", at),
        up: () => finger("touchEnd"),
      }
    : {
        down: async (at: At) => {
          await page.mouse.move(at.x, at.y);
          await page.mouse.down();
        },
        move: (at: At) => page.mouse.move(at.x, at.y),
        up: () => page.mouse.up(),
      };
}

for (const touch of [true, false])
  for (const zone of ["playArea", "threat"])
    test(`a ${touch ? "finger" : "mouse"} that swipes the ${zone} row, or stops it, picks no card`, async ({
      page,
    }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width: 1180, height: 820 });
      await keepLayout(page);
      // Large cards, so that the schemes are wider than their place too.
      await page.addInitScript(() => {
        const settings = JSON.parse(localStorage.getItem("mc-settings") ?? "{}") as object;
        localStorage.setItem("mc-settings", JSON.stringify({ ...settings, cardSize: "xlarge" }));
      });
      await openApp(page, "screen=board&unlock=all&fixture=play-area-full&enemies=1", { landing: "Board" });
      await waitFor(
        () =>
          page.evaluate(() =>
            (window as unknown as { __mcTeamUpSplashLog?: { closed: boolean }[] }).__mcTeamUpSplashLog?.some(
              (splash) => splash.closed,
            ),
          ),
        "the Team-Up picture to have come and gone",
      );
      // The first use of a mouse takes the key hints off the table, which draws it once.
      if (!touch) await page.mouse.move(590, 60);
      await settle(page);
      await countBuilds(page);
      const before = await facts(page);
      const press = await pointer(page, touch);
      const row = (await zoneRect(page, zone))!;
      const cards = await cardsIn(page, zone);
      expect(cards.length).toBeGreaterThan(1);
      // Short of the arrow at the row's end, where there are cards enough.
      const [key, start] = cards.at(cards.length > 2 ? -2 : -1)!;
      const from = { x: start.x + start.width / 2, y: start.y + start.height / 2 };
      const to = { x: row.x + row.width * 0.35, y: from.y };

      await press.down(from);
      for (let i = 1; i <= 8; i++) {
        await press.move({ x: from.x + ((to.x - from.x) * i) / 8, y: from.y });
        await page.waitForTimeout(12);
      }
      await press.up();
      // Still gliding: the next press stops it where it is.
      await press.down(to);
      await press.up();
      const stopped = await focusRect(page, key);
      expect(stopped?.x ?? -Infinity, "the row moved").toBeLessThan(start.x - 40);
      await page.waitForTimeout(700);
      expect((await focusRect(page, key))?.x, "and stays where it was stopped").toBe(stopped?.x);
      expect(await facts(page)).toEqual(before);

      // At rest again, a press on a card is the card's.
      const [, now] = (await cardsIn(page, zone)).slice(0, 2).at(-1)!;
      const card = { x: now.x + now.width / 2, y: now.y + now.height / 2 };
      await press.down(card);
      await page.waitForTimeout(40);
      await press.up();
      await waitFor(
        async () => (JSON.stringify(await facts(page)) !== JSON.stringify(before) ? true : null),
        "the card to answer",
      );
      expect(errors).toEqual([]);
    });
