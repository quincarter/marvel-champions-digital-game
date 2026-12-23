import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { swipeOver } from "./global-stats-helpers.js";
import { clickText, isPhonePage, waitFor } from "./helpers.js";
import { installWave6Helpers, visibleTexts } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";
import { boardUp } from "./x-men-helpers.js";

/**
 * Issue #1655: the table says when the Power Stone changes hands and shows which card Space Pirates removed. Both are
 * read off the Board's durable records (`__mcBoardDebug.lastHandOver` / `lastRemovedReveal`), since the moments
 * themselves last under a few seconds (e2e runs under reduced motion: a still highlight, no flight).
 */

const REPLAY = JSON.parse(
  readFileSync(new URL("../src/view/fixtures/issue-678-replay.json", import.meta.url), "utf8"),
) as { readonly config: unknown; readonly commands: readonly { readonly command: unknown }[] };

interface Debug {
  lastHandOver(): { instanceId: string; from: string; to: string } | null;
  lastRemovedReveal(): { instanceIds: string[]; zone: string } | null;
  hitRect(id: string): Rect | null;
}

const hitRect = (page: Page, id: string): Promise<Rect | null> =>
  page.evaluate((key) => (window as unknown as { __mcBoardDebug: Debug }).__mcBoardDebug.hitRect(key), id);

const handOver = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.lastHandOver() ?? null);
const removedReveal = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mcBoardDebug?: Debug }).__mcBoardDebug?.lastRemovedReveal() ?? null);

interface Store {
  start(config: unknown): Promise<void>;
  dispatch(command: unknown): Promise<unknown>;
  resolveChoice(ids: readonly string[]): Promise<unknown>;
  state: {
    legal: {
      actions:
        | { kind: "turn"; legal: { action: { kind: string }; example: unknown }[] }
        | { kind: "choice"; choice: { minSelections: number; options: { optionId: string }[] } };
    } | null;
  };
}

/** Plays replay commands `[from, to)` through the app's store, answering nothing on its own. */
const play = (page: Page, from: number, to: number, start: boolean) =>
  page.evaluate(
    async ([replay, a, b, begin]) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: Store } };
      const store = appSession().store;
      if (begin) await store.start(replay.config);
      for (const { command } of replay.commands.slice(a, b)) await store.dispatch(command);
    },
    [REPLAY, from, to, start] as const,
  );

test("the Power Stone moving from Nebula to Gamora is told as a hand-over", async ({ page }) => {
  test.setTimeout(180_000);
  await installWave6Helpers(page);
  await openApp(page);
  await play(page, 0, 10, true);
  await page.evaluate(() => {
    const scenes = (
      window as unknown as {
        __mcGame: {
          scene: {
            getScenes(active: boolean): { sys: { settings: { key: string } } }[];
            stop(key: string): void;
            start(key: string): void;
          };
        };
      }
    ).__mcGame.scene;
    for (const scene of scenes.getScenes(true)) scenes.stop(scene.sys.settings.key);
    scenes.start("Board");
  });
  await boardUp(page);
  // A game that opens with the stone already where it is tells nothing.
  expect(await handOver(page)).toBeNull();

  // The last of these may be answered by the board itself (its only option): the second answer is refused, harmlessly.
  await play(page, 10, 12, false);
  const told = await waitFor(() => handOver(page), "the hand-over record", 30_000);
  const { stone, nebula, gamora } = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            game: {
              instances: Record<string, { cardId: string }>;
              villains: { instanceId: string }[];
              players: { identity: { instanceId: string } }[];
            };
          };
        };
      };
    };
    const { instances, villains, players } = appSession().store.state.game;
    return {
      stone: Object.entries(instances).find(([, card]) => card.cardId === "16149")![0],
      nebula: villains[0]!.instanceId,
      gamora: players[0]!.identity.instanceId,
    };
  });
  expect(told).toEqual({ instanceId: stone, from: nebula, to: gamora });

  // The reporter's own answers to the choice that follows, whose sheet covers a phone's table.
  await page.evaluate(async (commands) => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: Store } };
    const { store } = appSession();
    for (const { command } of commands) {
      if (store.state.legal?.actions.kind === "turn") break;
      await store.dispatch(command);
    }
    if (store.state.legal?.actions.kind !== "turn") throw new Error("a choice is still open");
  }, REPLAY.commands.slice(12));
  // And it stays in sight on its holder: in Gamora's own panel, or on her row while another seat has the board.
  for (const seat of [1, 0]) {
    await page.evaluate(async (index) => {
      const { appSession } = (await import("/src/session.ts")) as unknown as {
        appSession: () => {
          store: { state: { game: { players: { playerId: string }[] } }; peekAtSeat(id: string): boolean };
        };
      };
      const { store } = appSession();
      store.peekAtSeat(store.state.game.players[index]!.playerId);
    }, seat);
    if (isPhonePage(page)) {
      await clickText(page, seat === 1 ? "TEAM" : "ME", { sceneKey: "Board", maxY: 130 });
    }
    await waitFor(
      async () => {
        const [card, holder] = [await hitRect(page, stone), await hitRect(page, gamora)];
        if (!card || !holder) return null;
        const inside =
          card.x >= holder.x &&
          card.y >= holder.y &&
          card.x + card.width <= holder.x + holder.width + 1 &&
          card.y + card.height <= holder.y + holder.height + 1;
        return inside ? true : null;
      },
      `the stone is drawn on Gamora from seat ${seat + 1}`,
      30_000,
    );
  }
});

