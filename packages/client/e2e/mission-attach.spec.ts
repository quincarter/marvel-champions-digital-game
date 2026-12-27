import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, installPageHelpers, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";
import { gameFacts, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/** Inspired ("Attach to an ally"), and the ally at the mission. */
const INSPIRED = "01074";
const ALLY_THERE = "45012";

/** The Mission dev game with an ally at the mission and another in play here, so Inspired has two places to go. */
async function missionGame(page: Page): Promise<{ upgrade: string; resource: string; there: string; here: string }> {
  await installPageHelpers(page);
  await page.goto(`/?screen=board&fixture=mission&hand=${INSPIRED}&atmission=${ALLY_THERE}`);
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the dev table", 30_000);
  const ids = await page.evaluate(
    async ([inspired, allyThere]) => {
      /* oxlint-disable typescript/no-explicit-any */
      const session = (await import("/src/session.ts" as string)) as any;
      const { DevStateHost } = (await import("/src/engine/dev-state-host.ts" as string)) as any;
      const { POOL_DEPS } = (await import("/src/content/pool.ts" as string)) as any;
      const { store } = session.appSession();
      for (let i = 0; i < 8 && store.state.legal?.actions.kind === "choice"; i++) {
        const { choice } = store.state.legal.actions;
        await store.resolveChoice(choice.options.slice(0, choice.minSelections).map((o: any) => o.optionId));
      }
      const config = store.state.config;
      const game = store.state.game;
      const seat = game.players[0];
      const of = (id: string) => game.cardPool[game.instances[id].cardId];
      const here = seat.deck.find((id: string) => of(id).type === "ally") as string;
      const staged = {
        ...game,
        players: game.players.map((p: any) => ({
          ...p,
          deck: p.deck.filter((id: string) => id !== here),
          playArea: [...p.playArea, here],
        })),
        instances: {
          ...game.instances,
          [here]: { ...game.instances[here], faceup: true, controllerId: seat.playerId },
        },
      };
      session.useDevHost(new DevStateHost(staged, POOL_DEPS));
      const next = session.appSession().store;
      await next.start(config);
      const scenes = (window as any).__mcGame.scene;
      for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
      scenes.start("Board");
      const there = Object.values(staged.scenarioPlayAreas as Record<string, { cards: string[] }>)
        .flatMap((area) => area.cards)
        .find((id) => of(id).id === allyThere)!;
      const upgrade = seat.hand.find((id: string) => of(id).id === inspired) as string;
      const resource = seat.hand.find((id: string) => id !== upgrade && of(id).type !== "resource") as string;
      return { upgrade, resource, there, here };
    },
    [INSPIRED, ALLY_THERE] as const,
  );
  await waitFor(() => focusRect(page, `card:${ids.upgrade}`), "Inspired in hand", 30_000);
  await settle(page);
  return ids;
}

const press = async (page: Page, key: string): Promise<void> => {
  const rect: Rect = await waitFor(() => focusRect(page, key), key, 15_000);
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  await pressAt(page, x, y);
  await settle(page);
};

/** The upgrade used to land on whichever host the engine tried first, not on the one the player had picked. */
test("an upgrade aimed at the ally at the mission is attached to that ally once paid for", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const { upgrade, resource, there } = await missionGame(page);
  await press(page, `card:${upgrade}`);
  await press(page, `card:${there}`);
  await press(page, `card:${resource}`);
  await press(page, "bar:0");
  const host = () => gameFacts<string | null>(page, `(s) => s.game.instances["${upgrade}"].attachedTo ?? null`);
  expect(await waitFor(host, "Inspired is attached")).toBe(there);
  if (SHOT) await page.screenshot({ path: `${SHOT}/mission-attach.png` });
  expect(errors).toEqual([]);
});
