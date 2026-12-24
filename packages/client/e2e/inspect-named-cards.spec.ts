import { expect, test } from "@playwright/test";
import { settle } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { press } from "./x-men-helpers.js";

/**
 * Issue #1679: a card whose text names another card ("put the Safehouse support into play") gave no way to read it.
 * Inspect now lists the named cards as chips: Establish Safehouse names Safehouse Established and Safehouse, and the
 * Safehouse chip opens that card. Pressed with a real mouse click on the desktop and a real touch tap on the phone.
 */

const PAGE = '#mc-ui [data-scene="InspectOverlay"] mc-inspect-page';

test("issue #1679: Inspect on Establish Safehouse opens the Safehouse card its text names", async ({ page }, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "screen=seats&unlock=all", { landing: "Seats" });
  await settle(page);

  await page.evaluate(() => {
    const game = (
      window as unknown as {
        __mcGame: { scene: { getScene(key: string): { scene: { launch(key: string, data: unknown): void } } } };
      }
    ).__mcGame;
    game.scene.getScene("Seats").scene.launch("InspectOverlay", {
      card: { cardId: "40191a", face: { kind: "front" } },
    });
  });

  const chip = page.locator(`${PAGE} [data-stop="chip:cardId:40197"]`).first();
  await expect(chip).toHaveText("Safehouse");
  await expect(page.locator(`${PAGE} [data-stop="chip:cardId:40191b"]`).first()).toBeAttached();
  // The sheet re-lays out when the card's scan arrives: find the chip after that.
  await settle(page, { quietMs: 500, maxMs: 4000 });
  await chip.scrollIntoViewIfNeeded();
  const box = (await chip.boundingBox())!;
  await press(page, phone, box.x + box.width / 2, box.y + box.height / 2);

  await expect(page.locator(PAGE).getByText("Heal 2 damage from your identity").first()).toBeVisible();
  await expect(chip).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("issue #1679: the keyboard reaches a named card's chip, and the decision's button returns with the card", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "keyboard route");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page, "screen=seats&unlock=all", { landing: "Seats" });
  await settle(page);
  await page.evaluate(() => {
    const game = (
      window as unknown as {
        __mcGame: { scene: { getScene(key: string): { scene: { launch(key: string, data: unknown): void } } } };
      }
    ).__mcGame;
    // Cloak (60020) names Dagger (60021), and Dagger names Cloak: there and back.
    game.scene.getScene("Seats").scene.launch("InspectOverlay", {
      card: { cardId: "60020", face: { kind: "front" } },
      choice: { optionId: "cloak", label: "Take this card" },
    });
  });
  const select = page.locator(PAGE).getByText("Take this card").first();
  await expect(select).toBeVisible();
  await settle(page, { quietMs: 500, maxMs: 4000 });

  const focused = (): Promise<string | null> =>
    page.evaluate(
      () =>
        (window as unknown as { __mcFocusState?: Record<string, () => { focus: string | null }> }).__mcFocusState?.[
          "InspectOverlay"
        ]?.().focus ?? null,
    );
  const walkTo = async (key: string): Promise<void> => {
    for (let i = 0; i < 20 && (await focused()) !== key; i += 1) await page.keyboard.press("Tab");
    expect(await focused()).toBe(key);
  };
  await walkTo("chip:cardId:60021");
  await page.keyboard.press("Enter");
  await expect(page.locator(`${PAGE} [data-stop="chip:cardId:60020"]`).first()).toBeAttached();
  await expect(select).toHaveCount(0);

  await walkTo("chip:cardId:60020");
  await page.keyboard.press("Enter");
  await expect(select).toBeVisible();
  // Back on the card, nothing is focused: Enter takes it.
  await settle(page, { quietMs: 500, maxMs: 4000 });
  await page.keyboard.press("Enter");
  await expect(page.locator(PAGE)).toHaveCount(0);
  expect(errors).toEqual([]);
});
