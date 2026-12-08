import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, pressKey, settle, waitFor } from "./helpers.js";
import { routeStops } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Issue #1348: Back from a deck on Decks & Collection came back to every list with the search and the chips cleared.
 * The list chip, the search and the filter chips now stay as the player left them, and so does the selected deck;
 * the title screen forgets them, so the next visit from there opens as the "Deck list on open" setting says. A wide
 * screen opens Deck check from the row; a phone opens the deck's actions sheet, whose Check does.
 */

const PANEL = `[data-scene="Decks"]`;
const SHEET = "DeckActionsSheet";
const search = (page: Page) => page.locator(`${PANEL} [data-stop="deck-search"] input`);
const rows = (page: Page) => page.locator(`${PANEL} [data-stop^="deck:"]`);
const preconChip = (page: Page) => page.locator(`${PANEL} [data-stop="deck-chip:list:precon"] [aria-pressed]`).first();
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

const waitForScene = (page: Page, scene: string): Promise<true> =>
  waitFor(async () => ((await activeScenes(page)).includes(scene) ? true : null), `scene ${scene}`, 30_000);

/** A press on a stop the way the device makes one: a touch on a phone, a click elsewhere. */
async function tap(page: Page, scene: string, key: string): Promise<void> {
  const find = async () => ((await routeStops(page, scene))?.stops ?? []).find((s) => s.key === key) ?? null;
  await waitFor(find, `${scene} ${key}`, 15_000);
  await settle(page, { quietMs: 200, maxMs: 1200 });
  const { rect } = (await waitFor(find, `${scene} ${key}`, 15_000))!;
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2;
  if (isPhone(page)) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

/** The row count once it has held for a second (the worker's ranking can answer more than once). */
async function stableCount(page: Page): Promise<number> {
  let last = -1;
  let since = Date.now();
  for (const end = Date.now() + 15_000; Date.now() < end;) {
    const now = await rows(page).count();
    if (now !== last) [last, since] = [now, Date.now()];
    else if (Date.now() - since >= 1000) return now;
    await page.waitForTimeout(150);
  }
  return last;
}

async function openDecks(page: Page): Promise<void> {
  await clickText(page, "Decks", { sceneKey: "Title" });
  await waitForScene(page, "Decks");
  await waitFor(async () => ((await rows(page).count()) > 3 ? true : null), "the deck rows", 30_000);
}

/** The list, search and chip as they were left, and `deckKey` the selected row. */
async function expectKept(page: Page, narrowed: number, deckKey: string): Promise<void> {
  await waitFor(async () => ((await rows(page).count()) > 0 ? true : null), "the deck rows again", 30_000);
  await expect(search(page)).toHaveValue("spider");
  await expect(preconChip(page)).toHaveAttribute("aria-pressed", "true");
  expect(await stableCount(page), "the same rows as before").toBe(narrowed);
  const selected = page.locator(`${PANEL} [data-stop="${deckKey}"] mc-media-row`).first();
  await waitFor(
    async () => ((await selected.evaluate((el) => (el as unknown as { selected: boolean }).selected)) ? true : null),
    `${deckKey} selected again`,
    15_000,
  );
}

test("Back from Deck check and Player stats keeps the list, search, chips and deck; Title forgets them (#1348)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openApp(page);
  await openDecks(page);
  const all = await rows(page).count();

  // Preconstructed alone, then a search on top of it.
  if (!((await routeStops(page, "Decks"))?.stops ?? []).some((s) => s.key === "deck-chip:list:precon"))
    await tap(page, "Decks", "filters-toggle");
  await tap(page, "Decks", "deck-chip:list:precon");
  await expect(preconChip(page)).toHaveAttribute("aria-pressed", "true");
  await search(page).click();
  await search(page).pressSequentially("spider");
  await waitFor(
    async () => {
      const now = await rows(page).count();
      return now > 1 && now < all ? now : null;
    },
    "the search narrows the list",
    15_000,
  );
  const narrowed = await stableCount(page);
  // The second row: the first is what a fresh visit would select anyway.
  const deckKey = (await rows(page).nth(1).getAttribute("data-stop"))!;

  // Open it in Deck check (a phone goes through the deck's actions sheet), then Back.
  await tap(page, "Decks", deckKey);
  if (isPhone(page)) {
    await waitForScene(page, SHEET);
    await tap(page, SHEET, "action:check");
  }
  await waitForScene(page, "DeckCheck");
  await tap(page, "DeckCheck", "back");
  await waitForScene(page, "Decks");
  await expectKept(page, narrowed, deckKey);

  // Player stats asks for no deck on the way back: the selected one still comes back once the saved decks load.
  await tap(page, "Decks", "player-stats");
  await waitForScene(page, "PlayerStats");
  await settle(page);
  await pressKey(page, "Escape");
  await waitForScene(page, "Decks");
  await expectKept(page, narrowed, deckKey);

  // Back to Title and in again: a fresh visit, as the setting (All) says.
  await tap(page, "Decks", "back");
  await waitForScene(page, "Title");
  await openDecks(page);
  await expect(search(page)).toHaveValue("");
  await waitFor(async () => ((await rows(page).count()) === all ? true : null), "every list again", 15_000);
});
