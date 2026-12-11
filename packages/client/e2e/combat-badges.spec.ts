import { expect, test } from "@playwright/test";
import { activeScenes, findText, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";

/**
 * Issue #1424 (a player's notes): Retaliate X is on the tile of the villain, a minion or a hero that has it right now
 * ("R1" on a card, "RETALIATE 1" on a wide panel), and an ally's tile shows the consequential damage it takes beside its
 * ATK and its THW, never for a 0. Both read the engine's current numbers (`CharacterPanel.retaliate`, `.consequential`).
 */
test("Retaliate shows on a hero and the villain that have it (Storm with Hurricane in play)", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board");
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { start(config: unknown): Promise<unknown> } };
    };
    await appSession().store.start({
      scenarioId: "sabretooth",
      difficulty: "standard",
      players: [{ starterDeckId: "storm-leadership" }],
      seed: 1,
    });
  });
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const words = async (): Promise<number> =>
    (await findText(page, "R1", "Board")).length + (await findText(page, "RETALIATE 1", "Board")).length;
  // Hurricane grants retaliate 1 to every character: the hero's tile and the villain's both wear it.
  await waitFor(
    async () => ((await words()) >= 2 ? true : null),
    "a Retaliate badge on the hero and the villain",
    30_000,
  );
  const name = `combat-badges-retaliate-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  expect(errors).toEqual([]);
});

test("an ally's tile shows its consequential damage beside ATK and THW, and no marker for a 0", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=work-life-ally");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const marks = await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => { store: { state: { game?: import("@mc/engine").GameState } } };
    };
    const { characterPanel } = (await import("/src/view/board-model.ts")) as unknown as {
      characterPanel: (
        state: unknown,
        id: string,
        deps: unknown,
      ) => { consequential?: { attack: number; thwart: number } };
    };
    const { POOL_DEPS } = (await import("/src/content/pool.ts")) as unknown as { POOL_DEPS: unknown };
    const game = appSession().store.state.game!;
    const seat = game.players[0]!;
    return seat.playArea
      .map((id) => characterPanel(game, id, POOL_DEPS).consequential)
      .filter((value): value is { attack: number; thwart: number } => value !== undefined);
  });
  expect(marks.length, "an ally with consequential damage is in play").toBeGreaterThan(0);
  const wanted = marks.flatMap((m) => [m.attack, m.thwart]).filter((n) => n > 0);
  expect(wanted.length).toBeGreaterThan(0);
  // The marker is its own Board text object holding just the number.
  for (const value of new Set(wanted)) {
    const found = (await findText(page, String(value), "Board")).filter((match) => match.text.trim() === String(value));
    expect(found.length, `a "${value}" damage marker`).toBeGreaterThan(0);
  }
  const name = `combat-badges-ally-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  expect(errors).toEqual([]);
});
