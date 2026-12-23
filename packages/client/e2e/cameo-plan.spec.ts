import { expect, test, type Page } from "@playwright/test";
import { findText, isPhonePage, pressKey, settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, hasStop } from "./wave6-helpers-a.js";
import { openApp, type Rect } from "./wave6-helpers-b.js";

/**
 * Issue #1655: the ally a saved deck plans to bring with Cameo (58031) shows in Deck check, goes into the Showcase
 * picture, and is listed first and marked as suggested when a game with the deck reaches Cameo's search. It is only a
 * suggestion: nothing is picked for the player.
 */

const DECK_ID = "e2e-cameo";
/** Wolverine: late in title order, so being first can only be the suggestion. */
const ALLY = "47002";
/** A legal Leadership Wonder Man deck with one Cameo. */
const LINES: readonly (readonly [string, number])[] = [
  ["58002", 1],
  ["58003", 3],
  ["58004", 2],
  ["58005", 3],
  ["58006", 2],
  ["58007", 1],
  ["58008", 1],
  ["58009", 1],
  ["58010", 1],
  ["58011", 1],
  ["58031", 1],
  ["01085", 3],
  ["01086", 3],
  ["01087", 3],
  ["01093", 3],
  ["03025", 3],
  ["03034", 3],
  ["05023", 3],
  ["05024", 3],
  ["05033", 1],
];

const panel = `#mc-ui [data-scene="DeckCheck"]`;

async function seedDeck(page: Page): Promise<void> {
  const record = {
    id: DECK_ID,
    name: "E2E Cameo plan",
    identityCardId: "58001a",
    aspects: ["leadership"],
    cards: LINES.map(([cardId, quantity]) => ({ cardId, quantity })),
    cameoAlly: ALLY,
    poolVersion: "e2e",
    source: { kind: "userBuilt", createdAt: "2026-12-01T00:00:00.000Z" },
    updatedAt: "2026-12-01T00:00:00.000Z",
  };
  await page.evaluate(async (deck) => {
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
    tx.objectStore("decks").put(deck);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, record);
}

/** Records the group labels of every Showcase picture asked of the worker (its words cannot be read off a JPEG). */
async function watchShowcase(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const labels: string[] = [];
    (window as unknown as { __showcaseLabels: string[] }).__showcaseLabels = labels;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      const spec = (args[0] as { spec?: { groups?: { label: string }[] } } | null)?.spec;
      for (const group of spec?.groups ?? []) labels.push(group.label);
      return (post as (...a: unknown[]) => void).apply(this, args);
    } as typeof post;
  });
}

/** A press on the saved deck's row: a computer opens its Check; a phone offers the row's actions first. */
async function openDeckRow(page: Page, action: "check" | "play"): Promise<void> {
  await openApp(page, "screen=decks&unlock=all", { landing: "Decks" });
  await page.locator(`[data-key="row:${DECK_ID}"]`).first().click();
  if (isPhonePage(page)) {
    await clickStop(page, `action:${action}`, "DeckActionsSheet", 30_000);
    return;
  }
  await waitFor(async () => ((await hasStop(page, "back", "DeckCheck")) ? true : null), "Deck check opens", 30_000);
  if (action === "play") {
    await clickStop(page, "back", "DeckCheck");
    await clickStop(page, "stats-play", "Decks", 30_000);
  }
}

test("Deck check and the Showcase show the planned ally", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await watchShowcase(page);
  await openApp(page, "unlock=all");
  await seedDeck(page);
  await openDeckRow(page, "check");
  if (isPhonePage(page)) await clickStop(page, "tab:cards", "DeckCheck", 30_000);
  await expect(page.locator(`${panel} mc-card-sections`).getByText("CAMEO PLAN · NOT IN THE DECK")).toHaveCount(1, {
    timeout: 30_000,
  });
  await expect(page.locator(`${panel} mc-card-sections [data-key="card:${ALLY}"]`)).toHaveCount(1);
  // Not a card of the deck: the count is the deck's own.
  expect((await findText(page, "41", "DeckCheck")).length).toBeGreaterThan(0);

  await clickStop(page, "showcase", "DeckCheck");
  await waitFor(
    async () =>
      (await page.evaluate(() => (window as unknown as { __showcaseLabels: string[] }).__showcaseLabels)).includes(
        "CAMEO PLAN",
      )
        ? true
        : null,
    "the picture includes the planned ally",
    90_000,
  );
  await pressKey(page, "Escape");
  expect(errors).toEqual([]);
});

interface SetupDealDebug {
  rects(): [string, Rect][];
}
interface ChoiceDebug {
  allRects(): (readonly [string, Rect])[];
  selected(): string[];
}

test("a game's Cameo search lists the planned ally first, marked and not picked", async ({ page }) => {
  test.setTimeout(240_000);
  const errors = trackPageErrors(page);
  await openApp(page, "unlock=all");
  await seedDeck(page);
  await openDeckRow(page, "play");
  await clickStop(page, "scenario:rhino", "ScenarioSelect", 30_000);
  await clickStop(page, "next", "ScenarioSelect");
  await clickStop(page, "play", "Seats", 30_000);
  await clickStop(page, "deal-it-out", "Setup", 30_000);
  await clickStop(page, "skip", "ScenarioIntro", 30_000);

  // Keep the opening hand: Cameo's Setup resolves after the mulligan.
  const keep = await waitFor(
    async () =>
      page.evaluate(() => {
        const debug = (window as unknown as { __mcSetupDealDebug?: SetupDealDebug }).__mcSetupDealDebug;
        return debug?.rects().find(([key]) => key === "decline")?.[1] ?? null;
      }),
    "the mulligan",
    60_000,
  );
  await settle(page);
  await page.mouse.click(keep.x + keep.width / 2, keep.y + keep.height / 2);

  const tag = await waitFor(
    async () => (await findText(page, "Suggested: your plan", "ChoiceOverlay"))[0] ?? null,
    "the suggested ally",
    60_000,
  );
  const sheet = await page.evaluate(() => {
    const debug = (window as unknown as { __mcChoiceDebug: ChoiceDebug }).__mcChoiceDebug;
    return { rects: debug.allRects(), selected: debug.selected() };
  });
  const tiles = sheet.rects.filter(([key]) => key.startsWith("option:") && !key.startsWith("option:page:"));
  const [first] = [...tiles].sort(([, a], [, b]) => a.y - b.y || a.x - b.x);
  expect(first![0]).toBe(`option:${ALLY}`);
  const at = first![1];
  expect(tag.x).toBeGreaterThan(at.x);
  expect(tag.x).toBeLessThan(at.x + at.width);
  expect(tag.y).toBeGreaterThan(at.y);
  expect(tag.y).toBeLessThan(at.y + at.height);
  expect(sheet.selected).toEqual([]);
  expect(errors).toEqual([]);
});
