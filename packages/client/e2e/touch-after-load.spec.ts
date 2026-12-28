import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { activeScenes, focusRect, isPhonePage, settle, waitFor } from "./helpers.js";
import { declineMulligans, gameFacts, openApp, startGame } from "./wave6-helpers-b.js";

/**
 * A page that opened with no touch and takes it later: a browser's phone view turned on, or a touchscreen plugged in.
 * Phaser looks for touch only as the page loads unless `main.ts` asks for it, and the table then took no tap until the
 * page was refreshed.
 */

type Point = { readonly x: number; readonly y: number };

/** What a browser's phone view changes on a page already open: its size, its pixel density and touch. */
async function phoneViewOn(cdp: CDPSession): Promise<void> {
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 412,
    height: 924,
    deviceScaleFactor: 2.625,
    mobile: true,
  });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
}

const fingerDown = (cdp: CDPSession, at: Point) =>
  cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...at, id: 1 }] });
const fingerUp = (cdp: CDPSession) => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

const heroForm = (page: Page) => gameFacts<string>(page, "(state) => state.game.players[0].identity.form");

test("a page switched to a phone view takes taps and holds without a refresh", async ({ page }) => {
  test.skip(isPhonePage(page), "the phone project's page has touch from the start");
  await openApp(page, "unlock=all");
  // Read from the machine the browser runs on, and with touch from the start this would pass without the fix.
  const touchAtLoad = await page.evaluate(() => navigator.maxTouchPoints);
  test.skip(touchAtLoad > 0, "this machine takes touch, so the page cannot open without it");
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 7 });
  await declineMulligans(page);
  await settle(page);

  const cdp = await page.context().newCDPSession(page);
  await phoneViewOn(cdp);
  await waitFor(
    () => page.evaluate(() => (window.__mcGame!.scale.gameSize.width === 412 ? true : null)),
    "the table laid out for the phone",
  );
  await settle(page);

  expect(await heroForm(page)).toBe("alterEgo");
  const flip = await waitFor(() => focusRect(page, "basic:changeForm"), "the form button");
  await fingerDown(cdp, { x: flip.x + flip.width / 2, y: flip.y + flip.height / 2 });
  await fingerUp(cdp);
  await expect.poll(() => heroForm(page)).toBe("hero");
  await settle(page);

  const held = await gameFacts<string>(page, "(state) => state.game.players[0].hand[0]");
  const card = await waitFor(() => focusRect(page, `card:${held}`), "the first card in hand");
  await fingerDown(cdp, { x: card.x + 14, y: card.y + card.height / 2 });
  // Before the finger lifts: a hold opens the card, a tap would open it only on the release.
  await expect.poll(() => activeScenes(page)).toContain("InspectOverlay");
  await fingerUp(cdp);
});
