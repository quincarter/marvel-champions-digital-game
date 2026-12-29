import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { SHOT, boardUp, facts } from "./x-men-helpers.js";

/**
 * #1498 (TwitchyFrost): on a phone, the card view opened on a hand card steps through the hand with a sideways swipe, as
 * the arrow keys and a controller already did, and shows where it is ("Card 2 of 5") with arrows to press. A swipe that
 * starts on one of the sheet's buttons and lifts over another presses neither (CLAUDE.md, "no tap on finger lift"), and
 * scrolling the card's text up and down never steps.
 */

const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';

interface Point {
  readonly x: number;
  readonly y: number;
}

/** The centre of the card view's control `stop` (its `data-stop`), once it is drawn. */
const stopAt = (page: Page, stop: string): Promise<Point> =>
  waitFor(
    async () => {
      const box = await page.locator(`${PAGE} [data-stop="${stop}"]`).first().boundingBox();
      return box && box.width > 0 ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
    },
    `the card view's ${stop} control`,
    15_000,
  );

/** A real finger: down on `from`, ten moves, lifted over `to` (CDP touch events, as a phone sends them). */
async function swipe(page: Page, from: Point, to: Point): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= 10; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10, id: 1 }],
    });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page, { quietMs: 400, maxMs: 2500 });
}

async function startSlingshot(page: Page): Promise<void> {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: unknown } };
    const { SessionStore } = (await import(/* @vite-ignore */ "/src/store/session-store.ts")) as any;
    const { LocalEngineHost } = (await import(/* @vite-ignore */ "/src/engine/local-host.ts")) as any;
    const game = (await import(/* @vite-ignore */ "/src/store/dev-slingshot-game.ts")) as any;
    const store = new SessionStore(new LocalEngineHost());
    (appSession() as { store: unknown }).store = store;
    await game.startSlingshotDevGame(store);
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
            stop: (k: string) => void;
            start: (k: string) => void;
          };
        };
      }
    ).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  });
  await boardUp(page);
}

const inspectOpen = async (page: Page): Promise<boolean> => (await activeScenes(page)).includes("InspectOverlay");
const COUNT = `${PAGE} mc-inspect-sheet .position .count`;
const position = (page: Page): Promise<string> => page.locator(COUNT).innerText();
const shownName = (page: Page): Promise<string> => page.locator(`${PAGE} mc-inspect-sheet h2.name`).innerText();

