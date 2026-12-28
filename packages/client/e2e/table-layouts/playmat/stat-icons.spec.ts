/** A changed stat stands in the card's own printed burst, and a hand card says what it is worth to spend (#659). */
import { expect, test, type Page } from "@playwright/test";
import { focusRect, settle, trackPageErrors, waitFor } from "../../helpers.js";
import { gameFacts, type Rect } from "../../wave6-helpers-b.js";
import { playFromHand } from "../../x-men-helpers.js";
import { cardRect, cast, centre, laidOut, openGame } from "./helpers.js";

/** The Power of Justice, Energy, Heroic Intuition (Justice, 2) and Emergency (Basic). */
const HAND = ["01062", "01088", "01065", "01085"];

/** The game with `HAND` in hand and +2 ATK on Rhino. Answers the hand's instance ids. */
async function stage(page: Page): Promise<string[]> {
  const ids = await page.evaluate(async (codes) => {
    /* oxlint-disable typescript/no-explicit-any */
    const session = (await import("/src/session.ts" as string)) as any;
    const { DevStateHost } = (await import("/src/engine/dev-state-host.ts" as string)) as any;
    const { POOL_CARDS, POOL_DEPS } = (await import("/src/content/pool.ts" as string)) as any;
    const { config, game } = session.appSession().store.state;
    const seat = game.players[0];
    const hand = [...seat.hand, ...seat.deck].slice(0, codes.length) as string[];
    const villain = game.villains[0].instanceId;
    const cards = codes.map((code) => POOL_CARDS.find((card: any) => card.id === code));
    const staged = {
      ...game,
      cardPool: { ...game.cardPool, ...Object.fromEntries(cards.map((card) => [card.id, card])) },
      instances: {
        ...game.instances,
        ...Object.fromEntries(hand.map((id, i) => [id, { ...game.instances[id], cardId: codes[i] }])),
      },
      players: [
        {
          ...seat,
          hand,
          deck: [...seat.hand, ...seat.deck].filter((id: string) => !hand.includes(id)),
        },
      ],
      lastingEffects: [
        ...game.lastingEffects,
        {
          id: "e2e-atk",
          kind: "statModifier",
          stat: "atk",
          amount: { kind: "const", value: 2 },
          scope: { selfInstanceId: villain, controllerId: null, event: null, bindings: {} },
          targets: [villain],
          duration: { kind: "whileInPlay" },
        },
      ],
    };
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    await session.appSession().store.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
    return hand;
  }, HAND);
  await laidOut(page);
  await waitFor(() => focusRect(page, `card:${ids[0]}`), "the staged hand", 30_000);
  await settle(page);
  return ids;
}

interface Icon {
  readonly name: string;
  readonly x: number;
  readonly y: number;
}

/** Every picture of the icon sheet on the table now, by name, with its middle. */
const icons = (page: Page) =>
  page.evaluate(() => {
    const found: { name: string; x: number; y: number }[] = [];
    const visit = (list: any[]): void => {
      for (const each of list) {
        if (!each.visible) continue;
        if (each.name?.startsWith("icon:")) {
          const { centerX, centerY } = each.getBounds();
          found.push({ name: each.name.slice(5), x: centerX, y: centerY });
        }
        if (each.list) visit(each.list);
      }
    };
    visit((window as any).__mcGame.scene.getScene("Board").children.list);
    return found;
  }) as Promise<Icon[]>;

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
  const hand = await stage(page);
  const [power, energy, intuition, emergency] = hand as [string, string, string, string];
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

  expect(await worth(page, power, hand)).toEqual(["double/justice-x2", "resource/wild"]);
  expect(await worth(page, energy, hand)).toEqual(["resource/energy", "resource/energy"]);
  expect(await worth(page, emergency, hand)).toHaveLength(1);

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
