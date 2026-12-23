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

/**
 * The game with `code` played and used from Deadpool's side. `pick` is the hand card chosen up front, by its code;
 * `spaces` are the columns of Tic-Tac-Toe's energy row filled by earlier uses, before the board is up. `lastBlow`
 * leaves Rhino alone on his last stage with 2 hit points, by Manual adjust.
 */
const useCard = async (
  page: Page,
  which: string,
  code: string,
  { pick, spaces = [], lastBlow = false }: { pick?: string; spaces?: readonly number[]; lastBlow?: boolean } = {},
): Promise<void> => {
  await installWave6Helpers(page);
  await openApp(page);
  await page.evaluate(
    async ({ w, card, columns, last }) => {
      const { appSession } = (await import("/src/session.ts")) as any;
      const mod = (await import(/* @vite-ignore */ "/src/store/dev-qa-deadpool-game.ts" as string)) as any;
      const { store } = appSession();
      await mod.startDeadpoolQaGame(store, w);
      const act = (type: string): Promise<boolean> =>
        store.dispatch(
          store.state.legal.actions.legal
            .map((entry: any) => entry.example)
            .find((c: any) => c.type === type && store.state.game.instances[c.cardInstanceId]?.cardId === card),
        );
      await act("playCard");
      for (const column of columns) {
        await act("useAbility");
        for (let n = 0; n < 10 && store.state.game.pendingChoice; n++) {
          const { options } = store.state.game.pendingChoice;
          const labelled = (label: string) => options.find((option: any) => option.label.startsWith(label));
          const hand = options.find((option: any) => option.optionId.startsWith("hand:"));
          const answer = labelled("Spend an [energy]") ?? labelled(`Column ${column}`) ?? hand ?? options[0];
          await store.resolveChoice([answer.optionId]);
        }
      }
      if (last) {
        const cards = (): any[] => Object.values(store.state.game.instances);
        const adjust = async (adjustment: object): Promise<void> => {
          await store.dispatch({ type: "adjust", playerId: store.state.game.players[0].playerId, adjustment });
          for (let n = 0; n < 10 && store.state.game.pendingChoice; n++)
            await store.resolveChoice([store.state.game.pendingChoice.options[0].optionId]);
        };
        const rhino = cards().find((c) => c.cardId === "01094").instanceId;
        const minions = store.state.game.players[0].playArea.filter(
          (id: string) => store.state.game.instances[id].controllerId === null,
        );
        for (const instanceId of minions) await adjust({ kind: "discardFromPlay", instanceId });
        await adjust({ kind: "damage", instanceId: rhino, amount: 14 });
        await adjust({ kind: "damage", instanceId: rhino, amount: 13 });
      }
      const scenes = (window as any).__mcGame.scene;
      for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
      scenes.start("Board");
    },
    { w: which, card: code, columns: spaces, last: lastBlow },
  );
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

/** The first card the payment sheet offers, once it is up. */
const paymentStop = (page: Page): Promise<string> =>
  waitFor(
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

test("Tic-Tac-Toe: the space tapped is the space the damage lands on", async ({ page, hasTouch }) => {
  test.setTimeout(180_000);
  await useCard(page, "ticTacToe", "44057");
  const touch = hasTouch === true;
  const space = await waitFor(() => rectOf(page, "option:grid:r1c3"), "the grid", 20000);
  expect(Math.min(space.width, space.height), "a space a finger can press").toBeGreaterThanOrEqual(44);
  if (touch) await pressStop(page, touch, "option:grid:r1c3");
  else {
    // With a keyboard: the space shares its row's option with two others, so it is a focus stop of its own.
    const focus = () => page.evaluate(() => (window as any).__mcChoiceDebug?.focusKey() ?? null);
    for (let i = 0; i < 8 && (await focus()) !== "option:grid:r1c3"; i += 1) await page.keyboard.press("ArrowRight");
    expect(await focus()).toBe("option:grid:r1c3");
    await page.keyboard.press("Enter");
  }
  await pressStop(page, touch, "confirm");
  await pressStop(page, touch, await paymentStop(page));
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

for (const viewport of [
  { width: 667, height: 375 },
  { width: 736, height: 414 },
])
  test(`Tic-Tac-Toe: a phone held sideways (${viewport.width}x${viewport.height}) still gets the grid`, async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "a phone's sheet");
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await useCard(page, "ticTacToe", "44057");
    const space = await waitFor(() => rectOf(page, "option:grid:r1c3"), "the grid", 20000);
    expect(space.height).toBeGreaterThanOrEqual(32);
    expect(space.width).toBeGreaterThanOrEqual(44);
    const confirm = await rectOf(page, "confirm");
    expect(confirm.y).toBeGreaterThan(space.y + space.height * 3);
  });

test("Tic-Tac-Toe: the last space of a row is taken without asking, and shown on the grid with the card that paid", async ({
  page,
  hasTouch,
}) => {
  test.setTimeout(180_000);
  await useCard(page, "ticTacToe", "44057", { spaces: [1, 2] });
  const touch = hasTouch === true;
  // One empty space is left in the energy row, so it wears the option's own id.
  const energy = await waitFor(
    () =>
      page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts")) as any;
        const options = appSession().store.state.game.pendingChoice?.options ?? [];
        return options.find((option: any) => option.label.startsWith("Spend an [energy]"))?.optionId ?? null;
      }),
    "the resource asked for",
    20000,
  );
  await pressStop(page, touch, `option:${energy}`);
  await pressStop(page, touch, "confirm");
  // The only card left that can pay starts picked.
  const paid = await paymentStop(page);
  await pressStop(page, touch, "confirm");
  const shown = await waitFor(
    () =>
      page.evaluate(() => {
        const scene = (window as any).__mcGridPlacedDebug;
        return scene ? { placed: scene.placed, paidWith: scene.paidWith, drawn: scene.layout.shown !== null } : null;
      }),
    "the grid with the last token on it",
    15000,
  );
  expect(shown).toMatchObject({ placed: { row: 1, column: 3 }, paidWith: [paid.split(":").at(-1)], drawn: true });
  const scenes = await page.evaluate(() =>
    (window as any).__mcGame.scene.getScenes(true).map((scene: any) => scene.sys.settings.key),
  );
  expect(scenes, "no list of Column 1, 2 and 3 as well").not.toContain("OptionNoticeOverlay");
  // Any press sends it on, to the enemy the damage is dealt to.
  await press(page, touch, 20, 20);
  await waitFor(
    async () => ((await page.evaluate(() => (window as any).__mcGridPlacedDebug ?? null)) === null ? true : null),
    "the scene goes at a press",
    3000,
  );
});

