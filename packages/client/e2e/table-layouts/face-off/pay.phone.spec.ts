/** Paying on a phone held sideways, where the question stands at each side of the hand, under each character's numbers. */
import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { installWave6Helpers } from "../../wave6-helpers-a.js";
import { gameFacts, openApp } from "../../wave6-helpers-b.js";
import { playFromHand } from "../../x-men-helpers.js";
import { drawn, keepLayout } from "./helpers.js";

test("paying sideways leaves both characters' numbers in sight", async ({ page }) => {
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 667, height: 375 });
  await installWave6Helpers(page);
  await keepLayout(page);
  await openApp(page, "screen=board&unlock=all&fixture=drones&seats=2", { landing: "Board" });
  await settle(page);
  const card = await gameFacts<string>(
    page,
    `(s) => s.game.players[0].hand.find((id) => /Web-Shooter/.test(s.game.cardPool[s.game.instances[id].cardId]?.name ?? ""))`,
  );
  await playFromHand(page, true, card, async () => (await focusRect(page, "payment:cancel")) !== null);
  await settle(page);

  const question = await waitFor(() => drawn(page, "0 of 1 paid"), "what is owed");
  const cancel = (await focusRect(page, "payment:cancel"))!;
  const mine = (await drawn(page, "DEF"))!;
  const his = (await drawn(page, "SCH"))!;
  expect(mine.y + mine.height, "the hero's numbers").toBeLessThan(question.y);
  expect(his.y + his.height, "the villain's numbers").toBeLessThan(cancel.y);
  expect(errors).toEqual([]);
});
