import { expect, test, type Page } from "@playwright/test";
import { CORE_STARTER_DECKS } from "@mc/content";
import { pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { hook, openApp } from "./wave6-helpers-b.js";

/**
 * Take your seats: with "Random hero draws from" set to Built (#1424), Random seats only a deck from the Decks screen's
 * Your decks list (built and imported), never a precon or a community deck. Two built decks are saved, as the deck
 * builder would store them, and the setting is stored as Settings would write it; every press must land on one of them.
 * They are for heroes no seat starts with (seats 1 and 2 open with the first two starters): Random never seats the hero a
 * seat already has, nor one another seat has.
 */

const BUILT_IDS = ["e2e-built-a", "e2e-built-b"] as const;

const seats = async (page: Page): Promise<string[]> => (await hook<string[]>(page, "__mcSeatsDebug", "seats")) ?? [];
const activeSeat = async (page: Page): Promise<number> =>
  (await hook<number>(page, "__mcSeatsDebug", "activeSeat")) ?? 0;

async function seedBuiltDecks(page: Page): Promise<void> {
  // She-Hulk and Iron Man.
  const decks = CORE_STARTER_DECKS.slice(3, 5).map((starter, index) => ({
    id: BUILT_IDS[index]!,
    name: `E2E built ${index + 1}`,
    identityCardId: starter.identityCardId,
    aspects: [...starter.aspects],
    cards: starter.cards.map(({ cardId, quantity }) => ({ cardId, quantity })),
    poolVersion: "e2e",
    source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
    updatedAt: "2026-12-01T00:00:00.000Z",
  }));
  await page.evaluate(async (records) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("mc-decks", 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("decks"))
          request.result.createObjectStore("decks", { keyPath: "id" });
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    const tx = db.transaction("decks", "readwrite");
    for (const record of records) tx.objectStore("decks").put(record);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, randomHeroFrom: "build" }));
  }, decks);
}

test("Random with 'Built' seats only decks from the Your decks list", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await seedBuiltDecks(page);
  await openApp(page, "screen=seats&players=2", { landing: "Seats" });
  await waitFor(async () => ((await seats(page)).length === 2 ? true : null), "two seats drawn", 30_000);
  await settle(page);

  // Seating a hero moves the active seat on to the next empty one, so each press reads the seat it fills first. Random is
  // off while the decks are still being checked, so the first press may have to be made again.
  const seated: string[] = [];
  for (let press = 0; press < BUILT_IDS.length; press++) {
    const active = await activeSeat(page);
    const was = (await seats(page))[active];
    const now = await waitFor(
      async () => {
        const at = async (): Promise<string | undefined> => (await seats(page))[active];
        if ((await at()) === was) {
          await pressHookStop(page, "__mcSeatsDebug", "hero-random");
          await settle(page);
        }
        const deck = await at();
        return deck !== was ? deck : null;
      },
      "Random seats another hero",
      30_000,
    );
    seated.push(now!);
  }
  // Both built decks, once each: never a precon, and never the deck another seat already has.
  expect([...seated].sort()).toEqual([...BUILT_IDS]);

  // Nothing is left to draw from, so the next empty seat stays empty.
  const before = await seats(page);
  await pressHookStop(page, "__mcSeatsDebug", "hero-random");
  await settle(page);
  expect(await seats(page)).toEqual(before);
  expect(errors).toEqual([]);
});
