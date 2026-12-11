import { expect, type Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { declineMulligans, openApp, startGame } from "./wave6-helpers-b.js";

/** Several finished games on different platforms and days, for the Past games removal specs (#1159). */

export interface SeededGame {
  readonly id: string;
  readonly platform: string;
  readonly daysAgo: number;
}

const DAY = 86_400_000;

/** One real game (so it has moves to list), ended as a win, then copies of it as other finished games. */
export async function seedPastGames(page: Page): Promise<readonly SeededGame[]> {
  await openApp(page);
  await startGame(page, { scenarioId: "rhino", decks: ["core-spider-man-justice"], seed: 43523 });
  await declineMulligans(page);
  await settle(page);
  const seeded = await page.evaluate(async (day) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("mc-saves", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const tx = db.transaction("games", "readwrite");
    const store = tx.objectStore("games");
    const [game] = await new Promise<Record<string, any>[]>((resolve) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
    });
    const now = Date.now();
    const copies = [
      { id: game!.id, platform: "web", daysAgo: 0, scenario: "rhino", status: "won" },
      { id: "seed-windows-recent", platform: "windows", daysAgo: 3, scenario: "ultron", status: "won" },
      { id: "seed-macos-mid", platform: "macos", daysAgo: 60, scenario: "klaw", status: "lost" },
      { id: "seed-windows-old", platform: "windows", daysAgo: 400, scenario: "rhino", status: "won" },
    ];
    for (const copy of copies) {
      const at = now - copy.daysAgo * day - 60_000;
      store.put({
        ...game,
        id: copy.id,
        config: { ...game!.config, scenarioId: copy.scenario },
        status: copy.status,
        outcome:
          copy.status === "won"
            ? { result: "win", reason: "villainDefeated" }
            : { result: "loss", reason: "heroesDefeated" },
        createdAt: at,
        updatedAt: at + 30_000,
        lastPlayedOn: { ...game!.lastPlayedOn, platform: copy.platform },
      });
    }
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
    return copies.map(({ id, platform, daysAgo }) => ({ id, platform, daysAgo }));
  }, DAY);
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title", 30000);
  await settle(page, { quietMs: 500, maxMs: 3000 });
  return seeded;
}

/** The saved games' ids (every game in the browser's save database). */
export async function savedIds(page: Page): Promise<string[]> {
  const ids = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("mc-saves", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const all = await new Promise<{ id: string }[]>((resolve) => {
      const request = db.transaction("games").objectStore("games").getAll();
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return all.map((g) => g.id);
  });
  expect(Array.isArray(ids)).toBe(true);
  return ids.sort();
}
