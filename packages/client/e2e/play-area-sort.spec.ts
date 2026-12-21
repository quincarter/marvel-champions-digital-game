import { expect, test, type Page } from "@playwright/test";
import {
  activeScenes,
  findText,
  installPageHelpers,
  pressAt,
  settle,
  tapAt,
  waitFor,
  zoneRect,
  type TextMatch,
} from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";
import { swipeOver } from "./global-stats-helpers.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1584 (@ZanVanSer): a play area with copies of a card played apart reads messy. The play area's Sort button
 * steps through the orders (`Settings.playAreaOrder`), and every sorted order puts copies side by side. The
 * `play-area-order` fixture with `copies=1` puts Spider-Man's whole deck of allies, supports and upgrades in play, the
 * last card first (`store/dev-order-surge-game.ts`).
 */

const sortChip = async (page: Page, words: string): Promise<TextMatch> =>
  waitFor(
    async () => {
      const [match] = await findText(page, words, "Board");
      return match ?? null;
    },
    `the "${words}" button`,
    30_000,
  );

const order = (page: Page): Promise<string> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { settings: { playAreaOrder: string } };
    };
    return appSession().settings.playAreaOrder;
  });

/** The names of the play area's cards, left to right, and the engine's own list. */
const drawn = (page: Page): Promise<{ names: string[]; engine: string[] }> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              players: { playArea: string[] }[];
              instances: Record<string, { cardId: string }>;
              cardPool: Record<string, { name: string }>;
            };
          };
        };
      };
    };
    const debug = (window as unknown as { __mcBoardDebug: { playAreaDrawn(): string[] } }).__mcBoardDebug;
    const game = appSession().store.state.game;
    const nameOf = (id: string): string => game.cardPool[game.instances[id]!.cardId]?.name ?? id;
    return {
      names: debug.playAreaDrawn().map(nameOf),
      engine: [...game.players[0]!.playArea],
    };
  });

/** How many Sort slides have started, and whether one is under way (`view/play-area-shuffle.ts`). */
interface Slides {
  readonly started: number;
  readonly running: boolean;
  /** Where the last slide's first draw put each card on screen. */
  readonly firstDraw: Record<string, number>;
}
const slides = (page: Page): Promise<Slides> =>
  page.evaluate(() =>
    (window as unknown as { __mcBoardDebug: { playAreaSlides(): Slides } }).__mcBoardDebug.playAreaSlides(),
  );

/** Whether any card's copies are drawn apart. */
const split = (names: readonly string[]): boolean =>
  names.some((name, index) => index > 0 && names.indexOf(name) < index - 1 && names[index - 1] !== name);

