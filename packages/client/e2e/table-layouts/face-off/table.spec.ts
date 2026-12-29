import { expect, test, type Page } from "@playwright/test";
import {
  clickFocus,
  focusRect,
  isSceneUp,
  pressAt,
  pressEndTurn,
  pressKey,
  settle,
  trackPageErrors,
  waitFor,
} from "../../helpers.js";
import { gameFacts } from "../../wave6-helpers-b.js";
import { changing, pickBehind } from "../layout-helpers.js";
import { closeTableView, LAYOUT, openPicked, rectOf } from "./helpers.js";

/**
 * Face-off (#659) on a wide screen and on an upright tablet: the hero on one side, the villain on the other, and a game
 * that is played on them.
 */

const TABLET = { width: 820, height: 1180 };

const villainDamage = (page: Page) =>
  gameFacts<number>(page, "(s) => s.game.instances[s.game.villains[0].instanceId].damage");

test("stands the hero against the villain, and the villain takes a basic attack on his side", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openPicked(page);
  await closeTableView(page);

  const [hero, villain, cards] = [
    await rectOf(page, "me"),
    await rectOf(page, "villain"),
    await rectOf(page, "playArea"),
  ];
  expect(hero.x + hero.width).toBeLessThanOrEqual(cards.x + 1);
  expect(cards.x + cards.width).toBeLessThanOrEqual(villain.x + 1);

  await clickFocus(page, "basic:changeForm");
  await settle(page);
  const before = await villainDamage(page);
  await pressKey(page, "z");
  await waitFor(async () => ((await villainDamage(page)) > before ? true : null), "the attack on the villain");
  expect(errors).toEqual([]);
});

test("asks for a target in the villain's corner, and takes a press on his side for an answer", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  // Two villains, so a basic attack has to ask which.
  await openPicked(page, "tower-defense");
  await closeTableView(page);
  const [villain, hand] = [await rectOf(page, "villain"), await rectOf(page, "hand")];
  const inCorner = async (): Promise<void> => {
    const cancel = await waitFor(() => focusRect(page, "cancel"), "a way out of the question");
    expect(cancel.x).toBeGreaterThan(hand.x + hand.width);
    expect(cancel.y).toBeGreaterThan(villain.y + villain.height * 0.6);
  };

  await clickFocus(page, "basic:changeForm");
  await settle(page);
  const damage = () =>
    gameFacts<number>(page, "(s) => s.game.villains.reduce((n, v) => n + s.game.instances[v.instanceId].damage, 0)");
  await pressKey(page, "z");
  await inCorner();
  await pressKey(page, "Escape");
  await waitFor(async () => ((await focusRect(page, "cancel")) ? null : true), "the question is gone");
  expect(await damage()).toBe(0);

  // The active villain is the whole side: a press anywhere on it is a press on him.
  await pressKey(page, "z");
  await inCorner();
  const active = await gameFacts<string>(page, "(s) => s.game.villains[0].instanceId");
  await clickFocus(page, `card:${active}`);
  await waitFor(async () => ((await damage()) > 0 ? true : null), "the attack on the villain picked");
  expect(errors).toEqual([]);
});

for (const size of [null, TABLET]) {
  test(`keeps the table in view through the villain phase, ${size ? "over its foot" : "beside it"}`, async ({
    page,
  }) => {
    test.setTimeout(150_000);
    if (size) await page.setViewportSize(size);
    const errors = trackPageErrors(page);
    await openPicked(page);
    await closeTableView(page);
    const full = await rectOf(page, "villain");
    await pressEndTurn(page);
    // The discard at the end of the turn comes first.
    // (Asked on the table, with the hand held large: G is "Keep all".)
    if (await isSceneUp(page, "ChoiceOverlay")) await page.keyboard.press("g");

    const screen = page.viewportSize()!;
    const docked = await waitFor(async () => {
      const [hero, villain, hand] = [
        await rectOf(page, "me"),
        await rectOf(page, "villain"),
        await rectOf(page, "hand"),
      ];
      const moved = size ? hand.y + hand.height < screen.height * 0.8 : villain.x + villain.width < full.x + full.width;
      return moved ? { hero, villain } : null;
    }, "the villain phase docked");
    expect(docked.hero.x).toBeGreaterThanOrEqual(0);
    expect(docked.hero.x + docked.hero.width).toBeLessThan(docked.villain.x + docked.villain.width);
    expect(errors).toEqual([]);
  });
}

test.describe("with motion on", () => {
  test.use({ reducedMotion: "no-preference" });

  test("a press during the way in ends it, and the next one reaches the table", async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    await openPicked(page);
    await closeTableView(page);
    await expect(changing(page)).toHaveCount(0);
    const id = await gameFacts<string>(page, "(s) => s.game.villains[0].instanceId");
    const rect = await waitFor(() => focusRect(page, `card:${id}`), "the villain on his side");
    const inspected = () => page.evaluate(() => window.__mcGame!.scene.isActive("InspectOverlay") || null);
    const pressVillain = () => pressAt(page, rect.x + rect.width / 2, rect.y + rect.height * 0.4);

    await pickBehind(page, "classic");
    await expect(changing(page)).toHaveCount(1);
    await expect(changing(page)).toHaveCount(0);
    await settle(page);
    // The sides are on their way in: the press ends that and no more.
    await pickBehind(page, LAYOUT);
    await expect(changing(page)).toHaveCount(1);
    await pressVillain();
    await expect(changing(page), "the way in ends at once").toHaveCount(0, { timeout: 400 });
    await page.waitForTimeout(700);
    expect(await inspected()).toBeNull();
    await pressVillain();
    await waitFor(inspected, "the villain's card, opened from his side");
    expect(errors).toEqual([]);
  });
});

test("on an upright tablet a press beside the slanted edge opens the character whose picture it is on", async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 820, height: 1180 });
  await openPicked(page);
  await closeTableView(page);
  const [hero, villain] = [await rectOf(page, "me"), await rectOf(page, "villain")];
  const inspected = () =>
    page.evaluate(() => {
      const { sys } = window.__mcGame!.scene.getScene("InspectOverlay");
      return sys.isActive() ? (sys.settings.data as { instanceId: string }).instanceId : null;
    });
  const ids = await gameFacts<string[]>(
    page,
    "(s) => [s.game.players[0].identity.instanceId, s.game.villains[0].instanceId]",
  );
  // The hero's side is at its widest at the top, where the villain's is at its narrowest.
  const y = hero.y + 8;
  for (const [x, id] of [
    [hero.x + hero.width - 10, ids[0]],
    [villain.x + villain.width / 2, ids[1]],
  ] as const) {
    await pressAt(page, x, y);
    await waitFor(async () => ((await inspected()) === id ? true : null), `${id} opened from ${x},${y}`);
    await page.keyboard.press("Escape");
    await waitFor(async () => ((await inspected()) === null ? true : null), "it closed again");
  }
});
