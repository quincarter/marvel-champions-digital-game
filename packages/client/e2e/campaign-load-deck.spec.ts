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

const ENERGY = "01088";
const TENACITY = "01093";
const TECH_UPGRADE = "04155";

interface StoredLine {
  readonly cardId: string;
  readonly quantity: number;
}

interface StoredSeat {
  readonly seatNumber: number;
  readonly deck: {
    readonly identityCardId: string;
    readonly aspects: readonly string[];
    readonly cards: readonly StoredLine[];
  };
  readonly grants: readonly { readonly cardId: string }[];
}

/**
 * `deck`: saves a genuinely different legal deck for seat 1's hero (the seat's own cards without Energy and with a second
 * Tenacity), as Decks & Collection would store it. `grant`: gives seat 1 a campaign grant (a Tech upgrade, MC10 p. 3).
 */
async function seedRunAndSavedDeck(page: Page, part: "deck" | "grant"): Promise<void> {
  await page.evaluate(
    async ({ id, name, energy, tenacity, tech, part }) => {
      const open = (db: string, upgrade?: (d: IDBDatabase) => void) =>
        new Promise<IDBDatabase>((resolve, reject) => {
          const request = indexedDB.open(db, 1);
          request.onupgradeneeded = () => upgrade?.(request.result);
          request.onerror = () => reject(request.error);
          request.onsuccess = () => resolve(request.result);
        });
      const done = (tx: IDBTransaction) =>
        new Promise<void>((resolve, reject) => {
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      type Run = { updatedAt?: number; createdAt?: number; seats: StoredSeat[] };
      const campaigns = await open("mc-campaigns");
      const runs = await new Promise<Run[]>((resolve, reject) => {
        const all = campaigns.transaction("campaigns", "readonly").objectStore("campaigns").getAll();
        all.onsuccess = () => resolve(all.result as Run[]);
        all.onerror = () => reject(all.error);
      });
      const stamp = (run: Run): number => run.updatedAt ?? run.createdAt ?? 0;
      const run = runs.sort((x, y) => stamp(y) - stamp(x))[0];
      const seat = run?.seats.find((s) => s.seatNumber === 1);
      if (!run || !seat) throw new Error("no campaign run with a seat 1");
      const own = seat.deck.cards;
      const granted = {
        ...seat,
        deck: { ...seat.deck, cards: [...own, { cardId: tech, quantity: 1 }] },
        grants: [{ cardId: tech, permanence: "campaign", grantedAtNodeId: "crossbones" }],
      };
      if (part === "grant") {
        const write = campaigns.transaction("campaigns", "readwrite");
        const seeded = (seats: StoredSeat[]): StoredSeat[] => seats.map((s) => (s.seatNumber === 1 ? granted : s));
        // A composed issue is rolled back to its `logBefore` when the deck is opened: that copy gets the grant too.
        const attempt = (run as { attempt?: { logBefore: { seats: StoredSeat[] } } }).attempt;
        write.objectStore("campaigns").put({
          ...run,
          seats: seeded(run.seats),
          ...(attempt
            ? { attempt: { ...attempt, logBefore: { ...attempt.logBefore, seats: seeded(attempt.logBefore.seats) } } }
            : {}),
        });
        await done(write);
        campaigns.close();
        return;
      }
      campaigns.close();
      const cards = own
        .filter((line) => line.cardId !== energy)
        .map((line) => (line.cardId === tenacity ? { ...line, quantity: line.quantity + 1 } : line));
      const decks = await open("mc-decks", (d) => d.createObjectStore("decks", { keyPath: "id" }));
      const tx = decks.transaction("decks", "readwrite");
      tx.objectStore("decks").put({
        id,
        name,
        identityCardId: seat.deck.identityCardId,
        aspects: seat.deck.aspects,
        cards,
        poolVersion: "e2e",
        source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
        updatedAt: "2026-12-01T00:00:00.000Z",
      });
      await done(tx);
      decks.close();
    },
    { id: SAVED_ID, name: SAVED_NAME, energy: ENERGY, tenacity: TENACITY, tech: TECH_UPGRADE, part },
  );
}

/** Seat 1 of the newest run, as storage holds it. */
const storedSeat = (page: Page): Promise<StoredSeat | null> =>
  page.evaluate(
    () =>
      new Promise<StoredSeat | null>((resolve, reject) => {
        const request = indexedDB.open("mc-campaigns", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction("campaigns", "readonly").objectStore("campaigns").getAll();
          all.onsuccess = () => {
            type Run = { updatedAt?: number; createdAt?: number; seats: StoredSeat[] };
            const stamp = (run: Run): number => run.updatedAt ?? run.createdAt ?? 0;
            const runs = (all.result as Run[]).sort((x, y) => stamp(y) - stamp(x));
            resolve(runs[0]?.seats.find((s) => s.seatNumber === 1) ?? null);
            request.result.close();
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );

/** The deck the newest run says seat 1 plays, for the deck's stats (issue #1655). */
const storedSource = (page: Page): Promise<unknown> =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const request = indexedDB.open("mc-campaigns", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const all = request.result.transaction("campaigns", "readonly").objectStore("campaigns").getAll();
          all.onsuccess = () => {
            type Run = { updatedAt?: number; createdAt?: number; seatDecks?: Record<string, unknown> };
            const stamp = (run: Run): number => run.updatedAt ?? run.createdAt ?? 0;
            const runs = (all.result as Run[]).sort((x, y) => stamp(y) - stamp(x));
            resolve(runs[0]?.seatDecks?.["1"] ?? null);
            request.result.close();
          };
          all.onerror = () => reject(all.error);
        };
      }),
  );

const quantityOf = (seat: StoredSeat, cardId: string): number =>
  seat.deck.cards.filter((line) => line.cardId === cardId).reduce((sum, line) => sum + line.quantity, 0);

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
  await seedRunAndSavedDeck(page, "deck");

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

  // A campaign grant on the seat (a Tech upgrade, MC10 p. 3), which a loaded deck must keep.
  await seedRunAndSavedDeck(page, "grant");
  const before = (await storedSeat(page))!;
  expect(quantityOf(before, ENERGY), "the seat starts with Energy").toBe(1);
  expect(quantityOf(before, TECH_UPGRADE), "the seeded grant is stored").toBe(1);

  // Load the saved deck: its cards come over with the campaign's Tech upgrade, the status says so, and Save keeps it.
  await openSeatDeck(page, narrow);
  await clickStop(page, "load-deck", "DeckBuilder");
  await settle(page);
  await clickStop(page, `start:saved:${SAVED_ID}`, "DeckBuilder");
  await settle(page);
  expect(await statusText(page)).toContain(`Loaded ${SAVED_NAME}`);

  // A trip to Deck check and back keeps the deck before the load on offer.
  await clickStop(page, "deck-review", "DeckBuilder");
  await waitForScene(page, "DeckCheck");
  await settle(page);
  await clickStop(page, "edit-deck", "DeckCheck");
  await waitForScene(page, "DeckBuilder");
  await settle(page);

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
  const after = (await storedSeat(page))!;
  expect(after.deck.identityCardId).toBe(before.deck.identityCardId);
  expect(after.deck.aspects).toEqual(before.deck.aspects);
  expect(await storedSource(page), "the run's games count toward the loaded deck").toEqual({
    deckId: SAVED_ID,
    deckName: SAVED_NAME,
    printing: null,
  });
  expect(quantityOf(after, ENERGY), "the saved deck has no Energy").toBe(0);
  expect(quantityOf(after, TENACITY)).toBe(quantityOf(before, TENACITY) + 1);
  expect(quantityOf(after, TECH_UPGRADE), "the campaign's Tech upgrade is kept").toBe(1);
  expect(after.grants.map((grant) => grant.cardId)).toEqual([TECH_UPGRADE]);
  const total = (seat: StoredSeat): number => seat.deck.cards.reduce((sum, line) => sum + line.quantity, 0);
  expect(total(after)).toBe(total(before));

  // Opening the editor again shows the saved deck, with nothing left unsaved.
  await openSeatDeck(page, narrow);
  expect(await statusText(page)).toBe("");
  await clickStop(page, "back", "DeckBuilder");
  await waitForScene(page, "CampaignBriefing");
  expect(errors).toEqual([]);
});
