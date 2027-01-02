import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, hasStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Statistics > Decks opens a deck's Showcase from the deck's own row (issue #1655), and closing it comes back to the
 * Decks tab. A deck since deleted keeps its record, and its button shows the list its newest
 * game recorded (#1827). On a phone a swipe up the list that lifts over
 * the button scrolls and opens nothing (#227).
 */

const STATS = "PlayerStats";
const SAVED = "e2e-showcase-deck";
const SAVED_BUTTON = `showcase:custom:${SAVED}`;
const PRECON_BUTTON = "showcase:starter:core-spider-man-justice";
const CARDS = ["01002", "01005", "01060"];

/** One saved deck, and won games with it, with the Spider-Man precon and with a deck no longer saved. */
async function seed(page: Page): Promise<void> {
  await page.evaluate(
    async ({ saved, cards }) => {
      const { IdbGameStorage } = (await import("/src/engine/idb-game-storage.ts")) as never as {
        IdbGameStorage: new () => { create(meta: unknown, state: unknown): Promise<void> };
      };
      const { SAVE_SCHEMA } = (await import("/src/engine/game-storage.ts")) as never as { SAVE_SCHEMA: number };
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("mc-decks", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("decks", { keyPath: "id" });
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("decks", "readwrite");
        tx.objectStore("decks").put({
          id: saved,
          name: "Web of Justice",
          identityCardId: "01001a",
          aspects: ["justice"],
          cards: cards.map((cardId) => ({ cardId, quantity: 1 })),
          poolVersion: "e2e",
          source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
          updatedAt: "2026-12-01T00:00:00.000Z",
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      const built = (deckId: string, deckName: string) => ({
        identityCardId: "01001a",
        deck: cards,
        aspects: ["justice"],
        deckId,
        deckName,
      });
      const players = [
        { starterDeckId: "core-spider-man-justice" },
        built(saved, "Web of Justice"),
        built("e2e-deleted", "Long gone"),
      ];
      const store = new IdbGameStorage();
      for (const [i, player] of players.entries()) {
        await store.create(
          {
            id: `e2e-showcase-${i}`,
            schema: SAVE_SCHEMA,
            config: { scenarioId: "rhino", difficulty: "standard", players: [player], seed: i },
            createdAt: i,
            updatedAt: 100 + i,
            status: "won",
            round: 5,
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
                  deck: cards,
                  ...("deckId" in player ? { deckId: player.deckId, deckName: player.deckName } : player),
                  plays: { "01002": 1, "01005": 1 },
                  activations: {},
                  entered: {},
                  damage: 14,
                  thwart: 5,
                  defeated: false,
                  drawn: 12,
                  drawnCards: { "01005": 2 },
                },
              ],
              villains: ["Rhino"],
              version: 8,
              sideSchemes: { seen: {}, defeated: {} },
            },
          },
          {},
        );
      }
    },
    { saved: SAVED, cards: CARDS },
  );
}

async function openDecksTab(page: Page): Promise<void> {
  await openApp(page, "unlock=all");
  await seed(page);
  await page.goto("/?screen=stats&tab=decks&unlock=all");
  await waitForScene(page, STATS, 30_000);
  await waitFor(async () => ((await hasStop(page, SAVED_BUTTON, STATS)) ? true : null), "the Showcase button", 30_000);
  await settle(page);
}

/** Scrolls a button to the middle of the list, as a player does before pressing it. */
async function reveal(page: Page, key: string): Promise<void> {
  await page.locator(`[data-stop="${key}"]`).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await settle(page);
}

test("a deck's Showcase opens from its row in Statistics > Decks, and closing it comes back", async ({
  page,
}, info) => {
  test.setTimeout(180_000);
  if (info.project.name === "phone") await page.setViewportSize({ width: 375, height: 667 });
  const errors = trackPageErrors(page);
  await openDecksTab(page);
  const keys = (await routeStops(page, STATS))!.stops.map((stop) => stop.key);
  expect(keys).toContain(PRECON_BUTTON);
  expect(keys.some((key) => key.includes("e2e-deleted") && key.startsWith("row:"))).toBe(true);
  expect(keys).toContain("showcase:custom:e2e-deleted");

  for (const button of [SAVED_BUTTON, PRECON_BUTTON, "showcase:custom:e2e-deleted"]) {
    await reveal(page, button);
    await clickStop(page, button, STATS);
    await waitForScene(page, "DeckCheck");
    await waitFor(async () => ((await hasStop(page, "showcase-close", "DeckCheck")) ? true : null), "preview open");
    await page.waitForFunction(
      () => {
        const host = document.querySelector("mc-deck-check-page")?.shadowRoot?.querySelector("mc-showcase-preview");
        return (host?.shadowRoot?.querySelector<HTMLImageElement>("img.picture")?.naturalWidth ?? 0) > 0;
      },
      undefined,
      { timeout: 90_000 },
    );
    await clickStop(page, "showcase-close", "DeckCheck");
    await waitForScene(page, STATS);
    await waitFor(async () => ((await hasStop(page, button, STATS)) ? true : null), "back on the Decks tab");
    // Back at the deck it was opened from, not at the top of the list.
    await waitFor(async () => {
      const rect = (await routeStops(page, STATS))?.stops.find((stop) => stop.key === button)?.rect;
      return rect && rect.y >= 0 && rect.y + rect.height <= page.viewportSize()!.height ? true : null;
    }, `${button} in view again`);
    await settle(page);
  }
  expect(errors).toEqual([]);
});

test("a swipe that lifts over a Showcase button opens nothing (#227)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "a touch gesture");
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 375, height: 667 });
  await openDecksTab(page);
  await reveal(page, SAVED_BUTTON);
  const rect = (await routeStops(page, STATS))!.stops.find((stop) => stop.key === SAVED_BUTTON)!.rect;
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  expect(y, "the button is on screen, with room to swipe below it").toBeLessThan(667 - 120);
  expect(y).toBeGreaterThan(120);
  const cdp = await page.context().newCDPSession(page);
  // Both ways a lift meets the button: a swipe that began on it, and one that began beside it.
  for (const from of [
    { x, y },
    { x, y: y + 120 },
  ]) {
    const to = from.y === y ? y - 120 : y;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ ...from, id: 1 }] });
    for (let i = 1; i <= 10; i++)
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x, y: from.y + ((to - from.y) * i) / 10, id: 1 }],
      });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await settle(page);
    expect(await activeScenes(page)).toContain(STATS);
    expect(await activeScenes(page)).not.toContain("DeckCheck");
  }
  await cdp.detach();
});
