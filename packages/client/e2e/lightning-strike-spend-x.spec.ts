import { expect, test, type Page } from "@playwright/test";
import { activeScenes, handInstanceFor, settle, waitFor } from "./helpers.js";
import { installWave6Helpers } from "./wave6-helpers-a.js";
import { declineMulligans, openApp } from "./wave6-helpers-b.js";
import { boardText, bringIntoView, facts, playFromHand, press, pressCard, waitForBoardText } from "./x-men-helpers.js";

/**
 * Issue #1818: Thor's Lightning Strike (06006, cost 1, "Spend X [energy] resources →") paid with a [mental] card for its
 * printed cost and Energy for X. It read "Can't afford" or lost a point of X, and the bar called the X overpaid.
 */

const STRIKE = "06006";
const CHASE = "06013"; // Chase Them Down: 1 [mental]
const ENERGY = "06022"; // 2 [energy]

const villainDamage = (page: Page): Promise<number> =>
  facts(page, (game) => {
    const villain = Object.values(game.instances as Record<string, { cardId: string; damage?: number }>).find((i) =>
      i.cardId.startsWith("01094"),
    );
    return villain?.damage ?? 0;
  });

async function setup(page: Page): Promise<void> {
  await page.evaluate(
    async (hand) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => { store: { start: (cfg: unknown) => Promise<void> } };
      };
      await appSession().store.start({
        scenarioId: "rhino",
        difficulty: "standard",
        players: [{ starterDeckId: "thor-aggression" }],
        seed: 1818,
        stack: { players: { 0: hand } },
      });
      const scenes = (
        window as unknown as {
          __mcGame: {
            scene: {
              getScenes: (a: boolean) => { sys: { settings: { key: string } } }[];
              stop: (k: string) => void;
              start: (k: string) => void;
            };
          };
        }
      ).__mcGame.scene;
      for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
      scenes.start("Board");
    },
    [STRIKE, CHASE, ENERGY],
  );
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "Board is up", 20000);
  await settle(page);
  await declineMulligans(page);
  await settle(page);
  // Hero form: the same command the button sends.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          dispatch: (c: unknown) => Promise<void>;
          state: { legal?: { actions: { legal?: { action: { kind: string }; example: unknown }[] } } };
        };
      };
    };
    const { store } = appSession();
    const flip = store.state.legal?.actions.legal?.find((e) => e.action.kind === "changeForm");
    await store.dispatch(flip!.example);
  });
  await settle(page);
}

test("Lightning Strike: a mental card pays its cost, and all of the energy is X", async ({ page }, info) => {
  test.setTimeout(120_000);
  const phone = info.project.name === "phone";
  await installWave6Helpers(page);
  await openApp(page);
  await setup(page);

  const strike = (await handInstanceFor(page, STRIKE))!;
  await playFromHand(page, phone, strike, async () => (await boardText(page, /^PAYING/i)) !== undefined);
  for (const code of [CHASE, ENERGY]) {
    const id = (await handInstanceFor(page, code))!;
    await bringIntoView(page, `card:${id}`);
    await pressCard(page, phone, id);
  }
  const pay = await waitForBoardText(page, /^pay$/i, "Pay is offered");
  expect(await boardText(page, /Overpaid/i), "X is part of the cost").toBeUndefined();

  const before = await villainDamage(page);
  await press(page, phone, pay.x, pay.y);
  await waitFor(async () => ((await villainDamage(page)) - before === 2 ? true : null), "2 [energy] deal 2 damage");
});
