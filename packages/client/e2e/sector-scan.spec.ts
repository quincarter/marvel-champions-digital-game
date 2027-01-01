import { expect, test } from "@playwright/test";
import { activeScenes, findText, focusRect, isPhonePage, pressAt, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, trackErrors } from "./wave6-helpers-a.js";
import { findVisibleText, openApp, type Rect } from "./wave6-helpers-b.js";

/**
 * Ironheart's Sector Scan (29008): "Until the end of the round, you may look at the top card of the encounter deck at any
 * time." One person plays Ironheart and Daredevil, and on Daredevil's turn the deck still opens its top card: by Tab and
 * Enter (a controller takes the same stop) on desktop, by a press on a phone. Before it is played the deck is no stop.
 */
test("Sector Scan: the encounter deck's top card opens on a teammate's turn", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackErrors(page);
  const phone = isPhonePage(page);
  await installWave6Helpers(page);
  await openApp(page);

  /** Starts the game on Ironheart's turn, plays Sector Scan when `scan`, passes to Daredevil and opens the board. */
  const daredevilsTurn = (scan: boolean) =>
    page.evaluate(async (play) => {
      const { appSession, useDevHost } = (await import("/src/session.ts")) as any;
      const { LocalEngineHost } = (await import(/* @vite-ignore */ "/src/engine/local-host.ts")) as any;
      const { nextTurn } = (await import(/* @vite-ignore */ "/src/store/dev-game-steps.ts")) as any;
      useDevHost(new LocalEngineHost());
      const { store } = appSession();
      await store.start({
        scenarioId: "rhino",
        difficulty: "standard",
        players: [{ starterDeckId: "ironheart-leadership" }, { starterDeckId: "fne-daredevil-justice" }],
        seed: 2901,
        stack: { players: { 0: ["29008"] } },
      });
      const first = await nextTurn(store);
      await store.dispatch(first.legal.find((e: any) => e.action.kind === "changeForm").example);
      const turn = await nextTurn(store);
      if (play) {
        const code = (id: string) => store.state.game.instances[id].cardId;
        await store.dispatch(
          turn.legal.find((e: any) => e.action.kind === "playCard" && code(e.action.instanceId) === "29008").example,
        );
        await nextTurn(store);
      }
      await store.dispatch({ type: "endTurn", playerId: store.state.game.players[0].playerId });
      const scenes = (window as any).__mcGame.scene;
      for (const s of scenes.getScenes(true)) scenes.stop(s.sys.settings.key);
      scenes.start("Board");
      const { game, perspectiveId } = store.state;
      const deck = Object.values(game.encounterDecks as Record<string, { deck: string[] }>)[0]!.deck;
      return {
        teammateActs: perspectiveId === game.players[1].playerId,
        top: game.cardPool[game.instances[deck[0]!].cardId].name as string,
      };
    }, scan);
  const isStop = async () => (await focusRect(page, "encounterDeck")) !== null;
  const deckRect = () =>
    page.evaluate(
      () =>
        ((window as any).__mcBoardDebug.allPileRects() as [string, Rect][]).find(
          ([key]) => key === "encounterDeck",
        )?.[1] ?? null,
    );
  const showDeck = async (): Promise<Rect> => {
    await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 60_000);
    await settle(page, { quietMs: 500, maxMs: 5000 });
    // A phone's Classic table keeps the encounter column on its Enemies tab.
    if (phone && (await deckRect()) === null) {
      const tab = (await waitFor(async () => (await findVisibleText(page, "ENEMIES"))[0] ?? null, "the Enemies tab"))!;
      await pressAt(page, tab.x, tab.y);
      await settle(page, { quietMs: 300, maxMs: 3000 });
    }
    return (await waitFor(deckRect, "the encounter deck"))!;
  };

  expect((await daredevilsTurn(false)).teammateActs).toBe(true);
  await showDeck();
  expect(await isStop(), "a closed deck is no stop").toBe(false);

  const { teammateActs, top } = await daredevilsTurn(true);
  expect(teammateActs).toBe(true);
  const rect = await showDeck();
  expect(await isStop(), "the deck is a stop while its top card can be read").toBe(true);
  const sheetUp = () =>
    waitFor(
      async () => ((await findText(page, top, "InspectOverlay")).length > 0 ? true : null),
      "the top card's sheet",
    );
  if (phone) await pressAt(page, rect.x + rect.width / 2, rect.y + rect.height / 2);
  else {
    const focused = () => page.evaluate(() => (window as any).__mcBoardDebug.focusedKey() as string | null);
    for (let step = 0; step < 60 && (await focused()) !== "encounterDeck"; step++) {
      await page.keyboard.press("Tab");
      await settle(page, { quietMs: 100, maxMs: 400 });
    }
    expect(await focused(), "Tab reaches the deck").toBe("encounterDeck");
    await settle(page, { quietMs: 300, maxMs: 1500 });
    expect(
      await page.evaluate(() => (window as any).__mcBoardDebug.legendRect() !== null),
      "the button hints stand beside the deck",
    ).toBe(true);
    await page.keyboard.press("Enter");
    await sheetUp();
    await page.keyboard.press("Escape");
    await waitFor(
      async () => ((await activeScenes(page)).includes("InspectOverlay") ? null : true),
      "the sheet closes",
    );
    await settle(page, { quietMs: 300, maxMs: 1500 });
    // The Inspect key reads the focused deck too, as it does any card.
    await page.keyboard.press("e");
  }
  await sheetUp();
  expect(errors).toEqual([]);
});
