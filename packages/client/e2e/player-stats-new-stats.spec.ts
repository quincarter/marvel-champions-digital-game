import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, settle, trackPageErrors, waitFor } from "./helpers.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";

/**
 * Your stats' version 8 numbers (#1424): the Cards tab lists the events that dealt the most damage and removed the most
 * threat, the damage from everything that is not an event, the cards drawn most and the resources saved on printed
 * costs, and Records splits the damage by source. A list with no cards yet keeps its heading and says so.
 */

interface Stop {
  readonly key: string;
  readonly rect: Rect;
}

const stopsOf = (page: Page): Promise<Stop[]> =>
  page.evaluate(
    () =>
      (window as unknown as { __mcFocusRoutes?: Record<string, () => Stop[]> }).__mcFocusRoutes?.PlayerStats?.() ?? [],
  );

/**
 * The words are on the page, scrolled into view first: the lists run past the fold, and `findText` reads only what a
 * player could see without scrolling. A redraw (a picture arriving) can replace the line meanwhile, so it is tried again.
 */
async function expectShown(page: Page, words: string): Promise<void> {
  const line = page.locator('#mc-outlet [data-scene="PlayerStats"]').getByText(words, { exact: true }).first();
  await waitFor(
    async () => {
      await line.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => undefined);
      return (await findText(page, words, "PlayerStats")).length > 0 ? true : null;
    },
    `"${words}" on the page`,
    20_000,
  );
}

const keys = async (page: Page): Promise<string[]> => (await stopsOf(page)).map((s) => s.key);

/**
 * Three Spider-Man wins over Rhino. With `numbers`, each seat carries the version 8 counts: Swinging Web Kick (01005)
 * dealt damage, For Justice! (01060) removed threat, the hero, Peter Parker and Black Cat (01002) hit too, and Black Cat was
 * played for free once. Without, the games are older ones that carry none of them.
 */
async function seedGames(page: Page, numbers: boolean): Promise<void> {
  await page.evaluate(async (numbers) => {
    const { IdbGameStorage } = (await import("/src/engine/idb-game-storage.ts")) as never as {
      IdbGameStorage: new () => { create(meta: unknown, state: unknown): Promise<void> };
    };
    const { SAVE_SCHEMA } = (await import("/src/engine/game-storage.ts")) as never as { SAVE_SCHEMA: number };
    const store = new IdbGameStorage();
    for (let i = 0; i < 3; i++) {
      await store.create(
        {
          id: `e2e-new-stats-${i}`,
          schema: SAVE_SCHEMA,
          config: {
            scenarioId: "rhino",
            difficulty: "standard",
            players: [{ starterDeckId: "core-spider-man-justice" }],
            seed: i,
          },
          createdAt: i,
          updatedAt: 100 + i,
          status: "won",
          round: 5 + i,
          commandCount: 50,
          outcome: { result: "win", reason: "villainDefeated" },
          campaignId: null,
          campaignNodeId: null,
          summary: {
            lossReason: null,
            heroesDefeated: 0,
            winners: [],
            alliesPlayed: 1,
            seats: [
              {
                identityCardId: "01001a",
                aspects: ["justice"],
                deck: ["01002", "01005", "01060"],
                plays: { "01002": 1, "01005": 1, "01060": 1 },
                activations: {},
                entered: {},
                damage: 14,
                thwart: 5,
                defeated: false,
                drawn: 12,
                drawnCards: { "01005": 2, "01060": 1, "01002": 1 },
                ...(numbers
                  ? {
                      // The hero face is the card id; its alter ego is a key of its own (`engine/identity-face-key.ts`).
                      damageBy: { "01005": 4, "01001a": 6, "01001a#alterEgo": 1, "01002": 3 },
                      thwartBy: { "01060": 3, "01001a": 2 },
                      costSaved: { "01002": 2 },
                      playedFree: { "01002": 1 },
                    }
                  : {}),
              },
            ],
            villains: ["Rhino"],
            // Version 8, so the launch's backfill leaves them alone; older games stay at 7.
            version: numbers ? 8 : 7,
            sideSchemes: { seen: {}, defeated: {} },
          },
        },
        {},
      );
    }
  }, numbers);
}

async function openCards(page: Page, numbers: boolean, phone: boolean): Promise<void> {
  await openApp(page, "unlock=all");
  await seedGames(page, numbers);
  await page.goto("/?screen=stats&tab=all-cards&unlock=all");
  await waitFor(async () => ((await activeScenes(page)).includes("PlayerStats") ? true : null), "PlayerStats", 30_000);
  await settle(page);
  if (phone) await page.waitForTimeout(300);
}

test("the Cards tab lists event damage and thwart, other damage, draws and savings; Records splits damage by source", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openCards(page, true, info.project.name === "phone");
  for (const key of [
    "card:all:event-damage:strip:0:01005",
    "card:all:event-thwart:strip:0:01060",
    "card:all:other-damage:strip:0:01001a",
    "card:all:other-damage:strip:0:01001a#alterEgo",
    "card:all:other-damage:strip:0:01002",
    "card:all:drawn:strip:0:01005",
    "card:all:saved:strip:0:01002",
  ]) {
    await waitFor(async () => ((await keys(page)).includes(key) ? true : null), key, 15_000);
  }
  for (const words of [
    "Events: most damage",
    "Events: most threat removed",
    "Damage from everything but events",
    // The hero's damage and its alter ego's, each with its own words.
    "Hero: attacks and abilities",
    "Alter-ego abilities",
    "Drawn most",
    "Cheapest plays: resources saved",
    // Black Cat: 2 saved over three games, played for free once in each.
    "Played 3× · 3× for free",
  ]) {
    await expectShown(page, words);
  }

  await page.goto("/?screen=stats&tab=records&unlock=all");
  await waitFor(async () => ((await activeScenes(page)).includes("PlayerStats") ? true : null), "PlayerStats", 30_000);
  await expectShown(page, "Damage by source");
  // Both faces of the identity count as the hero: 18 and 3.
  await expectShown(page, "Hero 21 · Allies 9 · Events 12 · Supports and upgrades 0 · Other 0");
  expect(errors).toEqual([]);
});

test("older games without the numbers: each new list keeps its heading and says they were not recorded", async ({
  page,
}, info) => {
  test.setTimeout(120_000);
  await openCards(page, false, info.project.name === "phone");
  for (const words of [
    "Events: most damage",
    "Events: most threat removed",
    "Damage from everything but events",
    "Cheapest plays: resources saved",
    "This was not recorded for these games.",
  ]) {
    await expectShown(page, words);
  }
  // Not a zero: the games have damage, only not by card.
  await expect(page.getByText("No event has dealt damage to an enemy yet.")).toHaveCount(0);
  // The draws were kept before version 8: that list has its cards.
  expect((await keys(page)).some((k) => k.startsWith("card:all:drawn:strip:0:"))).toBe(true);
  expect((await keys(page)).some((k) => k.startsWith("card:all:event-damage:"))).toBe(false);
});
