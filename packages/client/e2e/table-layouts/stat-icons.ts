/** What the specs of the stat and resource icons (#659) share between the layouts. */
import { expect, type Page } from "@playwright/test";
import { focusRect, settle, waitFor, zoneRect } from "../helpers.js";
import type { Rect } from "../wave6-helpers-b.js";

/** Fourteen cards that make something: doubles of three kinds, two and three of a resource, and cards that wait. */
export const FULL_HAND = [
  "01062",
  "42022",
  "44025",
  "01088",
  "01065",
  "01055",
  "01089",
  "01085",
  "01062",
  "01088",
  "42022",
  "01090",
  "01065",
  "01085",
];

/** The running game with these cards in hand and +2 ATK on the villain. Answers the hand's instance ids. */
export async function stageStats(
  page: Page,
  hand: readonly string[],
  laidOut: () => Promise<unknown>,
): Promise<string[]> {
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
  }, hand);
  await laidOut();
  await waitFor(() => focusRect(page, `card:${ids[0]}`), "the staged hand", 30_000);
  await settle(page);
  return ids;
}

export interface Icon {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Every picture of the icon sheet on the table now, by name, with its middle. */
export const icons = (page: Page) =>
  page.evaluate(() => {
    const found: unknown[] = [];
    const visit = (list: any[]): void => {
      for (const each of list) {
        if (!each.visible) continue;
        if (each.name?.startsWith("icon:")) {
          const { centerX, centerY, left, right, top, bottom } = each.getBounds();
          found.push({ name: each.name.slice(5), x: centerX, y: centerY, left, right, top, bottom });
        }
        if (each.list) visit(each.list);
      }
    };
    visit((window as any).__mcGame.scene.getScene("Board").children.list);
    return found;
  }) as Promise<Icon[]>;

/** Every card in sight says what it makes, and no tile lies under the next card or a tag. */
export async function expectTilesInSight(page: Page, hand: readonly string[]): Promise<void> {
  // The row scrolls: a card past its end is drawn, and cut off there.
  const row = (await zoneRect(page, "hand"))!;
  const end = Math.min(row.x + row.width, page.viewportSize()!.width);
  const cards: Rect[] = [];
  for (const id of hand) {
    const rect = await focusRect(page, `card:${id}`);
    if (rect) cards.push(rect);
  }
  cards.sort((a, b) => a.x - b.x);
  const tiles = (await icons(page)).filter((icon) => /^(resource|double)\//.test(icon.name));
  const tags = await page.evaluate(() => {
    const ctx = (window as any).__mcGame.scene.getScene("Board");
    const found: { text: string; left: number; right: number; top: number; bottom: number }[] = [];
    const visit = (list: any[]): void => {
      for (const each of list) {
        if (!each.visible || each.alpha === 0) continue;
        if (each.list) visit(each.list);
        if (each.type !== "Text" || !/\p{L}{2}/u.test(each.text)) continue;
        const { left, right, top, bottom } = each.getBounds();
        found.push({ text: each.text, left, right, top, bottom });
      }
    };
    visit(ctx.children.list);
    return found;
  });
  let seen = 0;
  for (const [index, card] of cards.entries()) {
    const next = cards[index + 1]?.x ?? card.x + card.width;
    // The first card is lifted over the ones after it, and one it covers has nothing to show.
    const from = index === 0 ? card.x : Math.max(card.x, cards[0]!.x + cards[0]!.width);
    if (card.x < 0 || next > end || next - from < 20) continue;
    seen++;
    const own = tiles.filter(({ left, y }) => left >= from && left < next && y > card.y && y < card.y + card.height);
    expect(own.length, `card ${index} says what it makes`).toBeGreaterThan(0);
    for (const tile of own) {
      expect(tile.right, `${tile.name} on card ${index} clears the next card`).toBeLessThanOrEqual(next + 0.5);
      const over = tags.filter(
        (tag) =>
          tag.left < tile.right - 0.5 &&
          tag.right > tile.left + 0.5 &&
          tag.top < tile.bottom - 0.5 &&
          tag.bottom > tile.top + 0.5,
      );
      expect(over, `${tile.name} on card ${index} is clear of the tags`).toEqual([]);
    }
  }
  expect(seen, "cards in sight").toBeGreaterThan(4);
}
