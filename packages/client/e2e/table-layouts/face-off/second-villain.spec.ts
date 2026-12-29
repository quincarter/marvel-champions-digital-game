import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle } from "../../helpers.js";
import { PAD, installPad, padTap, padWake } from "../../pad-e2e-helpers.js";
import { padTo } from "../layout-helpers.js";
import { attackSecond, opened, twoVillains, type Press } from "../second-villain.js";
import { cardRect, centre, finger } from "../shared.js";
import { keepLayout, unreached } from "./helpers.js";

/** Two villains share the villain's side (#659): the second is over the active one, with what is attached to him. */

const at = async (page: Page, key: string) => centre((await focusRect(page, key))!);

/** Hits the second villain where he lies on the side, then opens the card attached to him. */
async function playedWith(page: Page, game: Awaited<ReturnType<typeof twoVillains>>, press: Press): Promise<void> {
  const { second, attached, errors } = game;
  const him = await cardRect(page, second);
  expect(him.x + him.width, "he reaches the table's edge, as the side does").toBeCloseTo(page.viewportSize()!.width, 0);
  await attackSecond(page, second, press);
  await settle(page);
  await press(`card:${attached}`);
  await opened(page, attached, "the attached card");
  expect(errors).toEqual([]);
}

test("a mouse hits the second villain on the shared side, and opens the card attached to him", async ({ page }) => {
  test.setTimeout(150_000);
  const game = await twoVillains(page, keepLayout);
  await playedWith(page, game, async (key) => {
    const { x, y } = await at(page, key);
    await page.mouse.click(x, y);
  });
});

test.describe("by finger", () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test("a finger hits the second villain on the shared side, and opens the card attached to him", async ({ page }) => {
    test.setTimeout(150_000);
    const game = await twoVillains(page, keepLayout);
    const { tap } = await finger(page);
    await playedWith(page, game, async (key) => tap(await at(page, key)));
  });
});

test("a pad hits the second villain on the shared side, and opens the card attached to him", async ({ page }) => {
  test.setTimeout(180_000);
  await installPad(page);
  const game = await twoVillains(page, keepLayout);
  await padWake(page);
  expect(await unreached(page)).toEqual([]);
  await playedWith(page, game, async (key) => {
    await padTo(page, key);
    await padTap(page, PAD.a);
  });
});