test("a phone swipes through the hand in the card view, and the swipe presses nothing (#1498)", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a finger on a phone");
  test.setTimeout(240_000);
  // An iPhone SE with "Large card" on: the picture spans the sheet, so the words run past it and its body scrolls.
  await page.setViewportSize({ width: 375, height: 667 });
  await page.addInitScript(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, inspectCard: "large" })),
  );
  await startSlingshot(page);

  const trail = (): Promise<number> =>
    page.evaluate(async () => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => { store: { state: { commandTrail: unknown[] } } };
      };
      return appSession().store.state.commandTrail.length;
    });
  const hand = await facts(page, (game) => game.players[0].hand as string[]);
  expect(hand.length, "the hand has cards to step through").toBeGreaterThan(2);
  const commands = await trail();

  const first = await page.evaluate((id) => (window as any).__mcBoardDebug.focusRect(`card:${id}`), hand[0]);
  await page.touchscreen.tap(first.x + first.width / 2, first.y + first.height / 2);
  await waitFor(async () => ((await inspectOpen(page)) ? true : null), "the card view opens");
  await settle(page, { quietMs: 400, maxMs: 2500 });

  // The bar says where the card stands, and after a touch the line under it names the swipe.
  await expect(page.locator(COUNT)).toHaveText(`Card 1 of ${hand.length}`);
  await expect(page.locator(`${PAGE} mc-inspect-sheet .swipe`)).toHaveText(/swipe left or right/i);
  const firstName = await shownName(page);
  if (SHOT) await page.screenshot({ path: `${SHOT}/inspect-hand-swipe-open.png` });

  // A swipe to the left from one arrow to the other: the next card (the arrows pressed would make it two or none).
  const previousArrow = await stopAt(page, "step:previous");
  const nextArrow = await stopAt(page, "step:next");
  await swipe(page, nextArrow, previousArrow);
  expect(await inspectOpen(page), "the sheet stays").toBe(true);
  expect(await position(page)).toBe(`Card 2 of ${hand.length}`);
  expect(await shownName(page), "the next card in hand is shown").not.toBe(firstName);
  if (SHOT) await page.screenshot({ path: `${SHOT}/inspect-hand-swipe-next.png` });

  // And back, to the right.
  await swipe(page, previousArrow, nextArrow);
  expect(await position(page)).toBe(`Card 1 of ${hand.length}`);
  expect(await shownName(page)).toBe(firstName);

  // A swipe that lifts over Close does not press it.
  const close = await stopAt(page, "close");
  await swipe(page, { x: 30, y: close.y }, close);
  expect(await inspectOpen(page), "the swipe did not press Close").toBe(true);
  expect(await position(page)).toBe(`Card ${hand.length} of ${hand.length}`);
  await swipe(page, close, { x: 30, y: close.y });
  expect(await inspectOpen(page), "nor did one that started on it").toBe(true);
  expect(await position(page)).toBe(`Card 1 of ${hand.length}`);
  await expect(page.locator(`${PAGE} mc-inspect-sheet[stacked]`), "and nothing resized the picture").toHaveCount(1);

  // A swipe over the card's picture itself, inside the sheet's scrolling body, steps too (and back).
  expect(
    await page.locator(`${PAGE} mc-inspect-sheet .body`).evaluate((el) => el.scrollHeight > el.clientHeight),
    "the body scrolls here, so the swipe is tested inside a scroller",
  ).toBe(true);
  const art = await page.locator(`${PAGE} mc-inspect-sheet .art`).boundingBox();
  expect(art, "the card's picture is drawn").not.toBeNull();
  const onArt = { x: art!.x + art!.width * 0.8, y: art!.y + art!.height / 2 };
  await swipe(page, onArt, { x: onArt.x - art!.width * 0.6, y: onArt.y + 6 });
  expect(await position(page), "a swipe over the picture shows the next card").toBe(`Card 2 of ${hand.length}`);
  await swipe(page, { x: art!.x + art!.width * 0.2, y: onArt.y }, { x: art!.x + art!.width * 0.8, y: onArt.y - 6 });
  expect(await position(page), "and back").toBe(`Card 1 of ${hand.length}`);

  // Scrolling the card's text up and down is not a step, even with some sideways drift.
  const body = await page.locator(`${PAGE} mc-inspect-sheet .body`).boundingBox();
  expect(body, "the sheet's text is drawn").not.toBeNull();
  const mid = { x: body!.x + body!.width / 2, y: body!.y + body!.height * 0.7 };
  await swipe(page, mid, { x: mid.x - 40, y: mid.y - 160 });
  expect(await position(page), "a vertical drag does not step").toBe(`Card 1 of ${hand.length}`);

  // A card read part-way down: the next one still opens at its top, picture first.
  const bodyAt = page.locator(`${PAGE} mc-inspect-sheet .body`);
  await bodyAt.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  expect(await bodyAt.evaluate((el) => el.scrollTop), "the sheet scrolled down").toBeGreaterThan(0);
  await swipe(page, nextArrow, previousArrow);
  expect(await position(page)).toBe(`Card 2 of ${hand.length}`);
  expect(await bodyAt.evaluate((el) => el.scrollTop), "the next card opens at its top").toBe(0);
  await swipe(page, previousArrow, nextArrow);
  expect(await position(page)).toBe(`Card 1 of ${hand.length}`);

  // Wrapping: a swipe right from the first card shows the last.
  await swipe(page, previousArrow, nextArrow);
  expect(await position(page)).toBe(`Card ${hand.length} of ${hand.length}`);

  // The arrows step too, for anyone who never swipes.
  const next = await stopAt(page, "step:next");
  await page.touchscreen.tap(next.x, next.y);
  await settle(page, { quietMs: 400, maxMs: 2500 });
  expect(await position(page)).toBe(`Card 1 of ${hand.length}`);

  expect(await trail(), "nothing was played and no turn ended").toBe(commands);
});

test.describe("on a touch tablet", () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });

  test("a swipe over the card panel's text steps through the hand too (#1498)", async ({ page }, info) => {
    test.skip(info.project.name !== "phone", "a finger, once");
    test.setTimeout(240_000);
    await startSlingshot(page);
    const hand = await facts(page, (game) => game.players[0].hand as string[]);
    // A touch first, so the page words its hints for a finger; then the hand's card view, as a hand tap opens it.
    await page.touchscreen.tap(4, 760);
    await page.evaluate(
      (ids) =>
        (window as any).__mcGame.scene
          .getScene("Board")
          .scene.launch("InspectOverlay", { instanceId: ids[0], siblings: ids }),
      hand,
    );
    await waitFor(async () => ((await inspectOpen(page)) ? true : null), "the card view opens");
    await settle(page, { quietMs: 400, maxMs: 2500 });
    await expect(page.locator(`${PAGE} .hint`)).toContainText(/swipe for the previous or next card/i);

    const name = () => page.locator(`${PAGE} mc-inspect-card h2.name`).innerText();
    const first = await name();
    const text = await page.locator(`${PAGE} mc-inspect-card .text`).boundingBox();
    expect(text, "the card panel's text is drawn").not.toBeNull();
    const at = { x: text!.x + text!.width * 0.8, y: text!.y + Math.min(40, text!.height / 2) };
    await swipe(page, at, { x: text!.x + text!.width * 0.2, y: at.y + 4 });
    expect(await inspectOpen(page), "the swipe did not dismiss").toBe(true);
    expect(await name(), "the next card in hand is shown").not.toBe(first);
    await swipe(page, { x: text!.x + text!.width * 0.2, y: at.y }, { x: at.x, y: at.y - 4 });
    expect(await name(), "and back").toBe(first);
  });
});
