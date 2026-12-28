/**
 * The end-of-turn discard on a table of loose cards: the hand lifts off the table and is held large, cards are picked
 * there, and the panel under them holds Discard, Keep all and Nevermind. No sheet covers the table. Each layout's own
 * spec calls this with its way of opening the app.
 */
import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickFocus, focusRect, pressEndTurn, settle, trackPageErrors, waitFor } from "../helpers.js";
import { declineMulligans, gameFacts, openApp, startGame, type Rect } from "../wave6-helpers-b.js";
import { teamUpGone } from "./layout-helpers.js";
import { cardRect, centre, expectOnScreen } from "./shared.js";

/** A question answers no press for its first moment (`INLINE_ARM_MS`), and the hand takes its moment to come up. */
const ready = async (page: Page) => {
  await settle(page);
  await page.waitForTimeout(600);
};
const pending = (page: Page) => gameFacts<string | null>(page, "(s) => s.game.pendingChoice?.prompt.kind ?? null");
const handOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].hand");
const discardOf = (page: Page) => gameFacts<string[]>(page, "(s) => s.game.players[0].discard");

/** A button of the decision, by what a press on it does; null while it cannot be pressed. */
const answer = (page: Page, key: "confirm" | "decline") =>
  page.evaluate((name) => {
    const hook = window as unknown as { __mcChoiceDebug: { allRects(): [string, Rect | null][] } };
    return hook.__mcChoiceDebug.allRects().find(([each]) => each === name)?.[1] ?? null;
  }, key);

/** A press on the strip of a card that no neighbor covers. */
const press = async (page: Page, id: string) => {
  const at = await cardRect(page, id);
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 3);
  await ready(page);
};

/** The hero's hand made `count` cards, from or back to the top of their own deck: the fixture deals a fixed hand. */
const resizeHand = (page: Page, count: number) =>
  page.evaluate(async (size) => {
    const { appSession } = (await import("/src/session.ts" as string)) as {
      appSession: () => { store: { state: { game: { players: { hand: string[]; deck: string[] }[] } } } };
    };
    const player = appSession().store.state.game.players[0]!;
    const all = [...player.hand, ...player.deck];
    Object.assign(player, { hand: all.slice(0, size), deck: all.slice(size) });
  }, count);

async function endTurn(page: Page, query: string, count: number): Promise<void> {
  await openApp(page, query, { landing: "Board" });
  await waitFor(() => focusRect(page, "basic:endTurn"), "the first turn");
  await teamUpGone(page);
  await resizeHand(page, count);
  await settle(page);
  await pressEndTurn(page);
  await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard");
  await ready(page);
}

const FIXTURE = "screen=board&unlock=all&fixture=play-area-full&cards=6&enemies=1";
/** Tony Stark's, the fixture's hero. */
const HAND_SIZE = 6;

export function heldDiscardTests(keepLayout: (page: Page) => Promise<unknown>): void {
  const sizes = [
    { width: 375, height: 667, cards: 15 },
    { width: 768, height: 1024, cards: 9 },
    { width: 412, height: 924, cards: 6 },
    { width: 1024, height: 768, cards: 5 },
    { width: 1440, height: 900, cards: 5 },
    { width: 2560, height: 957, cards: 1 },
  ];
  for (const { width, height, cards } of sizes)
    test(`the discard is picked from the hand held large at ${width}x${height}, ${cards} in hand`, async ({ page }) => {
      test.setTimeout(150_000);
      const errors = trackPageErrors(page);
      await page.setViewportSize({ width, height });
      await keepLayout(page);
      await endTurn(page, FIXTURE, cards);

      const hand = await handOf(page);
      expect(hand).toHaveLength(cards);
      // Over the hand size some must go, and "Keep all" is not offered.
      const required = Math.max(0, cards - HAND_SIZE);
      const first = await cardRect(page, hand[0]!);
      expectOnScreen(page, first, "the first card");
      expect(first.width, "large enough to read").toBeGreaterThanOrEqual(72);
      expect(first.y + first.height, "off the foot, over its panel").toBeLessThan(height - 60);
      expect(await answer(page, "confirm"), "Discard waits for a pick").toBeNull();
      expect((await answer(page, "decline")) !== null, "Keep all").toBe(required === 0);

      // Picked and taken back: nothing has gone, and Discard waits again.
      await press(page, hand[0]!);
      expect((await answer(page, "decline")) !== null, "Keep all stays beside it").toBe(required === 0);
      await press(page, hand[0]!);
      expect(await answer(page, "confirm")).toBeNull();
      for (const id of hand.slice(0, Math.max(1, required))) await press(page, id);
      expect(await handOf(page), "nothing goes before Discard").toEqual(hand);
      const discard = centre((await answer(page, "confirm"))!);
      await page.mouse.click(discard.x, discard.y);
      await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "the discard answered");
      expect(await discardOf(page)).toContain(hand[0]);
      expect(errors).toEqual([]);
    });

  test("a finger's swipe along a crowded hand scrolls it and picks nothing", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await keepLayout(page);
    await endTurn(page, FIXTURE, 15);
    const hand = await handOf(page);
    const before = await cardRect(page, hand[1]!);
    const cdp = await page.context().newCDPSession(page);
    const from = centre(before);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
    for (let step = 1; step <= 10; step++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: from.x - step * 15, y: from.y }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await ready(page);
    expect((await cardRect(page, hand[1]!)).x, "the row moved").toBeLessThan(before.x - 40);
    expect(await answer(page, "confirm"), "and nothing was picked").toBeNull();
    expect(await pending(page)).toBe("discardDownToHandSize");
    expect(errors).toEqual([]);
  });

  test("Keep all goes on with the whole hand, and Nevermind goes back to the turn", async ({ page }) => {
    test.setTimeout(200_000);
    const errors = trackPageErrors(page);
    await keepLayout(page);
    await openApp(page, "unlock=all");
    await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 3 });
    await declineMulligans(page);
    await settle(page);
    const hand = await handOf(page);
    const version = await gameFacts<number>(page, "(s) => s.version");

    await pressEndTurn(page);
    await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard");
    await ready(page);
    await clickFocus(page, "handBack");
    await waitFor(async () => (await pending(page)) === null, "back on the turn");
    await settle(page);
    expect(await handOf(page)).toEqual(hand);
    expect(await gameFacts<number>(page, "(s) => s.version")).toBe(version);

    // The keys: G is Keep all, as it is Decline on the sheet.
    await pressEndTurn(page);
    await waitFor(async () => (await pending(page)) === "discardDownToHandSize", "the discard again");
    await ready(page);
    expect(await activeScenes(page)).toContain("ChoiceOverlay");
    await page.keyboard.press("g");
    await waitFor(async () => (await pending(page)) !== "discardDownToHandSize", "kept");
    expect(await discardOf(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
