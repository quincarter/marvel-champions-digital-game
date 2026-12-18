import { expect, test, type Page } from "@playwright/test";
import { pressAt, settle, waitFor } from "./helpers.js";
import { trackErrors, installWave6Helpers } from "./wave6-helpers-a.js";
import { declineMulligans, hook, openApp, startGame, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * Issue #1560: with the language set to Spanish, the game log's lines read in Spanish (the guide's terms), the viewer
 * in the second person, and the card names a line prints are still links.
 */

const tickerRect = (page: Page): Promise<Rect | null> => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect");
const logOpen = (page: Page): Promise<boolean | null> => hook<boolean>(page, "__mcBoardDebug", "logOpen");

const dispatch = (page: Page, command: unknown): Promise<unknown> =>
  page.evaluate(async (c) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { dispatch: (c: unknown) => Promise<boolean> } };
    };
    return appSession().store.dispatch(c);
  }, command);

/** Spider-Man's basic attack on Rhino: a damage line that names both cards. */
const attackVillain = (page: Page): Promise<unknown> =>
  page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: { game: { players: { identity: { instanceId: string } }[]; villains: { instanceId: string }[] } };
          dispatch: (c: unknown) => Promise<boolean>;
        };
      };
    };
    const { store } = appSession();
    const game = store.state.game;
    return store.dispatch({
      type: "basicAttack",
      playerId: "p1",
      attackerInstanceId: game.players[0]!.identity.instanceId,
      targetInstanceId: game.villains[0]!.instanceId,
    });
  });

const lines = (page: Page) => page.locator("#mc-ui [data-scene=Board] mc-game-log .text");
const links = (page: Page) => page.locator("#mc-ui [data-scene=Board] mc-game-log .text .card");

test("issue #1560: the game log reads in Spanish", async ({ page }, info) => {
  test.setTimeout(150_000);
  const phone = info.project.name === "phone";
  await page.addInitScript(() => localStorage.setItem("mc-settings", '{"cardLanguage":"es"}'));
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 3 });
  await declineMulligans(page, "Rechazar");
  await dispatch(page, { type: "changeForm", playerId: "p1" });
  await settle(page);
  await attackVillain(page);
  await settle(page);

  const ticker = await waitFor(() => tickerRect(page), "the log's line in the title bar", 15_000);
  const x = ticker.x + ticker.width / 2;
  const y = ticker.y + ticker.height / 2;
  if (phone) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y);
  await settle(page);
  expect(await logOpen(page), "the log is open").toBe(true);

  const text = (await lines(page).allTextContents()).join("\n");
  expect(text, "the round line").toContain("Empieza la ronda");
  expect(text, "the attack's damage line").toMatch(/recibió \d+ de daño/);
  expect(text, "no English sentence for the same lines").not.toMatch(/\btook \d+ damage\b|\bRound \d+ begins\b/);
  await expect(links(page).first(), "the Spanish lines still link card names").toBeVisible();
  if (SHOT) await page.screenshot({ path: `${SHOT}/log-spanish-${info.project.name}.png` });
  expect(errors).toEqual([]);
});
