import type { Page } from "@playwright/test";

const SAVED = "e2e-assign-deck";
export const LOOSE = "loose:01001a:justice";
export const ROW = `row:deck:custom:${SAVED}`;
export const LOOSE_ROW = `row:deck:${LOOSE}`;

/**
 * A saved deck with one lost game, and two won games recorded with no deck (as old campaign saves were). `extra` adds
 * that many more saved decks of the hero ("Extra 01" on), none with a game, so the choice of decks has to scroll.
 */
export async function seedLooseGames(page: Page, deckName = "Web of Justice", extra = 0): Promise<void> {
  await page.evaluate(
    async ({ saved, name, extra }) => {
      const cards = ["01002", "01005", "01060"];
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
        const put = (id: string, title: string): void =>
          void tx.objectStore("decks").put({
            id,
            name: title,
            identityCardId: "01001a",
            aspects: ["justice"],
            cards: cards.map((cardId) => ({ cardId, quantity: 1 })),
            poolVersion: "e2e",
            source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
            updatedAt: "2026-12-01T00:00:00.000Z",
          });
        put(saved, name);
        for (let i = 1; i <= extra; i++) {
          const number = String(i).padStart(2, "0");
          put(`${saved}-${number}`, `Extra ${number}`);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      const store = new IdbGameStorage();
      for (const [i, own] of [true, false, false].entries()) {
        const deck = own ? { deckId: saved, deckName: name } : {};
        const status = own ? "lost" : "won";
        await store.create(
          {
            id: `e2e-assign-${i}`,
            schema: SAVE_SCHEMA,
            config: {
              scenarioId: "rhino",
              difficulty: "standard",
              players: [{ identityCardId: "01001a", deck: cards, aspects: ["justice"], ...deck }],
              seed: i,
            },
            createdAt: i,
            updatedAt: Date.UTC(2026, 11, 1 + i, 12),
            status,
            round: 5,
            commandCount: 50,
            outcome: own
              ? { result: "loss", reason: "mainSchemeCompleted" }
              : { result: "win", reason: "villainDefeated" },
            campaignId: null,
            campaignNodeId: null,
            summary: {
              lossReason: own ? "schemeCompleted" : null,
              heroesDefeated: 0,
              winners: [],
              alliesPlayed: 1,
              seats: [
                {
                  identityCardId: "01001a",
                  aspects: ["justice"],
                  deck: cards,
                  ...deck,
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
    { saved: SAVED, name: deckName, extra },
  );
}
