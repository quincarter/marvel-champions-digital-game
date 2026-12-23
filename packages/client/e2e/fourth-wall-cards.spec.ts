import { expect, test, type Page } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
import { boardUp, press } from "./x-men-helpers.js";

/**
 * Tic-Tac-Toe's grid and Rock, Paper, Scissors' versus scene at the phone's size as well as the desktop's (issue
 * #1655). The cards are played and used through the store, so what is pressed here is only the two new screens;
 * `wave7-deadpool-cards.spec.ts` plays both cards by hand from the desktop board.
 */

/** The game with `code` played and used from Deadpool's side; `pick` is the hand card chosen up front, by its code. */
const useCard = async (page: Page, which: string, code: string, pick?: string): Promise<void> => {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(async (w) => {
    const { appSession } = (await import("/src/session.ts")) as any;
    const mod = (await import(/* @vite-ignore */ "/src/store/dev-qa-deadpool-game.ts" as string)) as any;
    await mod.startDeadpoolQaGame(appSession().store, w);
    const scenes = (window as any).__mcGame.scene;
    for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
    scenes.start("Board");
  }, which);
  await boardUp(page);
  await page.evaluate(
    async ({ card, chosen }) => {
      const { appSession } = (await import("/src/session.ts")) as any;
      const { store } = appSession();
      const codeOf = (id: string): string => store.state.game.instances[id]?.cardId;
      const command = (type: string): any =>
        store.state.legal.actions.legal
          .map((entry: any) => entry.example)
          .find((example: any) => example.type === type && codeOf(example.cardInstanceId) === card);
      await store.dispatch(command("playCard"));
      const hand = store.state.game.players[0].hand as string[];
      const costChoices = chosen ? { pick: [hand.find((id) => codeOf(id) === chosen)] } : undefined;
      await store.dispatch({ ...command("useAbility"), ...(costChoices ? { costChoices } : {}) });
    },
    { card: code, chosen: pick ?? null },
  );
};

const rectOf = (page: Page, key: string) =>
  page.evaluate(
    (k) => ((window as any).__mcChoiceDebug?.allRects() ?? []).find(([id]: [string]) => id === k)?.[1] ?? null,
    key,
  );

const pressStop = async (page: Page, touch: boolean, key: string): Promise<void> => {
  const rect = await waitFor(() => rectOf(page, key), `the sheet shows ${key}`, 15000);
  await press(page, touch, rect.x + rect.width / 2, rect.y + rect.height / 2);
};

test("Tic-Tac-Toe: the space tapped is the space the damage lands on", async ({ page, hasTouch }) => {
  test.setTimeout(180_000);
  await useCard(page, "ticTacToe", "44057");
  const touch = hasTouch === true;
  const space = await waitFor(() => rectOf(page, "option:grid:r1c3"), "the grid", 20000);
  expect(Math.min(space.width, space.height), "a space a finger can press").toBeGreaterThanOrEqual(44);
  await pressStop(page, touch, "option:grid:r1c3");
  await pressStop(page, touch, "confirm");
  const card = await waitFor(
    () =>
      page.evaluate(
        () =>
          ((window as any).__mcChoiceDebug?.allRects() ?? [])
            .map(([id]: [string]) => id)
            .find((id: string) => id.startsWith("option:hand:")) ?? null,
      ),
    "a card to pay with",
    15000,
  );
  await pressStop(page, touch, card);
  await pressStop(page, touch, "confirm");
  // Each column is now an option of its own; the space tapped first is already picked, so only Confirm is pressed.
  await waitFor(() => rectOf(page, "option:2"), "the grid again, for the space", 15000);
  await pressStop(page, touch, "confirm");
  await waitFor(
    () =>
      page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts")) as any;
        const { game } = appSession().store.state;
        const grid = Object.values(game.instances).find((i: any) => i.cardId === "44057") as any;
        return grid.counters?.r1c3 === 1 ? true : null;
      }),
    "the damage on row 1, column 3",
    15000,
  );
});

test("Rock, Paper, Scissors: both cards are on screen side by side, and the scene goes by itself", async ({ page }) => {
  test.setTimeout(180_000);
  await useCard(page, "rockPaperScissors", "44056", "44014");
  const versus = await waitFor(
    () =>
      page.evaluate(() => {
        const shown = (window as any).__mcRpsVersusDebug;
        return shown ? { result: shown.result, chosen: shown.chosenRect, discarded: shown.discardedRect } : null;
      }),
    "the versus scene",
    15000,
  );
  const { width } = page.viewportSize()!;
  expect(versus.result).toBe("win");
  expect(versus.chosen.x).toBeGreaterThanOrEqual(0);
  expect(versus.chosen.x + versus.chosen.width).toBeLessThan(versus.discarded.x);
  expect(versus.discarded.x + versus.discarded.width).toBeLessThanOrEqual(width);
  await waitFor(
    async () => ((await page.evaluate(() => (window as any).__mcRpsVersusDebug ?? null)) === null ? true : null),
    "the scene goes by itself",
    10000,
  );
});
