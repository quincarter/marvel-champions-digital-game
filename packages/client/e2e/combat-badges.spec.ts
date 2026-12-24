import { expect, test } from "@playwright/test";
import { activeScenes, installPageHelpers, isPhonePage, settle, waitFor } from "./helpers.js";
import { trackErrors } from "./wave6-helpers-a.js";

interface NamedText {
  readonly name: string;
  readonly text: string;
}

/**
 * The Board's text objects the new drawing names (`combat-retaliate-chip` / `-tag`, `combat-consequential-ATK` /
 * `-THW`).
 */
async function namedTexts(page: import("@playwright/test").Page, prefix: string): Promise<NamedText[]> {
  return page.evaluate((wanted) => {
    type Obj = { type?: string; name?: string; text?: string; list?: Obj[] };
    const game = (
      window as unknown as {
        __mcGame?: {
          scene: { scenes: { sys: { isActive(): boolean; settings: { key: string } }; children?: { list: Obj[] } }[] };
        };
      }
    ).__mcGame;
    const found: { name: string; text: string }[] = [];
    const walk = (obj: Obj | null | undefined): void => {
      if (!obj) return;
      if (obj.type === "Text" && typeof obj.name === "string" && obj.name.startsWith(wanted))
        found.push({ name: obj.name, text: String(obj.text) });
      for (const child of obj.list ?? []) walk(child);
    };
    for (const scene of game?.scene.scenes ?? []) {
      if (!scene.sys.isActive() || scene.sys.settings.key !== "Board") continue;
      for (const child of scene.children?.list ?? []) walk(child);
    }
    return found;
  }, prefix);
}

/**
 * Issue #1424 (a player's notes): Retaliate X is on the tile of the villain, a minion or a hero that has it right now
 * ("R1" on a card, "RETALIATE 1" on a wide panel), and an ally's tile shows the consequential damage it takes beside
 * its ATK and its THW, never for a 0. Both read the engine's current numbers (`CharacterPanel.retaliate`,
 * `.consequential`).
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
  // Setup first asks for the opening mulligan and Storm's weather: answer both with the least each allows, as
  // `view/combat-badges.test.ts` does for this seed (which puts Hurricane into play), so the board is the turn's.
  await page.evaluate(async () => {
    const { appSession } = (await import("/src/session.ts")) as unknown as {
      appSession: () => {
        store: {
          state: {
            legal?: {
              actions: { kind: string; choice?: { minSelections: number; options: { optionId: string }[] } };
            } | null;
          };
          resolveChoice(ids: string[]): Promise<unknown>;
        };
      };
    };
    const { store } = appSession();
    for (let guard = 0; guard < 12; guard++) {
      const actions = store.state.legal?.actions;
      if (actions?.kind !== "choice" || !actions.choice) break;
      await store.resolveChoice(actions.choice.options.slice(0, actions.choice.minSelections).map((o) => o.optionId));
    }
  });
  await settle(page, { quietMs: 600, maxMs: 6000 });

  const badges = async (): Promise<NamedText[]> => namedTexts(page, "combat-retaliate");
  // Hurricane grants retaliate 1 to every character: the hero's tile and the villain's both wear the new badge, a
  // named object ("R1" chip or "RETALIATE 1" tag) the old granted-keyword strip does not draw. A phone shows one tab at a
  // time, and the turn opens on the player's own.
  const shown = isPhonePage(page) ? 1 : 2;
  await waitFor(
    async () => ((await badges()).length >= shown ? true : null),
    "a Retaliate badge on the hero and the villain",
    30_000,
  );
  for (const badge of await badges()) expect(badge.text.toUpperCase()).toMatch(/^(R|RETALIATE )1$/);
  const name = `combat-badges-retaliate-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  expect(errors).toEqual([]);
});

test("an ally's tile shows its consequential damage beside ATK and THW, and no damage marker for a 0", async ({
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
  // The marker is its own named Board text object holding just the number, one per ATK / THW with a non-zero value.
  const drawn = await namedTexts(page, "combat-consequential-");
  for (const mark of marks) {
    if (mark.attack > 0)
      expect(drawn.some((t) => t.name === "combat-consequential-ATK" && t.text === String(mark.attack))).toBe(true);
    if (mark.thwart > 0)
      expect(drawn.some((t) => t.name === "combat-consequential-THW" && t.text === String(mark.thwart))).toBe(true);
  }
  // Never a damage marker for a 0 (a free stat wears `combat-free-` instead).
  expect(drawn.length).toBeGreaterThan(0);
  expect(drawn.filter((t) => Number(t.text) <= 0)).toEqual([]);
  const name = `combat-badges-ally-${isPhonePage(page) ? "phone" : "desktop"}.png`;
  await page.screenshot({ path: info.outputPath(name) });
  expect(errors).toEqual([]);
});

/**
 * Issue #1655: a stat that costs an ally nothing wears its own green 0, and only that stat (Black Cat: ATK 0, THW 1).
 */
test("an ally's free stat is marked with a 0 of its own", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackErrors(page);
  await installPageHelpers(page);
  await page.goto("/?screen=board&fixture=stat-stars&ally=black-cat");
  await waitFor(async () => ((await activeScenes(page)).includes("Board") ? true : null), "the board", 120_000);
  await waitFor(
    async () => ((await namedTexts(page, "combat-free-")).length > 0 ? true : null),
    "the free mark on Black Cat's ATK",
    30_000,
  );
  expect(await namedTexts(page, "combat-free-")).toEqual([{ name: "combat-free-ATK", text: "0" }]);
  expect(await namedTexts(page, "combat-consequential-")).toEqual([{ name: "combat-consequential-THW", text: "1" }]);
  expect(errors).toEqual([]);
});
