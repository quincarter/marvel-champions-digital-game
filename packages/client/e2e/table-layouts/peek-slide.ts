import { expect, type Page } from "@playwright/test";
import { isSceneUp, settle, trackPageErrors, waitFor } from "../helpers.js";
import { gameFacts, openApp, type Rect } from "../wave6-helpers-b.js";
import { SHOT } from "../x-men-helpers.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { cardRect, hoverShown } from "./shared.js";

/**
 * A finger that holds a hand card slides along the hand and reads each card it comes to, with Long press on Peek while
 * held (#1856). Each layout's own specs call this with its name. Real touches over CDP: the game sees a finger.
 */

type At = { readonly x: number; readonly y: number };
type Size = { readonly width: number; readonly height: number };

const hoverRect = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { hoverRect(): Rect | null } }).__mcBoardDebug.hoverRect(),
  );

const game = (page: Page) =>
  gameFacts<{ hand: string[]; version: number }>(page, "(s) => ({ hand: s.game.players[0].hand, version: s.version })");

/** The hand's cards from left to right, as they lie now. */
async function row(page: Page, hand: readonly string[]): Promise<readonly { id: string; rect: Rect }[]> {
  const cards = await Promise.all(hand.map(async (id) => ({ id, rect: await cardRect(page, id) })));
  return cards.sort((a, b) => a.rect.x - b.rect.x);
}

export async function slidesAlongTheHand(page: Page, layout: string, size: Size): Promise<void> {
  const errors = trackPageErrors(page);
  await page.addInitScript(() => {
    const saved = JSON.parse(localStorage.getItem("mc-settings") ?? '{"version":1}') as object;
    localStorage.setItem("mc-settings", JSON.stringify({ ...saved, longPressCard: "peek" }));
  });
  await page.setViewportSize(size);
  await keepLayoutIn(page, layout);
  await openApp(page, "screen=board&unlock=all&fixture=hand-drag&tableLayouts=test", { landing: "Board" });
  await waitFor(async () => ((await game(page).catch(() => null))?.hand.length === 6 ? true : null), "the second hand");
  await settle(page);
  const before = await game(page);
  const cards = await row(page, before.hand);

  const cdp = await page.context().newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: At) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at ? [{ ...at, id: 1 }] : [] });
  const shows = (id: string, why: string) =>
    waitFor(async () => ((await hoverShown(page)) === id ? true : null), why, 5_000);

  const first = cards[0]!.rect;
  const y = first.y + Math.min(first.height / 2, (size.height - first.y) / 2);
  let at: At = { x: Math.max(first.x + 16, 10), y };
  const slideTo = async (x: number) => {
    const from = at.x;
    for (let step = 1; step <= 5; step++) {
      at = { x: from + ((x - from) * step) / 5, y };
      await touch("touchMove", at);
    }
  };

  await touch("touchStart", at);
  await page.waitForTimeout(700);
  await shows(cards[0]!.id, "the card held");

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
  await slideTo((await row(page, before.hand))[1]!.rect.x + 16);
  await shows(cards[1]!.id, "the second card");
  await touch("touchEnd");
  await waitFor(async () => ((await hoverShown(page)) === null ? true : null), "the card put away", 5_000);
  await settle(page);
  expect(await isSceneUp(page, "InspectOverlay"), "no sheet").toBe(false);
  expect(await isSceneUp(page, "ChoiceOverlay"), "no question").toBe(false);
  expect(await game(page), "the game has not moved").toEqual(before);
  await cdp.detach();
  expect(errors).toEqual([]);
}
