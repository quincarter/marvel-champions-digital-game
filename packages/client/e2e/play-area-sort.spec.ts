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

  const slides = (): Promise<{ started: number; running: boolean }> =>
    page.evaluate(() =>
      (
        window as unknown as { __mcBoardDebug: { playAreaSlides(): { started: number; running: boolean } } }
      ).__mcBoardDebug.playAreaSlides(),
    );
  expect((await slides()).started, "nothing slid before a press").toBe(0);
  const press = (at: { readonly x: number; readonly y: number }) =>
    phone ? tapAt(page, at.x, at.y) : pressAt(page, at.x, at.y);
  await press(chip);
  await waitFor(async () => ((await order(page)) === "type" ? true : null), "the order to step to by type", 15_000);
  // The cards slide to their new places, and the slide ends with every card in its slot.
  expect((await slides()).started, "the step slid the cards").toBe(1);
  await waitFor(async () => ((await slides()).running ? null : true), "the slide to end", 5_000);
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
