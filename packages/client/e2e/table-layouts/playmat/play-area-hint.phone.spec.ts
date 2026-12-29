import { expect, test } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { facts, finger } from "../shared.js";
import { centre, openGame } from "./helpers.js";

/** The × beside "Play a card to put it here" (#659) on a phone: a swipe that ends on it presses nothing, a tap does. */
test("a swipe lifted over the × leaves the text, and a tap on it takes the text away", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a real finger");
  const errors = trackPageErrors(page);
  await page.setViewportSize({ width: 375, height: 667 });
  await openGame(page);
  const { swipe, tap } = await finger(page);
  const cross = async () => await focusRect(page, "playAreaHint");
  const at = centre((await cross())!);
  const before = await facts(page);

  // From the hand, up; then across the mat, from the hero's side.
  await swipe({ x: at.x, y: 560 }, at, 30);
  await swipe({ x: at.x - 110, y: at.y }, at, 30);
  await page.waitForTimeout(700);
  await settle(page);
  expect(await cross(), "the × is still there").not.toBeNull();
  expect(await facts(page), "nothing opened or played").toEqual(before);

  await tap(centre((await cross())!));
  await waitFor(async () => ((await cross()) === null ? true : null), "the text is gone");
  expect(errors).toEqual([]);
});
