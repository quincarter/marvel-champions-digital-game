import { expect, test } from "@playwright/test";
import { activeScenes, focusRect, isPhonePage, settle, waitFor, waitForText } from "./helpers.js";
import { openWithoutTouch, phoneViewOn, takesTouchLate, touchFocus } from "./table-layouts/touch-after-load.js";
import { gameFacts, openApp } from "./wave6-helpers-b.js";

/** On the table a new player gets; the other layouts have a spec of their own in their folders. */
test("a page switched to a phone view takes taps and holds without a refresh", async ({ page }) => {
  test.skip(isPhonePage(page), "the phone project's page has touch from the start");
  await takesTouchLate(page, () => expect.poll(() => activeScenes(page)).toContain("InspectOverlay"));
});

test("a page switched to a phone view says Tap, not Click", async ({ page }) => {
  test.skip(isPhonePage(page), "the phone project's page has touch from the start");
  await page.addInitScript(openWithoutTouch);
  // Three ready allies beside the hero and two enemies, so an attack asks who attacks and then for its target.
  await openApp(page, "screen=board&fixture=retaliate-ally", { landing: "Board" });
  await waitFor(() => focusRect(page, "basic:attack"), "the action bar", 60_000);
  expect(await page.evaluate(() => window.__mcGame!.device.input.touch)).toBe(false);
  const cdp = await phoneViewOn(page);

  await touchFocus(page, cdp, "basic:attack");
  await settle(page);
  const hero = await gameFacts<string>(page, "(state) => state.game.players[0].identity.instanceId");
  await touchFocus(page, cdp, `source:${hero}`);
  await waitForText(page, "LEGAL TARGET", { sceneKey: "Board" });
  await settle(page);
  // The line is on the focused target only.
  await page.keyboard.press("ArrowRight");
  await waitForText(page, "Tap to confirm", { sceneKey: "Board" });
});
