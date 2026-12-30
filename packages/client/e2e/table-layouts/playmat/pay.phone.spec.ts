/** Paying on a phone: the question at the foot, and the cards that can pay lit where they lie, in the hand and in play. */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { declineMulligans, gameFacts, openApp, startGame } from "../../wave6-helpers-b.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { playFromHand } from "../../x-men-helpers.js";
import { cardRect, cast, centre, expectOnScreen, keepLayout, laidOut, openGame } from "./helpers.js";

/** In the hand of the `drones` table, with no target to ask for before its cost. */
const TENACITY = "i43";

interface Payment {
  readonly paid: number;
  readonly required: number;
  readonly payReady: boolean;
  readonly costReductionOptions: readonly unknown[];
  readonly sources: readonly { readonly instanceId: string; readonly spent: boolean }[];
}

interface Token {
  readonly x: number;
  readonly y: number;
  readonly shown: { readonly token: boolean; readonly shadow: boolean };
}

interface Hook {
  paymentView(): Payment | null;
  allFocusRects(): [string, Rect][];
  firstPlayerToken(): Token;
  passFirstPlayerToken(player: string): void;
}

const debug = <T>(page: Page, read: string) =>
  page.evaluate((code) => {
    const hook = (window as unknown as { __mcBoardDebug: Hook }).__mcBoardDebug;
    return (new Function("hook", `return ${code}`) as (from: Hook) => T)(hook);
  }, read);

const payment = (page: Page) => debug<Payment | null>(page, "hook.paymentView()");
const spent = async (page: Page) =>
  (await payment(page))!.sources.filter((one) => one.spent).map((one) => one.instanceId);

const tap = async (page: Page, at: { x: number; y: number }) => {
  await page.touchscreen.tap(at.x, at.y);
  await settle(page);
};

/** Opens the payment for `named`, or for the first card in hand that costs something, through the sheet a tap on it opens. */
async function startPaying(page: Page, named?: string): Promise<string> {
  const card =
    named ??
    (await gameFacts<string | null>(
      page,
      `(s) => s.legal.actions.legal.find((one) => one.action.kind === "playCard" && one.action.instanceId &&
      s.game.players[0].hand.includes(one.action.instanceId) && (one.payment?.required ?? one.example.payment?.length ?? 0) > 0)
      ?.action.instanceId ?? null`,
    ))!;
  expect(card, "a card that costs something").not.toBeNull();
  await playFromHand(page, true, card, async () => (await payment(page)) !== null);
  await settle(page);
  return card;
}

for (const size of [
  { width: 375, height: 667 },
  { width: 667, height: 375 },
])
  test(`a card is paid for with the lit cards at ${size.width}x${size.height}`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await page.setViewportSize(size);
    await installWave6Helpers(page);
    await openGame(page);
    const { hero } = await cast(page);
    const card = await startPaying(page);
    const owed = (await payment(page))!.required;

    expect(await focusRect(page, "payment:pay"), "nothing to press before the cost is met").toBeNull();
    expectOnScreen(page, (await focusRect(page, "payment:cancel"))!, "Cancel");
    const hand = (await gameFacts<string[]>(page, "(s) => s.game.players[0].hand")).filter((id) => id !== card);
    for (const id of hand) {
      const lies = await cardRect(page, id);
      expectOnScreen(page, lies, "a card to pay with");
      // Upright the buttons stand under the hand, sideways at its right.
      const cancel = (await focusRect(page, "payment:cancel"))!;
      if (size.width < size.height) expect(lies.y + lies.height, "clear of the question").toBeLessThan(cancel.y + 4);
      else expect(lies.x + lies.width, "clear of the question").toBeLessThan(cancel.x);
    }

    if (size.width > size.height) {
      const mat = await cardRect(page, hero);
      const top = Math.min(...(await Promise.all(hand.map((id) => cardRect(page, id)))).map((lies) => lies.y));
      expect(mat.y + mat.height, "the hand stays below the mats").toBeLessThan(top);
    }

    // Peter Parker pays from where he lies on the mat.
    await tap(page, centre(await cardRect(page, hero)));
    expect(await spent(page), "the hero's own resource").toEqual([hero]);
    await tap(page, centre(await cardRect(page, hero)));
    expect(await spent(page), "a second press takes it back").toEqual([]);

    // A swipe over the hand that lifts on a card picks nothing.
    const cdp = await page.context().newCDPSession(page);
    const from = centre(await cardRect(page, hand[0]!));
    const send = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: from.y }] });
    await send("touchStart", from.x);
    for (let step = 1; step <= 8; step++) await send("touchMove", from.x + step * 12);
    await send("touchEnd");
    await settle(page);
    expect(await spent(page), "nothing picked by a swipe").toEqual([]);

    for (const id of hand) {
      if ((await payment(page))!.paid >= owed) break;
      const lies = await cardRect(page, id);
      await tap(page, { x: lies.x + 12, y: lies.y + lies.height / 2 });
      expect(await spent(page), "the card pressed is picked").toContain(id);
    }
    await waitFor(async () => ((await payment(page))!.payReady ? true : null), "Pay to be ready");
    await tap(page, centre((await focusRect(page, "payment:pay"))!));
    await waitFor(async () => ((await payment(page)) === null ? true : null), "the card is paid for");
    expect(await gameFacts<string[]>(page, "(s) => s.game.players[0].hand")).not.toContain(card);
    expect(errors).toEqual([]);
  });

