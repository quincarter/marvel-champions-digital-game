import { expect, type Page } from "@playwright/test";

export const PARENT = "e2e-history-parent";
export const COPY = "e2e-history-copy";

/** The Core Set's Spider-Man deck. */
const PARENT_CARDS: Record<string, number> = {
  ...{ "01002": 1, "01003": 2, "01004": 2, "01005": 3, "01006": 1, "01007": 2, "01008": 2, "01009": 2, "01058": 1 },
  ...{ "01059": 1, "01060": 2, "01061": 2, "01062": 2, "01063": 2, "01064": 2, "01065": 2, "01083": 1, "01084": 1 },
  ...{ "01085": 1, "01086": 1, "01087": 1, "01088": 1, "01089": 1, "01090": 1, "01091": 1, "01092": 1, "01093": 1 },
};
/** Two cards swapped for third copies of two others. */
const COPY_CARDS: Record<string, number> = { ...PARENT_CARDS, "01061": 1, "01065": 1, "01060": 3, "01064": 3 };

/**
 * "Web of Justice" with three games (two won) before "Tempo" was copied from it and one lost after; Tempo with two
 * cards changed and three won games of its own, one of them in a campaign with a card it was given there.
 */
export async function seedCopiedDeck(page: Page): Promise<void> {
  await page.evaluate(
    async ({ parent, copy, parentCards, copyCards }) => {
      const { IdbGameStorage } = (await import("/src/engine/idb-game-storage.ts")) as never as {
        IdbGameStorage: new () => { create(meta: unknown, state: unknown): Promise<void> };
      };
      const { SAVE_SCHEMA } = (await import("/src/engine/game-storage.ts")) as never as { SAVE_SCHEMA: number };
      const day = (n: number) => Date.UTC(2026, 11, n, 12);
      const listed = (cards: Record<string, number>) =>
        Object.entries(cards).map(([cardId, quantity]) => ({ cardId, quantity }));
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("mc-decks", 1);
        request.onupgradeneeded = () => request.result.createObjectStore("decks", { keyPath: "id" });
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction("decks", "readwrite");
        const shared = { identityCardId: "01001a", aspects: ["justice"] };
        const at = "2026-12-01T00:00:00.000Z";
        const stored = { ...shared, poolVersion: "e2e", source: { kind: "userBuilt", createdAt: at }, updatedAt: at };
        tx.objectStore("decks").put({ ...stored, id: parent, name: "Web of Justice", cards: listed(parentCards) });
        tx.objectStore("decks").put({
          ...stored,
          id: copy,
          name: "Tempo",
          cards: listed(copyCards),
          lineage: {
            keep: true,
            from: [
              { ...shared, key: `custom:${parent}`, name: "Web of Justice", at: day(10), cards: listed(parentCards) },
            ],
          },
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      const store = new IdbGameStorage();
      const games = [
        { deckId: parent, on: 1, won: true },
        { deckId: parent, on: 2, won: true },
        { deckId: parent, on: 3, won: false },
        { deckId: parent, on: 20, won: false },
        { deckId: copy, on: 11, won: true },
        { deckId: copy, on: 12, won: true },
        { deckId: copy, on: 13, won: true, reward: "01066" },
      ];
      for (const [i, { deckId, on, won, reward }] of games.entries()) {
        const copies = Object.entries(deckId === copy ? copyCards : parentCards);
        const deck = [...copies.flatMap(([id, n]) => Array<string>(n).fill(id)), ...(reward ? [reward] : [])];
        const seat = {
          ...{ identityCardId: "01001a", deck, aspects: ["justice"], deckId },
          deckName: deckId === copy ? "Tempo" : "Web of Justice",
        };
        await store.create(
          {
            id: `e2e-history-${i}`,
            schema: SAVE_SCHEMA,
            config: {
              ...{ scenarioId: "rhino", difficulty: "standard", players: [seat], seed: i },
              ...(reward ? { campaign: { seats: [{ grantedCardIds: [reward] }] } } : {}),
            },
            createdAt: day(on),
            updatedAt: day(on) + 3_600_000,
            status: won ? "won" : "lost",
            round: 5,
            commandCount: 50,
            outcome: won
              ? { result: "win", reason: "villainDefeated" }
              : { result: "loss", reason: "mainSchemeCompleted" },
            campaignId: reward ? "e2e-campaign" : null,
            campaignNodeId: null,
            summary: {
              ...{ lossReason: won ? null : "schemeCompleted", heroesDefeated: 0, winners: [], alliesPlayed: 1 },
              seats: [
                {
                  ...seat,
                  ...{ plays: { "01002": 1, "01005": 2 }, activations: {}, entered: {}, damage: 14, thwart: 5 },
                  ...{ defeated: false, drawn: 12, drawnCards: { "01005": 2 } },
                },
              ],
              ...{ villains: ["Rhino"], version: 8, sideSchemes: { seen: {}, defeated: {} } },
            },
          },
          {},
        );
      }
    },
    { parent: PARENT, copy: COPY, parentCards: PARENT_CARDS, copyCards: COPY_CARDS },
  );
}

/** Opens the saved deck in the deck builder from Decks: Edit on the rail, on Deck check, or in a phone's deck options. */
export async function editFromDecks(page: Page, deckId: string): Promise<void> {
  await page.goto("/?screen=decks&unlock=all");
  const decks = page.locator('[data-scene="Decks"]');
  await decks.locator("input").first().waitFor({ timeout: 30_000 });
  const row = page.locator(`[data-stop="deck:${deckId}"]`).first();
  await row.waitFor({ state: "attached", timeout: 30_000 });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  // Pressed until the builder is up: a press on the deck already selected opens Deck check, which can land over the rail.
  const edit = page
    .locator(["edit-deck", "stats-edit", "action:edit"].map((key) => `[data-stop="${key}"]:visible`).join(", "))
    .last();
  await expect(async () => {
    await edit.click({ timeout: 2_000 }).catch(() => undefined);
    await expect(page.locator('[data-scene="DeckBuilder"]')).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}
