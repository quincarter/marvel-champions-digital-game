/** A decision about the cards in hand, and a cost that exhausts a card in play, asked where the cards lie on a phone. */
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, openApp, type Rect } from "../../wave6-helpers-b.js";
import { tapText } from "../../wave7-deck-builder-helpers.js";
import { boardUp, startDevGame } from "../../x-men-helpers.js";
import { teamUpGone } from "../layout-helpers.js";
import { cardRect, centre, expectOnScreen, hoverShown, keepLayout, laidOut } from "./helpers.js";

const tap = async (page: Page, at: { x: number; y: number }) => {
  await page.touchscreen.tap(at.x, at.y);
  await settle(page);
};
/** A question answers no press for its first moment (`INLINE_ARM_MS`): one meant for what stood there before it. */
const readable = (page: Page) => page.waitForTimeout(600);
const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");

/** A button of the decision, by what a press on it does. */
const stop = (page: Page, key: string) =>
  waitFor(
    () =>
      page.evaluate((name) => {
        const hook = window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } };
        return hook.__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null;
      }, key),
    `the decision's ${key}`,
  );

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`the end of turn discard is picked in the hand at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await keepLayout(page);
    await openApp(page, "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1", { landing: "Board" });
    await laidOut(page);
    await teamUpGone(page);
    await settle(page);
    await tap(page, centre((await focusRect(page, "basic:endTurn"))!));
    await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard");
    await settle(page);

    const hand = await gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
    // The others may be a swipe away: a crowded hand is one row that scrolls.
    for (const id of hand.slice(0, 3)) expectOnScreen(page, await cardRect(page, id), "a card to discard");
    const press = async (id: string) => {
      const lies = await cardRect(page, id);
      await tap(page, { x: lies.x + 12, y: lies.y + lies.height / 2 });
    };
    // A key that puts a held card's peek away does nothing else here either.
    const cdp = await page.context().newCDPSession(page);
    const held = centre(await cardRect(page, hand[1]!));
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [held] });
    await readable(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
    expect(await hoverShown(page), "the card held up").toBe(hand[1]);
    await page.keyboard.press("Escape");
    await settle(page);
    expect(await hoverShown(page), "put away").toBeNull();
    expect(await activeScenes(page), "and no menu opened").not.toContain("PauseOverlay");

    // Picked, taken back, and two picked: nothing goes until Confirm.
    await press(hand[0]!);
    await press(hand[0]!);
    await stop(page, "decline");
    await press(hand[0]!);
    await press(hand[2]!);
    expect(await gameFacts<string[]>(page, "(s) => s.game.players[0].hand")).toEqual(hand);
    await tap(page, centre(await stop(page, "confirm")));
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "the discard answered");
    const gone = await gameFacts<string[]>(page, "(s) => s.game.players[0].discard");
    expect(gone).toEqual(expect.arrayContaining([hand[0], hand[2]]));
    expect(gone).not.toContain(hand[1]);
    expect(errors).toEqual([]);
  });

/** A card of the hand, then Play on its sheet. */
async function play(page: Page, id: string): Promise<void> {
  const lies = await cardRect(page, id);
  await tap(page, { x: lies.x + 10, y: lies.y + lies.height / 2 });
  await waitFor(async () => (await activeScenes(page)).includes("InspectOverlay"), "the card's sheet");
  await settle(page);
  await tapText(page, "InspectOverlay", "Play it");
}

test("a cost of two cards to exhaust asks for each on the table, and Back out leaves the play unmade", async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await keepLayout(page);
  await openApp(page, "unlock=all", { landing: "Title" });
  await startDevGame(page, "startAsOneDevGame");
  await boardUp(page);
  await laidOut(page);
  await teamUpGone(page);
  const [asOne, ironMan, throg] = await gameFacts<string[]>(
    page,
    `(s) => ["23032", "23002", "25014"].map((code) => Object.values(s.game.instances).find((card) =>
      card.cardId === code && (code !== "23032" || s.game.players[0].hand.includes(card.instanceId))).instanceId)`,
  );
  const box = () => focusRect(page, "cancel");
  await play(page, asOne!);
  await waitFor(box, "the first question's box");
  await readable(page);
  // A guardian answers nothing while an avenger is asked for.
  await tap(page, centre(await cardRect(page, throg!)));
  await tap(page, centre((await box())!));
  await waitFor(async () => (await box()) === null, "the question gone");
  await settle(page);

  await play(page, asOne!);
  await waitFor(box, "the first question's box");
  await readable(page);
  await tap(page, centre(await cardRect(page, ironMan!)));
  await waitFor(box, "the second question's box");
  await readable(page);
  await tap(page, centre(await cardRect(page, throg!)));
  await waitFor(() => focusRect(page, "payment:cancel"), "the payment");
  expect(errors).toEqual([]);
});