test("a payment with a cost reduction leaves the row of cards out, and the hand keeps its room", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "unlock=all");
  await startGame(page, { scenarioId: "rhino", decks: ["star-lord-leadership"], seed: 4 });
  await declineMulligans(page);
  await settle(page);
  // Star-Lord offers "What could go wrong?" on a card played from hand, in hero form.
  await tap(page, centre((await focusRect(page, "basic:changeForm"))!));
  const card = await startPaying(page);
  expect(await debug<number>(page, "hook.paymentView().costReductionOptions.length")).toBe(1);
  const stops = await debug<string[]>(page, "hook.allFocusRects().map(([key]) => key)");
  expect(stops.filter((key) => key.startsWith("payer:"))).toEqual([]);
  expectOnScreen(page, (await focusRect(page, "payment:cancel"))!, "Cancel");
  const reduction = (await focusRect(page, "bar:0"))!;
  for (const id of await gameFacts<string[]>(page, "(s) => s.game.players[0].hand")) {
    const lies = await focusRect(page, `card:${id}`);
    if (id !== card && lies) expect(lies.y + 44, "a card to pay with, over the box").toBeLessThan(reduction.y);
  }
  expect(errors).toEqual([]);
});

test("the first player token and its shadow leave the table together", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=drones&seats=2", { landing: "Board" });
  await laidOut(page);
  await settle(page);
  const token = () => debug<Token>(page, "hook.firstPlayerToken()");
  await debug(page, 'hook.passFirstPlayerToken("p2")');
  // In flight, and at rest on the other hero.
  for (let look = 0; look < 6; look++) {
    expect((await token()).shown).toEqual({ token: true, shadow: true });
    await page.waitForTimeout(150);
  }
  await settle(page);

  await startPaying(page, TENACITY);
  for (const { instanceId } of (await payment(page))!.sources.slice(0, 2)) {
    const lies = await cardRect(page, instanceId);
    await tap(page, { x: lies.x + 12, y: lies.y + lies.height / 2 });
    expect((await token()).shown, "under the hand raised to pay").toEqual({ token: false, shadow: false });
  }
  await tap(page, centre((await focusRect(page, "payment:cancel"))!));
  expect((await token()).shown, "back once the hand is down").toEqual({ token: true, shadow: true });

  // The table keeps its colors for a pick, the token with it: nothing lies over that hero.
  await tap(page, centre((await focusRect(page, "basic:attack"))!));
  expect(await focusRect(page, "cancel"), "a target is asked for").not.toBeNull();
  expect((await token()).shown, "while a target is picked").toEqual({ token: true, shadow: true });
  await tap(page, centre((await focusRect(page, "cancel"))!));

  await tap(page, centre(await debug<Rect>(page, "hook.logTickerRect()")));
  expect((await token()).shown, "under the log").toEqual({ token: false, shadow: false });
  await tap(page, centre(await debug<Rect>(page, "hook.logTickerRect()")));
  expect((await token()).shown, "back with the table").toEqual({ token: true, shadow: true });
});
