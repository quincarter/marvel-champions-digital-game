import { expect, test, type Page } from "@playwright/test";
import { activeScenes, focusRect, installPageHelpers, pressAt, settle, trackPageErrors, waitFor } from "./helpers.js";
import { gameFacts, type Rect } from "./wave6-helpers-b.js";
import { SHOT } from "./x-men-helpers.js";

/**
 * The Mission dev game with one more minion engaged, so a Spider-Tracer has two places to go: that one, and the
 * mission's own minion. The ids are the Tracer, a card to pay for it with, and the mission's minion.
 */
async function missionGame(page: Page): Promise<{ tracer: string; resource: string; away: string }> {
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=mission");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the dev table", 30_000);
  const ids = await page.evaluate(async () => {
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
    const [key, pile] = Object.entries(game.encounterDecks)[0] as [string, any];
    const of = (id: string) => game.cardPool[game.instances[id].cardId];
    const minion = pile.deck.find((id: string) => of(id).type === "minion");
    const staged = {
      ...game,
      players: game.players.map((p: any) => ({ ...p, playArea: [...p.playArea, minion] })),
      encounterDecks: { ...game.encounterDecks, [key]: { ...pile, deck: pile.deck.filter((i: any) => i !== minion) } },
      instances: {
        ...game.instances,
        [minion]: { ...game.instances[minion], faceup: true, engagedWith: seat.playerId },
      },
    };
    session.useDevHost(new DevStateHost(staged, POOL_DEPS));
    const next = session.appSession().store;
    await next.start(config);
    const scenes = (window as any).__mcGame.scene;
    for (const each of scenes.getScenes(true)) scenes.stop(each.sys.settings.key);
    scenes.start("Board");
    const away = Object.values(staged.scenarioPlayAreas as Record<string, { cards: string[] }>)
      .flatMap((area) => area.cards)
      .find((id) => of(id).type === "minion")!;
    const held = (name: string) => seat.hand.find((id: string) => of(id).name === name) as string;
    return { tracer: held("Spider-Tracer"), resource: held("The Power of Justice"), away };
  });
  await waitFor(() => focusRect(page, `card:${ids.tracer}`), "the Tracer in hand", 30_000);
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
test("an upgrade aimed at the mission's minion is attached to that minion once paid for", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  const { tracer, resource, away } = await missionGame(page);
  await press(page, `card:${tracer}`);
  await press(page, `card:${away}`);
  await press(page, `card:${resource}`);
  await press(page, "bar:0");
  const host = () => gameFacts<string | null>(page, `(s) => s.game.instances["${tracer}"].attachedTo ?? null`);
  expect(await waitFor(host, "the Tracer is attached")).toBe(away);
  if (SHOT) await page.screenshot({ path: `${SHOT}/mission-attach.png` });
  expect(errors).toEqual([]);
});
