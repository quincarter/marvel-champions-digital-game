import { expect, test } from "@playwright/test";
import { activeScenes, settle } from "./helpers.js";
import { installWave6Helpers, revealStop, routeStops, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * A swipe that lifts over a Briefing deck row must not open Deck edit: opening it can discard the
 * composed attempt. Only a tap on the row does (the no-tap-on-lift rule, issue #227; `onTap`).
 */
test("a touch that lifts on a Briefing deck row opens nothing; a tap opens the deck", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "touch only");
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await page.goto("/?unlock=all&screen=campaign-briefing&campaign=trors");
  await waitForScene(page, "CampaignBriefing");
  await settle(page);
  // What's different in this mission stands above the decks, so on a phone they start below the fold.
  await revealStop(page, "deck-seat-1", "CampaignBriefing");
  await settle(page);
  const deckRow = async () =>
    (await routeStops(page, "CampaignBriefing"))?.stops.find((stop) => stop.key === "deck-seat-1");
  const row = await deckRow();
  expect(row, "the first deck row").toBeTruthy();
  expect(row!.rect.y + row!.rect.height, "the row on screen").toBeLessThan(page.viewportSize()!.height);
  const target = { x: row!.rect.x + row!.rect.width / 2, y: row!.rect.y + row!.rect.height / 2 };

  const cdp = await page.context().newCDPSession(page);
  // Sideways along the row, well past the tap slop, from the row to the row: the page scrolls with a finger that moves
  // up or down, and the row with it. The browser takes the swipe (pointercancel), so what counts is that nothing opens.
  const from = { x: row!.rect.x + 20, y: target.y };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    const x = from.x + ((target.x - from.x) * i) / 10;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: target.y, id: 1 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await settle(page);
  expect((await deckRow())?.rect, "the finger lifted over the row").toEqual(row!.rect);
  // Deck edit hands over to the deck builder at once, so a swipe that opened it would show as either.
  const afterSwipe = await activeScenes(page);
  expect(afterSwipe).not.toContain("CampaignDeckEdit");
  expect(afterSwipe).not.toContain("DeckBuilder");

  await page.touchscreen.tap(target.x, target.y);
  // Deck edit only loads the run and hands over to the deck builder, too quickly to catch it on the way.
  await waitForScene(page, "DeckBuilder");
  expect(errors).toEqual([]);
});
