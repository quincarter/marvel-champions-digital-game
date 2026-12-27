import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor, zoneRect } from "../../helpers.js";
import { declineMulligans, gameFacts, openApp, startGame } from "../../wave6-helpers-b.js";
import { HERO_DECK, keepLayout } from "./helpers.js";

/** A phone that has picked this layout plays on the default placing until there is a phone table of its own (#659). */
test("a phone that picked it gets the default table, tabs and all, and keeps the pick", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await keepLayout(page);
  await openApp(page, "unlock=all");
  await startGame(page, { scenarioId: "rhino", decks: [HERO_DECK], seed: 7 });
  await declineMulligans(page);
  expect(await waitFor(() => zoneRect(page, "tabs"), "the phone's tabs")).toBeTruthy();
  await settle(page);
  // No spot of his own for the villain, and no mat drawn under anything.
  expect(await zoneRect(page, "villain")).toBeNull();
  const mats = await page.evaluate(
    () =>
      (
        window as unknown as {
          __mcGame: { scene: { getScene(k: string): { children: { list: { texture?: { key: string } }[] } } } };
        }
      ).__mcGame.scene
        .getScene("Board")
        .children.list.filter((made) => made.texture?.key.startsWith("table-mat:")).length,
  );
  expect(mats).toBe(0);
  // Drawn and playable: the hero is on it, and the turn's own control.
  const hero = await gameFacts<string>(page, "(s) => s.game.players[0].identity.instanceId");
  expect(await focusRect(page, `card:${hero}`)).not.toBeNull();
  expect(await focusRect(page, "basic:endTurn")).not.toBeNull();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("mc-settings")!).tableLayout)).toBe("playmat");
  expect(errors).toEqual([]);
});
