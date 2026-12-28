/** A changed stat stands in the card's own printed burst, and a hand card says what it is worth to spend (#659). */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors } from "../../helpers.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { playFromHand } from "../../x-men-helpers.js";
import { cardRect, cast, centre, laidOut, openGame } from "./helpers.js";
import { icons, stageStats, type Icon } from "../stat-icons.js";

/** The Power of Justice, Energy, Heroic Intuition (Justice, 2), Emergency (Basic) and Self Confidence. */
const HAND = ["01062", "01088", "01065", "01085", "44025"];

const within = (all: readonly Icon[], rect: Rect): string[] =>
  all
    .filter(
      (icon) => icon.x > rect.x && icon.x < rect.x + rect.width && icon.y > rect.y && icon.y < rect.y + rect.height,
    )
    .map((icon) => icon.name)
    .toSorted();

/** What stands on a hand card's own strip, left of the card that lies over it. */
async function worth(page: Page, id: string, hand: readonly string[]): Promise<string[]> {
  const rects = new Map<string, Rect>();
  for (const each of hand) {
    const rect = await focusRect(page, `card:${each}`);
    if (rect) rects.set(each, rect);
  }
  const own = rects.get(id)!;
  const next = Math.min(own.x + own.width, ...[...rects.values()].map((r) => r.x).filter((x) => x > own.x));
  return within(await icons(page), { ...own, width: next - own.x });
}

test("a changed stat in its own burst, and what each hand card pays", async ({ page }) => {
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openGame(page);
  const hand = await stageStats(page, HAND, () => laidOut(page));
  const [power, energy, intuition, emergency, confidence] = hand as [string, string, string, string, string];
  const { villain } = await cast(page);

  // Rhino prints ATK 2 and SCH 1: only the ATK is drawn, a third of the way down his card's left side.
  const rhino = await cardRect(page, villain);
  await expect
    .poll(async () => within(await icons(page), rhino), { message: "Rhino's changed ATK", timeout: 20_000 })
    .toEqual(["inlay/ATK", "number/4"]);
  const inlay = (await icons(page)).find((icon) => icon.name === "inlay/ATK")!;
  expect((inlay.x - rhino.x) / rhino.width).toBeLessThan(0.2);
  expect((inlay.y - rhino.y) / rhino.height).toBeGreaterThan(0.25);
  expect((inlay.y - rhino.y) / rhino.height).toBeLessThan(0.45);

  // The basic powers wear the same bursts, each with its number.
  const attack = (await focusRect(page, "basic:attack")) ?? (await focusRect(page, "basic:recover"));
  expect(within(await icons(page), attack!)).toEqual([
    expect.stringMatching(/^burst\//),
    expect.stringMatching(/^number/),
  ]);

  expect(await worth(page, power, hand)).toEqual(["double/justice-x2", "resource/wild"]);
  expect(await worth(page, energy, hand)).toEqual(["resource/energy", "resource/energy"]);
  expect(await worth(page, emergency, hand)).toHaveLength(1);
  // A hero with no damage: three of the one it prints.
  expect(await worth(page, confidence, hand)).toEqual(["double/pool-x3", "resource/physical"]);

  // Toward a Justice card the double is there, so both resources are, and nothing is promised.
  await playFromHand(page, false, intuition, () =>
    page.evaluate(
      () => (window as unknown as { __mcBoardDebug: { paymentView(): unknown } }).__mcBoardDebug.paymentView() !== null,
    ),
  );
  await settle(page);
  expect(await worth(page, power, hand)).toEqual(["resource/wild", "resource/wild"]);
  expect(await worth(page, intuition, hand), "the card being paid for").toEqual([]);
  // Rhino is dimmed now: a plain shape under his see-through picture keeps the printed number from showing.
  expect(within(await icons(page), rhino)).toEqual(["inlay/ATK", "inlay/ATK", "number/4"]);

  // And they are what the game takes for it.
  const at = centre((await focusRect(page, `card:${power}`))!);
  await page.mouse.click((await focusRect(page, `card:${power}`))!.x + 14, at.y);
  await settle(page);
  expect(
    await page.evaluate(
      () =>
        (
          window as unknown as { __mcBoardDebug: { paymentView(): { paid: number; required: number } } }
        ).__mcBoardDebug.paymentView().paid,
    ),
  ).toBe(2);
  expect(await gameFacts<number>(page, "(s) => s.game.players[0].hand.length")).toBe(HAND.length);
  expect(errors).toEqual([]);
});
