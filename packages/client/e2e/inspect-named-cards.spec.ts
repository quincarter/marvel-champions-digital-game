import { expect, test, type Page } from "@playwright/test";
import { swipeOver } from "./global-stats-helpers.js";
import { settle } from "./helpers.js";
import { installPad, PAD, padTap, padWake } from "./pad-e2e-helpers.js";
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
  await namedChipsIn(page, "40197");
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
  await namedChipsIn(page, "60021");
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

/**
 * The named cards' chips are on the sheet. They arrive after it: the name index is built in a worker, which no frame or
 * layout settling waits for, so a walk begun before them goes round a sheet that does not have them yet.
 */
const namedChipsIn = (page: Page, cardId: string): Promise<void> =>
  expect(page.locator(`${PAGE} [data-stop="chip:cardId:${cardId}"]`).first()).toBeAttached({ timeout: 30_000 });

/** The focus route's stop, as the canvas test hooks report it. */
const focusedStop = (page: Page): Promise<string | null> =>
  page.evaluate(
    () =>
      (window as unknown as { __mcFocusState?: Record<string, () => { focus: string | null }> }).__mcFocusState?.[
        "InspectOverlay"
      ]?.().focus ?? null,
  );

/** Opens Inspect on a printed card as the answer to a decision: Establish Safehouse names Safehouse, which names it not. */
async function openOneWay(page: Page): Promise<void> {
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
      choice: { optionId: "safehouse", label: "Take this card" },
    });
  });
  await expect(page.locator(PAGE).getByText("Take this card").first()).toBeVisible();
  // The sheet re-lays out when the card's scan arrives.
  await settle(page, { quietMs: 500, maxMs: 4000 });
}

test("issue #1679: Back returns from a card that does not name the first one, with its decision", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await openOneWay(page);

  const select = page.locator(PAGE).getByText("Take this card").first();
  const back = page.locator(`${PAGE} [data-stop="back"]`).first();
  await expect(back).toHaveCount(0);
  const chip = page.locator(`${PAGE} [data-stop="chip:cardId:40197"]`).first();
  await chip.scrollIntoViewIfNeeded();
  const at = (await chip.boundingBox())!;
  await press(page, phone, at.x + at.width / 2, at.y + at.height / 2);

  await expect(back).toBeVisible();
  await expect(select).toHaveCount(0);
  await settle(page, { quietMs: 500, maxMs: 4000 });
  const box = (await back.boundingBox())!;
  await press(page, phone, box.x + box.width / 2, box.y + box.height / 2);

  await expect(select).toBeVisible();
  await expect(back).toHaveCount(0);
  await expect(chip).toBeAttached();
  expect(errors).toEqual([]);
});

test("issue #1679: on a phone, a swipe that lifts over a chip or Back opens nothing (#227), and a chip's card opens at its top", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "phone", "a finger on a phone");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await openOneWay(page);

  const body = page.locator(`${PAGE} mc-inspect-sheet .body`);
  const chip = page.locator(`${PAGE} [data-stop="chip:cardId:40197"]`).first();
  const back = page.locator(`${PAGE} [data-stop="back"]`).first();
  const box = async (of: typeof chip) => (await of.boundingBox())!;
  await chip.scrollIntoViewIfNeeded();
  // Sideways, so the body stays put and the finger lifts over the chip itself.
  const onChip = await box(chip);
  await swipeOver(page, { ...onChip, x: onChip.x > 160 ? onChip.x - 120 : onChip.x + 120 }, onChip);
  await settle(page, { quietMs: 400, maxMs: 2500 });
  await expect(back, "the swipe over the chip did not press it").toHaveCount(0);

  await chip.scrollIntoViewIfNeeded();
  const at = await box(chip);
  await page.touchscreen.tap(at.x + at.width / 2, at.y + at.height / 2);
  await expect(back).toBeVisible();
  await settle(page, { quietMs: 500, maxMs: 4000 });
  expect(await body.evaluate((el) => el.scrollTop), "the chip's card opens at its top").toBe(0);

  const onBack = await box(back);
  await swipeOver(page, { ...onBack, y: onBack.y + 160 }, onBack);
  await settle(page, { quietMs: 400, maxMs: 2500 });
  await expect(back, "the swipe over Back did not press it").toBeVisible();

  // A chip for the card's own other side turns it over in place, from its top too.
  await back.click();
  const turned = page.locator(`${PAGE} [data-stop="chip:cardId:40191b"]`).first();
  await turned.scrollIntoViewIfNeeded();
  await turned.click();
  await settle(page, { quietMs: 500, maxMs: 4000 });
  await expect(turned, "the other side is the one shown").toHaveCount(0);
  expect(await body.evaluate((el) => el.scrollTop), "the side turned to opens at its top").toBe(0);
  expect(errors).toEqual([]);
});

test("issue #1679: a controller opens a chip with A and comes back with B before B closes", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "controller route");
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  await installPad(page);
  await openOneWay(page);
  await padWake(page);
  await namedChipsIn(page, "40197");

  // Down past the keyword chip to the named cards' row, then along it: its chips sit side by side.
  for (let i = 0; i < 6 && !(await focusedStop(page))?.startsWith("chip:cardId:"); i += 1) await padTap(page, PAD.down);
  for (let i = 0; i < 4 && (await focusedStop(page)) !== "chip:cardId:40197"; i += 1) await padTap(page, PAD.right);
  expect(await focusedStop(page)).toBe("chip:cardId:40197");
  await padTap(page, PAD.a);
  const back = page.locator(`${PAGE} [data-stop="back"]`).first();
  await expect(back).toBeVisible();

  await padTap(page, PAD.b);
  await expect(page.locator(PAGE).getByText("Take this card").first()).toBeVisible();
  await expect(back).toHaveCount(0);
  await padTap(page, PAD.b);
  await expect(page.locator(PAGE)).toHaveCount(0);
  expect(errors).toEqual([]);
});