test("a card Pirate Lackey removes from the game is shown by name", async ({ page }) => {
  test.setTimeout(180_000);
  await installWave6Helpers(page);
  await page.goto("/?screen=board&fixture=space-pirates");
  await boardUp(page);
  expect(await removedReveal(page)).toBeNull();

  // End the turn and answer the villain phase with each choice's minimum.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as { appSession: () => { store: Store } };
    const store = appSession().store;
    const turn = store.state.legal!.actions;
    if (turn.kind !== "turn") throw new Error("expected the hero's turn");
    await store.dispatch(turn.legal.find((entry) => entry.action.kind === "endTurn")!.example);
    for (let step = 0; step < 20; step++) {
      const actions = store.state.legal?.actions;
      if (!actions || actions.kind !== "choice") break;
      await store.resolveChoice(
        actions.choice.options.slice(0, actions.choice.minSelections).map((option) => option.optionId),
      );
    }
  });

  // On a desktop the villain phase is docked beside the table, which tells it at its own beat. On a phone the phase
  // covers the table: close it so the table is in sight.
  const phone = isPhonePage(page);
  const reveal = await waitFor(
    async () => {
      const found = await removedReveal(page);
      if (found) return found;
      const walkthrough = (await visibleTexts(page)).some((text) => text.scene === "VillainPhaseOverlay");
      if (phone && walkthrough) await page.keyboard.press("Escape");
      return null;
    },
    "the removed-card reveal record",
    60_000,
  );
  expect(reveal.zone).toBe("removedFromGame");
  expect(reveal.instanceIds).toHaveLength(1);
  const title = await waitFor(
    async () => {
      const texts = await visibleTexts(page);
      const found = texts.find((text) => text.text === "Removed from the game");
      if (found) return phone || texts.some((text) => text.scene === "VillainPhaseOverlay") ? found : null;
      if (phone && texts.some((text) => text.scene === "VillainPhaseOverlay")) await page.keyboard.press("Escape");
      return null;
    },
    "the reveal's title",
    60_000,
  );
  if (!phone) return;
  // A swipe that lifts over the strip leaves it up; only a tap puts it away (#227).
  const showing = async () => (await visibleTexts(page)).some((text) => text.text === "Removed from the game");
  const strip = { x: title.x - 5, y: title.y - 5, width: 10, height: 10 };
  await swipeOver(page, { ...strip, x: strip.x - 45 }, strip);
  expect(await showing()).toBe(true);
  await page.touchscreen.tap(title.x, title.y);
  await waitFor(async () => ((await showing()) ? null : true), "the strip is put away by a tap", 2_000);
});
