import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { waitFor } from "./helpers.js";
import { installWave6Helpers, visibleTexts } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";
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
}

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
  expect(told.from).not.toBe(told.to);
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

  // The villain phase may cover the table (a phone): close it so the table is in sight.
  const reveal = await waitFor(
    async () => {
      const found = await removedReveal(page);
      if (found) return found;
      const walkthrough = (await visibleTexts(page)).some((text) => text.scene === "VillainPhaseOverlay");
      if (walkthrough) await page.keyboard.press("Escape");
      return null;
    },
    "the removed-card reveal record",
    60_000,
  );
  expect(reveal.zone).toBe("removedFromGame");
  expect(reveal.instanceIds).toHaveLength(1);
  await waitFor(
    async () => {
      const texts = await visibleTexts(page);
      if (texts.some((text) => text.text === "Removed from the game")) return true;
      if (texts.some((text) => text.scene === "VillainPhaseOverlay")) await page.keyboard.press("Escape");
      return null;
    },
    "the reveal's title",
    60_000,
  );
});