test("issue #1584: the play area's Sort button puts copies side by side, and a swipe that lifts on it does nothing", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=play-area-order&copies=1&order=played");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const before = await drawn(page);
  expect(split(before.names), "copies entered play apart").toBe(true);
  const chip = await sortChip(page, "AS PLAYED");

  if (phone) {
    // A swipe along the row that lifts over the button scrolls the row and never presses it (#227).
    const zone = (await zoneRect(page, "playArea"))!;
    await swipeOver(
      page,
      { x: chip.x - 160, y: zone.y + zone.height / 2, width: 0, height: 0 },
      { ...chip, width: 0, height: 0 },
    );
    await settle(page);
    expect(await order(page)).toBe("played");
    // And a swipe that starts on the button scrolls the row like anywhere else in the zone, pressing nothing.
    const scrollX = (): Promise<number> =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcBoardDebug: { playAreaScroll(): { scrollX: number } } }
          ).__mcBoardDebug.playAreaScroll().scrollX,
      );
    const from = await scrollX();
    await swipeOver(page, { ...chip, width: 0, height: 0 }, { x: chip.x - 200, y: chip.y, width: 0, height: 0 });
    await settle(page);
    expect(await scrollX()).toBeGreaterThan(from);
    expect(await order(page)).toBe("played");
  }

  if (!phone) {
    // A short mouse drag that stays on the button scrolls the row, and its release on the button presses nothing: the
    // press is the drag's (the button's `suppressClick`), though it never left the button.
    const scrollX = (): Promise<number> =>
      page.evaluate(
        () =>
          (
            window as unknown as { __mcBoardDebug: { playAreaScroll(): { scrollX: number } } }
          ).__mcBoardDebug.playAreaScroll().scrollX,
      );
    const from = await scrollX();
    const half = Math.min(40, chip.w / 2 - 6);
    await page.mouse.move(chip.x + half, chip.y);
    await page.mouse.down();
    for (let step = 1; step <= 10; step += 1) await page.mouse.move(chip.x + half - (step * 2 * half) / 10, chip.y);
    await page.mouse.up();
    await settle(page);
    expect(await scrollX(), "the drag scrolled the row").toBeGreaterThan(from);
    expect(await order(page)).toBe("played");
  }

  const press = (at: { readonly x: number; readonly y: number }) =>
    phone ? tapAt(page, at.x, at.y) : pressAt(page, at.x, at.y);
  await press(chip);
  await waitFor(async () => ((await order(page)) === "type" ? true : null), "the order to step to by type", 15_000);
  // The suite runs with Reduce motion on, which skips the slide (the slide's own test is below).
  expect((await slides(page)).started, "Reduce motion skips the slide").toBe(0);
  await settle(page);
  const byType = await drawn(page);
  expect(split(byType.names), "copies side by side").toBe(false);
  // Only the table changes: the engine keeps the order the cards entered play.
  expect(byType.engine).toEqual(before.engine);

  const name = `play-area-sort-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });

  // Each press steps on: cost, aspect, name, then back to as played.
  for (const [words, next] of [
    ["TYPE", "cost"],
    ["COST", "aspect"],
    ["ASPECT", "name"],
    ["NAME", "played"],
  ] as const) {
    await press(await sortChip(page, `SORT: ${words}`));
    await waitFor(async () => ((await order(page)) === next ? true : null), `the order to step to ${next}`, 15_000);
    await settle(page);
    if (next !== "played") expect(split((await drawn(page)).names), next).toBe(false);
  }
  expect((await drawn(page)).names).toEqual(before.names);

  if (!phone) {
    // The keyboard reaches it too: Tab walks the route to the button, and Enter steps the order.
    const focused = (): Promise<string | null> =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey(),
      );
    for (let step = 0; step < 80 && (await focused()) !== "playAreaSort"; step += 1) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
    }
    expect(await focused()).toBe("playAreaSort");
    await page.keyboard.press("Enter");
    await waitFor(async () => ((await order(page)) === "type" ? true : null), "Enter to step to by type", 15_000);
  }
  expect(errors).toEqual([]);
});

test.describe("with motion on", () => {
  test.use({ reducedMotion: "no-preference" });

  test("issue #1584: a Sort step slides the cards to their new places, and the slide ends with each in its slot", async ({
    page,
  }, info) => {
    test.skip(info.project.name === "phone", "the slide is the same on every layout; desktop covers it");
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await installPageHelpers(page);
    await page.goto("/?screen=board&fixture=play-area-order&copies=1&order=played");
    await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
    await settle(page, { quietMs: 600, maxMs: 6000 });
    expect((await slides(page)).started, "nothing slid before a press").toBe(0);
    const chip = await sortChip(page, "AS PLAYED");
    // Scroll the row first: a scroll moves the strip without a redraw, and the slide's first draw must still show each
    // card where it is on screen, not where it was before the scroll.
    const zone = (await zoneRect(page, "playArea"))!;
    await page.mouse.move(zone.x + zone.width / 2, zone.y + zone.height / 2);
    await page.mouse.wheel(0, 400);
    await settle(page);
    const before = await page.evaluate(() => {
      const debug = (
        window as unknown as {
          __mcBoardDebug: {
            playAreaDrawn(): string[];
            playAreaScroll(): { scrollX: number };
            hitRect(id: string): { x: number; width: number } | null;
          };
        }
      ).__mcBoardDebug;
      const widest = Math.max(...debug.playAreaDrawn().map((id) => debug.hitRect(id)?.width ?? 0));
      return {
        scrollX: debug.playAreaScroll().scrollX,
        // Only cards wholly in view: a clipped card's hit rect is cut to the zone.
        cards: debug
          .playAreaDrawn()
          .map((id) => ({ id, rect: debug.hitRect(id) }))
          .filter((card) => card.rect !== null && card.rect.width === widest)
          .map((card) => ({ id: card.id, x: card.rect!.x })),
      };
    });
    expect(before.scrollX, "the wheel scrolled the row").toBeGreaterThan(0);
    expect(before.cards.length).toBeGreaterThan(0);
    await pressAt(page, chip.x, chip.y);
    await waitFor(async () => ((await order(page)) === "type" ? true : null), "the order to step to by type", 15_000);
    const slide = await slides(page);
    expect(slide.started, "the step slid the cards").toBe(1);
    for (const card of before.cards) {
      expect(slide.firstDraw[card.id], `${card.id} starts its slide where it was`).toBeCloseTo(card.x, 0);
    }
    await waitFor(async () => ((await slides(page)).running ? null : true), "the slide to end", 5_000);
    expect(split((await drawn(page)).names), "copies side by side").toBe(false);
    expect(errors).toEqual([]);
  });

  test("issue #1584: the hand's Sort step slides the hand's cards from where they were", async ({ page }, info) => {
    test.skip(info.project.name === "phone", "the slide is the same on every layout; desktop covers it");
    test.setTimeout(180_000);
    const errors = trackErrors(page);
    await installPageHelpers(page);
    await page.goto("/?screen=board&fixture=play-area-order&copies=1&order=played");
    await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
    await settle(page, { quietMs: 600, maxMs: 6000 });
    const read = () =>
      page.evaluate(() => {
        const debug = (
          window as unknown as {
            __mcBoardDebug: {
              handDrawn(): string[];
              hitRect(id: string): { x: number; width: number } | null;
              focusRect(key: string): { x: number; y: number; width: number; height: number } | null;
              handSlides(): { started: number; running: boolean; firstDraw: Record<string, number> };
            };
          }
        ).__mcBoardDebug;
        return {
          cards: debug.handDrawn().map((id) => ({ id, x: debug.hitRect(id)?.x ?? null })),
          chip: debug.focusRect("handSort"),
          slides: debug.handSlides(),
        };
      });
    const before = await read();
    expect(before.slides.started, "nothing slid before a press").toBe(0);
    expect(before.chip, "the hand's Sort button").not.toBeNull();
    await pressAt(page, before.chip!.x + before.chip!.width / 2, before.chip!.y + before.chip!.height / 2);
    await waitFor(
      async () => ((await handNow(page)).order === "type" ? true : null),
      "the hand to sort by type",
      15_000,
    );
    const during = await read();
    expect(during.slides.started, "the step slid the hand").toBe(1);
    for (const card of before.cards) {
      if (card.x === null) continue;
      expect(during.slides.firstDraw[card.id], `${card.id} starts its slide where it was`).toBeCloseTo(card.x, 0);
    }
    await waitFor(async () => ((await read()).slides.running ? null : true), "the slide to end", 5_000);
    // Once the slide ends each card's tap area is on its slot: left to right in the sorted order, none overlapping,
    // and the cards that moved have new places.
    const after = await read();
    const moved = after.cards.filter((card) => before.cards.find((b) => b.id === card.id)?.x !== card.x);
    expect(moved.length, "the sort moved cards").toBeGreaterThan(0);
    const placed = after.cards.filter((card) => card.x !== null).map((card) => card.x!);
    for (let i = 1; i < placed.length; i += 1) {
      expect(placed[i]!, "each card sits right of the one before it").toBeGreaterThan(placed[i - 1]!);
    }
    const widths = await page.evaluate(() => {
      const debug = (
        window as unknown as {
          __mcBoardDebug: { handDrawn(): string[]; hitRect(id: string): { x: number; width: number } | null };
        }
      ).__mcBoardDebug;
      return debug.handDrawn().map((id) => debug.hitRect(id));
    });
    // Every card wholly in view is on its slot: the gaps between neighbours are all the same. A slide that stopped
    // short, even near its end, leaves them uneven (ease-out).
    const widest = Math.max(...widths.map((rect) => rect?.width ?? 0));
    const gaps: number[] = [];
    for (let i = 1; i < widths.length; i += 1) {
      const a = widths[i - 1];
      const b = widths[i];
      if (!a || !b || a.width !== widest || b.width !== widest) continue;
      expect(b.x, "no two cards overlap").toBeGreaterThanOrEqual(a.x + a.width - 1);
      gaps.push(b.x - (a.x + a.width));
    }
    expect(gaps.length, "neighbours in view to measure").toBeGreaterThan(1);
    for (const gap of gaps) expect(Math.abs(gap - gaps[0]!), "every card on its slot").toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
});

/** The names of the hand's cards, left to right, the engine's own hand, and the hand order setting. */
const handNow = (page: Page): Promise<{ names: string[]; engine: string[]; order: string }> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        settings: { handOrder: string };
        store: {
          state: {
            game: {
              players: { hand: string[] }[];
              instances: Record<string, { cardId: string }>;
              cardPool: Record<string, { name: string }>;
            };
          };
        };
      };
    };
    const debug = (window as unknown as { __mcBoardDebug: { handDrawn(): string[] } }).__mcBoardDebug;
    const game = appSession().store.state.game;
    const nameOf = (id: string): string => game.cardPool[game.instances[id]!.cardId]?.name ?? id;
    return {
      names: debug.handDrawn().map(nameOf),
      engine: [...game.players[0]!.hand],
      order: appSession().settings.handOrder,
    };
  });

test("issue #1584: the hand's Sort button puts copies side by side, and a swipe of the hand that lifts on it does nothing", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  const phone = info.project.name === "phone";
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=play-area-order&copies=1&order=played");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const before = await handNow(page);
  expect(before.order).toBe("played");
  expect(split(before.names), "the opening hand holds copies apart").toBe(true);
  const chip = await sortChip(page, "AS DRAWN");

  if (phone) {
    // A swipe along the hand that lifts over the button scrolls the hand and never presses it (#227).
    const zone = (await zoneRect(page, "hand"))!;
    await swipeOver(
      page,
      { x: chip.x - 150, y: zone.y + zone.height / 2, width: 0, height: 0 },
      { ...chip, width: 0, height: 0 },
    );
    await settle(page);
    expect((await handNow(page)).order).toBe("played");
  }

  await (phone ? tapAt(page, chip.x, chip.y) : pressAt(page, chip.x, chip.y));
  await waitFor(
    async () => ((await handNow(page)).order === "type" ? true : null),
    "the hand to step to by type",
    15_000,
  );
  await settle(page);
  const byType = await handNow(page);
  expect(split(byType.names), "copies side by side").toBe(false);
  // Only the table changes: the engine keeps the hand in the order it was drawn.
  expect(byType.engine).toEqual(before.engine);
  // The play area keeps its own order.
  expect(await order(page)).toBe("played");

  const name = `hand-sort-${phone ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  if (SHOT) await page.screenshot({ path: `${SHOT}/${name}` });

  if (!phone) {
    // The keyboard reaches it too: Tab walks the route to the button, and Enter steps the order.
    const focused = (): Promise<string | null> =>
      page.evaluate(() =>
        (window as unknown as { __mcBoardDebug: { focusedKey(): string | null } }).__mcBoardDebug.focusedKey(),
      );
    for (let step = 0; step < 80 && (await focused()) !== "handSort"; step += 1) {
      await page.keyboard.press("Tab");
      await page.waitForTimeout(60);
    }
    expect(await focused()).toBe("handSort");
    await page.keyboard.press("Enter");
    await waitFor(
      async () => ((await handNow(page)).order === "cost" ? true : null),
      "Enter to step to by cost",
      15_000,
    );
  }
  expect(errors).toEqual([]);
});
