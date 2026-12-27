import { expect, test, type Page } from "@playwright/test";
import { focusRect, isSceneUp, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { gameFacts, hook, openApp, type Rect } from "../../wave6-helpers-b.js";
import { centre, focusedKey, keepLayout, laidOut } from "./helpers.js";

/**
 * Twenty-five cards in play on a phone (#659): every one can be got at, and a finger that swipes a row or the sheet, or
 * stops one still gliding, presses nothing where it lifts. Scrolling moves what is drawn: the table is not built again.
 */

type At = { readonly x: number; readonly y: number };
const SHEET = "PlaySheetOverlay";

async function openFull(page: Page): Promise<void> {
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=25&enemies=1", { landing: "Board" });
  await laidOut(page);
  await waitFor(
    () =>
      page.evaluate(() =>
        (window as unknown as { __mcTeamUpSplashLog?: { closed: boolean }[] }).__mcTeamUpSplashLog?.some(
          (splash) => splash.closed,
        ),
      ),
    "the Team-Up picture to have come and gone",
  );
  await settle(page);
}

const stops = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { allFocusRects(): [string, Rect][] } }).__mcBoardDebug.allFocusRects(),
  );

/** What a press would change: the scenes up, the ring, the game and how often the table was built. */
const facts = async (page: Page) => ({
  scenes: await page.evaluate(() =>
    window
      .__mcGame!.scene.getScenes(true)
      .map((scene) => scene.sys.settings.key)
      .filter((key) => /Overlay|Choice/.test(key)),
  ),
  ring: await focusedKey(page),
  game: await gameFacts<string>(
    page,
    "(s) => [s.game.players[0].identity.form, s.game.players[0].hand.length, s.game.log?.length].join()",
  ),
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

async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: At) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
  const swipe = async (from: At, to: At, stepMs: number) => {
    await send("touchStart", from);
    for (let i = 1; i <= 8; i++) {
      await send("touchMove", { x: from.x + ((to.x - from.x) * i) / 8, y: from.y + ((to.y - from.y) * i) / 8 });
      await page.waitForTimeout(stepMs);
    }
    await send("touchEnd");
  };
  const tap = async (at: At) => {
    await send("touchStart", at);
    await page.waitForTimeout(40);
    await send("touchEnd");
  };
  return { swipe, tap };
}

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`25 cards by touch at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openFull(page);
    await countBuilds(page);
    const { swipe, tap } = await finger(page);
    const before = await facts(page);

    // The allies: more than their row holds. The hero stands at its head and does not scroll.
    const hero = (await zoneRect(page, "me"))!;
    const row = (await stops(page))
      .filter(([key, r]) => key.startsWith("card:") && r.x > hero.x + hero.width - 2 && Math.abs(r.y - hero.y) < 12)
      .sort(([, a], [, b]) => a.x - b.x);
    expect(row.length).toBeGreaterThan(1);
    const [key, start] = row[1]!;
    const from = centre(start);
    const flip = centre((await focusRect(page, "basic:changeForm"))!);
    // A fast swipe, stopped with a tap while it glides.
    await swipe(from, { x: hero.x + hero.width + 12, y: from.y }, 12);
    await tap(from);
    expect((await focusRect(page, key))?.x ?? -Infinity, "the row moved").toBeLessThan(start.x - 20);
    // Slow ones, lifted over another card and over a button far from the row.
    await swipe({ x: hero.x + hero.width + 30, y: from.y }, from, 60);
    await swipe(from, flip, 30);
    // And over the two controls nearest the cards.
    for (const near of ["playGroup:ally", "playAreaSort"])
      await swipe(from, centre((await focusRect(page, near))!), 40);
    await page.waitForTimeout(700);
    expect(await facts(page), "swiping presses nothing and builds nothing").toEqual(before);

    // Every card on one sheet, reached with a finger alone.
    await tap(centre((await focusRect(page, "playGroup:ally"))!));
    await waitFor(async () => ((await isSceneUp(page, SHEET)) ? true : null), "the sheet");
    await settle(page);
    const all = (await hook<string[]>(page, "__mcPlaySheetDebug", "all"))!;
    expect(all).toHaveLength(25);
    const list = (await hook<Rect>(page, "__mcPlaySheetDebug", "list"))!;
    const middle = list.x + list.width / 2;
    const opened = await facts(page);
    const seen = new Set<string>();
    for (let i = 0; i < 16 && seen.size < all.length; i++) {
      for (const card of (await hook<{ id: string }[]>(page, "__mcPlaySheetDebug", "cards")) ?? []) seen.add(card.id);
      await swipe({ x: middle, y: list.y + list.height * 0.8 }, { x: middle, y: list.y + list.height * 0.25 }, 25);
      await page.waitForTimeout(250);
    }
    expect([...seen].sort()).toEqual([...all].sort());
    expect(await facts(page), "nor does the sheet").toEqual(opened);
    expect(errors).toEqual([]);
  });

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
  { width: 440, height: 956 },
])
  test(`a question leaves the hand its height at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(90_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await openFull(page);
    await countBuilds(page);
    const { tap } = await finger(page);
    const hand = (await zoneRect(page, "hand"))!;
    const table = await stops(page);
    await tap(centre((await focusRect(page, "basic:thwart"))!));
    const cards = await waitFor(async () => {
      const found = (await stops(page)).filter(([key, r]) => key.startsWith("card:") && r.y >= hand.y - 2);
      return found.length > 0 ? found : null;
    }, "the hand under the question");
    await settle(page);
    for (const [, card] of cards) expect(card.height).toBeGreaterThanOrEqual(hand.height * 0.7);
    // The question stands on the hand, over the foot of the table: a press on its words reaches nothing below. The
    // words are the line under its buttons.
    const line = hand.y - 12;
    const under = table
      .filter(([, r]) => r.y < line && r.y + r.height > line + 1)
      .map(([, r]) => ({ x: r.x + r.width / 2, y: line }))
      .filter(({ x }) => x > hand.x + 4 && x < hand.x + hand.width - 4);
    expect(under.length, "something of the table lies under the question").toBeGreaterThan(0);
    const before = await facts(page);
    for (const at of under) await tap(at);
    await page.waitForTimeout(500);
    expect(await facts(page)).toEqual(before);
    expect(errors).toEqual([]);
  });
