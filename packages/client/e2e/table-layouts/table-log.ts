import { expect, type Page } from "@playwright/test";
import { activeScenes, isSceneUp, settle, waitFor } from "../helpers.js";
import { continueRect } from "../overlay-helpers.js";
import { hook, openApp, startGame, type Rect } from "../wave6-helpers-b.js";
import { keepLayoutIn } from "./layout-helpers.js";
import { centre } from "./shared.js";

/** The new tables' game log (#659), for the tests of every layout that shows it. */

export const tableLog = (page: Page, scene = "Board") => page.locator(`#mc-ui [data-scene=${scene}] mc-table-log`);

/**
 * Rhino against Spider-Man through two villain phases, to a turn with a move made: the store plays (nothing here is
 * about pressing the table), and the table draws and tells it all, each phase shown to its end.
 */
export async function playToThirdTurn(page: Page, layout: string, query = "unlock=all"): Promise<void> {
  await keepLayoutIn(page, layout);
  await openApp(page, query);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 2026 });
  const deadline = Date.now() + 90_000;
  let made: string | null = null;
  // Every second attack is defended, however long the table takes to show each.
  for (let asked = 0, turns = 0; made === null;) {
    if (Date.now() > deadline) throw new Error("the game did not get to a move in its third turn");
    const at = await page.evaluate(
      async (defend) => {
        const { appSession } = (await import("/src/session.ts" as string)) as {
          // The dev session, read as a player's client reads it.
          appSession: () => { store: any };
        };
        const store = appSession().store;
        const { game, legal } = store.state;
        if (!legal || legal.actions.kind === "none") return "wait";
        if (legal.actions.kind === "choice") {
          const { choice } = legal.actions;
          const hero = choice.options.find((o: any) => o.optionId === game.players[0].identity.instanceId);
          const attack = choice.prompt.kind === "declareDefender" && hero;
          const defends = attack && defend;
          await store.resolveChoice(
            defends ? [hero.optionId] : choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId),
          );
          return attack ? "defense" : "played";
        }
        return `turn ${game.round}`;
      },
      asked % 2 === 1,
    );
    if (at === "defense") asked++;
    if (at === "defense" || at === "played") continue;
    if (await isSceneUp(page, "VillainPhaseOverlay")) {
      const next = await continueRect(page);
      if (next) {
        const { x, y } = centre(next);
        await page.mouse.click(x, y);
      }
      await settle(page);
      if (at === "wait") continue;
      if (await isSceneUp(page, "VillainPhaseOverlay")) continue;
    }
    if (at === "wait") {
      await page.waitForTimeout(100);
      continue;
    }
    const last = at === "turn 3";
    const move = await page.evaluate(
      async (ends) => {
        const { appSession } = (await import("/src/session.ts" as string)) as { appSession: () => { store: any } };
        const store = appSession().store;
        const entries = store.state.legal.actions.legal;
        const hero = store.state.game.players[0].identity.form === "hero";
        const wanted = ["changeForm", "basicThwart", "basicAttack", "playCard"];
        const move = entries.find(
          (e: any) => wanted.includes(e.action.kind) && !(e.action.kind === "changeForm" && hero),
        );
        const chosen = ends || !move ? entries.find((e: any) => e.action.kind === "endTurn") : move;
        await store.dispatch(chosen.example);
        return chosen.action.kind as string;
      },
      !last && turns % 4 === 3,
    );
    turns++;
    if (last && move !== "endTurn") made = move;
  }
  // What the tests of taking it back count on.
  expect(made).toBe("playCard");
  await waitFor(async () => !(await activeScenes(page)).includes("VillainPhaseOverlay"), "the table again");
  await settle(page);
}

/** Opens the log from the title bar's line. */
export async function openLog(page: Page, touch: boolean): Promise<void> {
  const line = await waitFor(() => hook<Rect | null>(page, "__mcBoardDebug", "logTickerRect"), "the log's line");
  const { x, y } = centre(line);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
  await tableLog(page).waitFor({ state: "visible" });
  await settle(page);
}
