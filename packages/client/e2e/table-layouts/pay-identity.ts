import { expect, type Page } from "@playwright/test";
import { focusRect, handInstanceFor, settle, trackPageErrors, waitFor } from "../helpers.js";
import { installWave6Helpers } from "../wave6-helpers-a.js";
import { declineMulligans, gameFacts, openApp, startGame, type Rect } from "../wave6-helpers-b.js";
import { playFromHand, press } from "../x-men-helpers.js";

const WEB_SHOOTER = "01008";

const apart = (a: Rect, b: Rect) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

const hoverRect = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { hoverRect(): Rect | null } }).__mcBoardDebug.hoverRect(),
  );

/** Web-Shooter is paid for with Peter Parker's own resource, picked from the row of cards that can pay. */
export async function payWithIdentity(page: Page, keepLayout: (page: Page) => Promise<unknown>, phone: boolean) {
  const errors = trackPageErrors(page);
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "unlock=all");
  // This seed's opening hand holds Web-Shooter.
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 1 });
  await declineMulligans(page);
  await settle(page);
  const card = (await handInstanceFor(page, WEB_SHOOTER))!;
  await playFromHand(page, phone, card, async () => (await focusRect(page, "payment:cancel")) !== null);
  await settle(page);

  const identity = await page.evaluate(() => {
    const { __mcBoardDebug } = window as unknown as {
      __mcBoardDebug: { paymentView(): { sources: { kind: string; optionId: string }[] } };
    };
    return __mcBoardDebug.paymentView().sources.find((source) => source.kind === "resourceAbility")!.optionId;
  });
  const payer = await waitFor(() => focusRect(page, `payer:${identity}`), "Peter Parker in the row of what can pay");
  await press(page, phone, payer.x + payer.width / 2, payer.y + payer.height / 2);
  await settle(page);

  if (!phone) {
    await page.mouse.move(3, 300);
    await page.mouse.move(payer.x + payer.width / 2, payer.y + payer.height / 2, { steps: 4 });
    const popover = await waitFor(() => hoverRect(page), "the card at the mouse");
    for (const button of ["payment:pay", "payment:cancel"])
      expect(apart(popover, (await focusRect(page, button))!), `the card is clear of ${button}`).toBe(true);
  }

  const pay = (await focusRect(page, "payment:pay"))!;
  await press(page, phone, pay.x + pay.width / 2, pay.y + pay.height / 2);
  await waitFor(
    async () =>
      (await gameFacts<boolean>(
        page,
        `(s) => !s.game.players[0].hand.includes("${card}") && !s.game.players[0].discard.includes("${card}")`,
      )) || null,
    "Web-Shooter in play",
  );
  expect(await gameFacts<number>(page, "(s) => s.game.players[0].hand.length"), "no card was spent").toBe(5);
  expect(errors).toEqual([]);
}
