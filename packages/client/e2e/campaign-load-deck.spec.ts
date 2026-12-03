import { expect, test, type Page } from "@playwright/test";
import { settle, waitFor } from "./helpers.js";
import { clickStop, installWave6Helpers, routeStops, trackErrors, waitForScene } from "./wave6-helpers-a.js";

/**
 * Issue #1150: between games a campaign seat can load one of the player's saved decks for its hero (or a precon) over
 * its deck (MC10 p. 3), instead of editing it card by card. The load only changes the builder: Save changes keeps it,
 * and "Keep my deck" goes back to the deck as it was.
 */

const SAVED_ID = "e2e-saved-1150";
const SAVED_NAME = "My e2e build";

interface StoredRun {
  readonly updatedAt?: number;
  readonly createdAt?: number;
  readonly seats: readonly {
    readonly seatNumber: number;
    readonly deck: { readonly identityCardId: string; readonly cards: readonly unknown[] };
  }[];
}

/** Saves a deck for seat 1's hero (a copy of the seat's cards on Aggression), as Decks & Collection would store it. */
async function saveDeckForSeatHero(page: Page): Promise<void> {
  await page.evaluate(
    async ({ id, name }) => {
      const open = (db: string, upgrade?: (d: IDBDatabase) => void) =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(db, 1);
          request.onupgradeneeded = () => upgrade?.(request.result);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => resolve(request.result);
        });
      const campaigns = await open("mc-campaigns");
      const runs = await new Promise<StoredRun[]>((resolve, reject) => {
        const all = campaigns.transaction("campaigns", "readonly").objectStore("campaigns").getAll();
        all.onsuccess = () => resolve(all.result as StoredRun[]);
        all.onerror = () => reject(all.error);
      });
      campaigns.close();
      const stamp = (run: StoredRun): number => run.updatedAt ?? run.createdAt ?? 0;
      const seat = runs.sort((a, b) => stamp(b) - stamp(a))[0]?.seats.find((s) => s.seatNumber === 1);
      if (!seat) throw new Error("no campaign run with a seat 1");
      const decks = await open("mc-decks", (d) => d.createObjectStore("decks", { keyPath: "id" }));
      await new Promise<void>((resolve, reject) => {
        const tx = decks.transaction("decks", "readwrite");
        tx.objectStore("decks").put({
          id,
          name,
          identityCardId: seat.deck.identityCardId,
          aspects: ["aggression"],
          cards: seat.deck.cards,
          poolVersion: "e2e",
          source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
          updatedAt: "2026-12-01T00:00:00.000Z",
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      decks.close();
    },
    { id: SAVED_ID, name: SAVED_NAME },
  );
}

async function openSeatDeck(page: Page, narrow: boolean): Promise<void> {
  await clickStop(page, "deck-seat-1", "CampaignBriefing");
  await waitForScene(page, "DeckBuilder");
  await settle(page);
  if (narrow) await clickStop(page, "tab:deck", "DeckBuilder");
}

/** The builder's status line, read through the page's shadow roots whether or not it is scrolled into view. */
const statusText = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const walk = (root: Document | ShadowRoot): string | null => {
      const hit = root.querySelector<HTMLElement>("p.status[data-key=status]");
      if (hit) return hit.textContent ?? "";
      for (const element of root.querySelectorAll<HTMLElement>("*")) {
        const found = element.shadowRoot ? walk(element.shadowRoot) : null;
        if (found !== null) return found;
      }
      return null;
    };
    return walk(document) ?? "";
  });

const stopKeys = async (page: Page): Promise<string[]> =>
  ((await routeStops(page, "DeckBuilder"))?.stops ?? []).map((stop) => stop.key);

test("a campaign seat loads a saved deck for its hero, keeps it on Save, and Keep my deck changes nothing", async ({
  page,
}, info) => {
  test.setTimeout(150_000);
  const narrow = info.project.name === "phone";
  const errors = trackErrors(page);
  await installWave6Helpers(page);
  await page.goto("/?unlock=all&screen=campaign-briefing&campaign=trors");
  await waitForScene(page, "CampaignBriefing");
  await settle(page);
  await saveDeckForSeatHero(page);

  // Keep my deck: back to the deck as the run has it, nothing unsaved.
  await openSeatDeck(page, narrow);
  await waitFor(async () => ((await stopKeys(page)).includes("load-deck") ? true : null), "Load a deck");
  await clickStop(page, "load-deck", "DeckBuilder");
  await settle(page);
  const choices = await stopKeys(page);
  expect(choices).toContain(`start:saved:${SAVED_ID}`);
  expect(
    choices.some((key) => key.startsWith("start:precon:")),
    "the hero's precons are offered too",
  ).toBe(true);
  await clickStop(page, "start:back", "DeckBuilder");
  await settle(page);
  expect(await stopKeys(page)).toContain("load-deck");
  await clickStop(page, "back", "DeckBuilder");
  await waitForScene(page, "CampaignBriefing");
  await settle(page);

  // Load the saved deck: its aspect comes over, the status says so, and Save changes keeps it.
  await openSeatDeck(page, narrow);
  await clickStop(page, "load-deck", "DeckBuilder");
  await settle(page);
  await clickStop(page, `start:saved:${SAVED_ID}`, "DeckBuilder");
  await settle(page);
  // The status line sits under the deck's legality lines (here a long list: the copy keeps the seat's Justice cards).
  expect(await statusText(page)).toContain(`Loaded ${SAVED_NAME}`);

  // The deck before the load is offered back first, then the saved deck is loaded again.
  await clickStop(page, "load-deck", "DeckBuilder");
  await settle(page);
  expect(await stopKeys(page)).toContain("start:before-load");
  await clickStop(page, "start:before-load", "DeckBuilder");
  await settle(page);
  expect(await statusText(page)).toContain("back as it was before the load");
  await clickStop(page, "load-deck", "DeckBuilder");
  await settle(page);
  expect(await stopKeys(page)).not.toContain("start:before-load");
  await clickStop(page, `start:saved:${SAVED_ID}`, "DeckBuilder");
  await settle(page);
  await clickStop(page, "save", "DeckBuilder");
  await waitForScene(page, "CampaignBriefing", 20_000);
  await settle(page);
  const aspects = await page.evaluate(
    () =>
      new Promise<readonly string[]>((resolve, reject) => {
        const request = indexedDB.open("mc-campaigns", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction("campaigns", "readonly").objectStore("campaigns").getAll();
          all.onsuccess = () => {
            const runs = all.result as (StoredRun & { seats: { seatNumber: number; deck: { aspects: string[] } }[] })[];
            const stamp = (run: StoredRun): number => run.updatedAt ?? run.createdAt ?? 0;
            const seat = runs.sort((a, b) => stamp(b) - stamp(a))[0]?.seats.find((s) => s.seatNumber === 1);
            resolve(seat?.deck.aspects ?? []);
            request.result.close();
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );
  expect(aspects).toEqual(["aggression"]);
  expect(errors).toEqual([]);
});
