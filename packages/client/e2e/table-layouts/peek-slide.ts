import { expect, type Page } from "@playwright/test";
import { isSceneUp, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { SHOT } from "../x-men-helpers.js";
import { endTurnOverHandSize } from "./held-discard.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { cardRect, hoverShown } from "./shared.js";

/**
 * A finger that holds a hand card slides along the hand and reads each card it comes to (#1856). Each layout's own specs
 * call these with its name. Real touches over CDP: the game sees a finger.
 */

type Size = { readonly width: number; readonly height: number };

const hoverRect = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { hoverRect(): Rect | null } }).__mcBoardDebug.hoverRect(),
  );

const game = (page: Page) =>
  gameFacts<{ hand: string[]; version: number }>(page, "(s) => ({ hand: s.game.players[0].hand, version: s.version })");

const keepLongPress = (page: Page, longPressCard: "peek" | "inspect") =>
  page.addInitScript((value) => {
    const saved = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...saved, longPressCard: value }));
  }, longPressCard);

/** The hand's cards from left to right, as they lie now. */
async function row(page: Page, hand: readonly string[]): Promise<readonly { id: string; rect: Rect }[]> {
  const cards = await Promise.all(hand.map(async (id) => ({ id, rect: await cardRect(page, id) })));
  return cards.sort((a, b) => a.rect.x - b.rect.x);
}

/** The same once a hand that the finger scrolled has reached its end. */
const rowAtRest = (page: Page, hand: readonly string[]) =>
  waitFor(async () => {
    const was = await row(page, hand);
    await page.waitForTimeout(150);
    const now = await row(page, hand);
    return now.every(({ rect }, i) => rect.x === was[i]!.rect.x) ? now : null;
  }, "the hand at rest");

/** A finger held on the hand's first card until it shows large. */
async function holdFirst(page: Page, hand: readonly string[], size: Size) {
  const cards = await row(page, hand);
  const cdp = await page.context().newCDPSession(page);
  const first = cards[0]!.rect;
  const at = { x: Math.max(first.x + 16, 10), y: first.y + Math.min(first.height, size.height - first.y) / 2 };
  const touch = (type: "touchStart" | "touchMove" | "touchEnd") =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ ...at, id: 1 }] });
  const shows = (id: string, why: string) =>
    waitFor(async () => ((await hoverShown(page)) === id ? true : null), why, 5_000);
  await touch("touchStart");
  await page.waitForTimeout(700);
  await shows(cards[0]!.id, "the card held");
  return {
    cards,
    at,
    shows,
    slideTo: async (x: number) => {
      const from = at.x;
      for (let step = 1; step <= 5; step++) {
        at.x = from + ((x - from) * step) / 5;
        await touch("touchMove");
      }
    },
    lift: async () => {
      await touch("touchEnd");
      await cdp.detach();
    },
  };
}

async function openHand(page: Page, layout: string, size: Size) {
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=hand-drag&tableLayouts=test", { landing: "Board" });
  await waitFor(async () => ((await game(page).catch(() => null))?.hand.length === 6 ? true : null), "the second hand");
  await settle(page);
  return game(page);
}

/** With Long press on Peek while held: every card of the hand, and nothing pressed by the lift. */
export async function slidesAlongTheHand(page: Page, layout: string, size: Size): Promise<void> {
  const errors = trackPageErrors(page);
  await keepLongPress(page, "peek");
  const before = await openHand(page, layout, size);
  const { cards, at, shows, slideTo, lift } = await holdFirst(page, before.hand, size);

  // To each card that is on screen in turn, never under the finger.
  const inSight = cards.filter(({ rect }) => rect.x + 20 < size.width - 44);
  for (const { id, rect } of inSight.slice(1)) {
    await slideTo(rect.x + 16);
    await shows(id, `the card at ${Math.round(rect.x)}`);
    const shown = (await hoverRect(page))!;
    const under = at.x > shown.x && at.x < shown.x + shown.width && at.y > shown.y && at.y < shown.y + shown.height;
    expect(under, "the large card is clear of the finger").toBe(false);
    if (SHOT && id === inSight[2]?.id)
      await page.screenshot({ path: `${SHOT}/peek-slide-${layout}-${size.width}x${size.height}.png` });
  }

  // Resting at the hand's end brings the last card, scrolled in where the row runs past the screen.
  await slideTo(size.width - 3);
  await shows(cards.at(-1)!.id, "the last card");
  await slideTo(3);
  await shows(cards[0]!.id, "back to the first card");
  expect(await isSceneUp(page, "InspectOverlay")).toBe(false);

  // Lifted over another card than the one held: nothing is pressed, played or left up.
  await slideTo((await rowAtRest(page, before.hand))[1]!.rect.x + 16);
  await shows(cards[1]!.id, "the second card");
  await lift();
  await waitFor(async () => ((await hoverShown(page)) === null ? true : null), "the card put away", 5_000);
  await settle(page);
  expect(await isSceneUp(page, "InspectOverlay"), "no sheet").toBe(false);
  expect(await isSceneUp(page, "ChoiceOverlay"), "no question").toBe(false);
  expect(await game(page), "the game has not moved").toEqual(before);
  expect(errors).toEqual([]);
}

/** With Long press on Inspect, a table of loose cards keeps the peek up after the lift: the card slid to, not the one held. */
export async function staysOnTheCardSlidTo(page: Page, layout: string, size: Size): Promise<void> {
  const errors = trackPageErrors(page);
  await keepLongPress(page, "inspect");
  const before = await openHand(page, layout, size);
  const { cards, shows, slideTo, lift } = await holdFirst(page, before.hand, size);
  await slideTo(cards[2]!.rect.x + 16);
  await shows(cards[2]!.id, "the third card");
  await lift();
  await settle(page);
  expect(await hoverShown(page), "still up").toBe(cards[2]!.id);
  // Its Inspect button, at the foot of the screen.
  await page.touchscreen.tap(size.width / 2, size.height - 32);
  await waitFor(async () => ((await isSceneUp(page, "InspectOverlay")) ? true : null), "its Inspect button", 10_000);
  const opened = await page.evaluate(
    () =>
      (
        window as unknown as {
          __mcGame: { scene: { getScene(k: string): { sys: { settings: { data: { instanceId?: string } } } } } };
        }
      ).__mcGame.scene.getScene("InspectOverlay").sys.settings.data.instanceId,
  );
  expect(opened, "opens the card slid to").toBe(cards[2]!.id);
  expect(await game(page), "the game has not moved").toEqual(before);
  expect(errors).toEqual([]);
}

/** The hand held large over the table for a discard has a scroll of its own, which the finger at its end moves. */
export async function slidesAlongTheHeldHand(page: Page, layout: string, size: Size): Promise<void> {
  const errors = trackPageErrors(page);
  await keepLongPress(page, "peek");
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await endTurnOverHandSize(page, 9);
  const before = await game(page);
  const { cards, shows, slideTo, lift } = await holdFirst(page, before.hand, size);
  const last = cards.at(-1)!;
  expect(last.rect.x, "the row runs past the screen").toBeGreaterThan(size.width);
  await slideTo(size.width - 3);
  await shows(last.id, "the last card, scrolled in");
  await lift();
  await waitFor(async () => ((await hoverShown(page)) === null ? true : null), "the card put away", 5_000);
  await settle(page);
  expect(await game(page), "the game has not moved").toEqual(before);
  const picked = await page.evaluate(() =>
    (window as unknown as { __mcChoiceDebug: { selected(): string[] } }).__mcChoiceDebug.selected(),
  );
  expect(picked, "no card picked").toEqual([]);
  expect(errors).toEqual([]);
}