test("Tic-Tac-Toe: a line that wins the game is shown before Game over", async ({ page }) => {
  test.setTimeout(180_000);
  await useCard(page, "ticTacToe", "44057", { spaces: [1, 2], lastBlow: true });
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as any;
    const { store } = appSession();
    for (let n = 0; n < 10 && store.state.game.pendingChoice; n++) {
      const { options } = store.state.game.pendingChoice;
      const energy = options.find((option: any) => option.label.startsWith("Spend an [energy]"));
      const hand = options.find((option: any) => option.optionId.startsWith("hand:"));
      await store.resolveChoice([(energy ?? hand ?? options[0]).optionId]);
    }
  });
  // The board may answer the lone enemy itself, so the win can land a moment after the last answer here.
  await waitFor(
    () =>
      page.evaluate(async () => {
        const { appSession } = (await import("/src/session.ts")) as any;
        return appSession().store.state.game.outcome;
      }),
    "the line ended the game",
    3000,
  );
  await waitFor(() => page.evaluate(() => (window as any).__mcGridPlacedDebug?.placed ?? null), "the line", 3000);
  const gameOver = (): Promise<true | null> =>
    page.evaluate(() => (window as any).__mcGame.scene.isActive("GameOver") || null);
  expect(await gameOver(), "Game over waits for the scene").toBeNull();
  await waitFor(gameOver, "Game over, once the scene is done", 15000);
});

test("Rock, Paper, Scissors: both cards are on screen side by side, and the scene goes by itself", async ({ page }) => {
  test.setTimeout(180_000);
  await useCard(page, "rockPaperScissors", "44056", { pick: "44014" });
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
  const strips = await page.evaluate(() => (window as any).__mcBoardDebug.millStrips());
  expect(strips, "the discard is not shown a second time in the table's strip").toBe(0);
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
