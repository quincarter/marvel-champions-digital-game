import { expect, test, type Page } from "@playwright/test";
import { activeScenes, clickText, waitFor } from "./helpers.js";
import { clickStop, hasStop } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Issue #1348: Back from a deck on Decks & Collection came back to every list with the search and the chips cleared.
 * The list chip, the search and the filter chips now stay as the player left them for Deck check; the title screen
 * forgets them, so the next visit from there opens as the "Deck list on open" setting says.
 */

const PANEL = `[data-scene="Decks"]`;
const search = (page: Page) => page.locator(`${PANEL} [data-stop="deck-search"] input`);
const rows = (page: Page) => page.locator(`${PANEL} [data-stop^="deck:"]`);
const preconChip = (page: Page) => page.locator(`${PANEL} [data-stop="deck-chip:list:precon"] [aria-pressed]`).first();

const waitForScene = (page: Page, scene: string): Promise<true> =>
  waitFor(async () => ((await activeScenes(page)).includes(scene) ? true : null), `scene ${scene}`, 30_000);

/** The row count once it has held for a second. */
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

test("Back from Deck check keeps the deck list, search and chips; Title forgets them (#1348)", async ({ page }) => {
  test.setTimeout(150_000);
  // A tap on a row opens Deck check on a wide screen; a narrow one opens the deck's actions sheet instead.
  test.skip((page.viewportSize()?.width ?? 0) < 1000, "a row opens Deck check only on a wide screen");
  await openApp(page);
  await openDecks(page);
  const all = await rows(page).count();

  // Preconstructed alone, then a search on top of it.
  await clickStop(page, "filters-toggle", "Decks");
  await clickStop(page, "deck-chip:list:precon", "Decks");
  await expect(preconChip(page)).toHaveAttribute("aria-pressed", "true");
  await search(page).click();
  await search(page).pressSequentially("spider");
  await waitFor(
    async () => {
      const now = await rows(page).count();
      return now > 0 && now < all ? now : null;
    },
    "the search narrows the list",
    15_000,
  );
  // The worker's ranking can answer more than once: read the rows once they hold still.
  const narrowed = await stableCount(page);
  const first = await rows(page).first().getAttribute("data-stop");

  // Open the first deck, then Back.
  await rows(page).first().click();
  await waitForScene(page, "DeckCheck");
  await waitFor(async () => ((await hasStop(page, "back", "DeckCheck")) ? true : null), "Deck check is up", 20_000);
  await clickStop(page, "back", "DeckCheck");
  await waitForScene(page, "Decks");
  await waitFor(async () => ((await rows(page).count()) > 0 ? true : null), "the deck rows again", 30_000);

  await expect(search(page)).toHaveValue("spider");
  await expect(preconChip(page)).toHaveAttribute("aria-pressed", "true");
  expect(await stableCount(page), "the same rows as before").toBe(narrowed);
  expect(await rows(page).first().getAttribute("data-stop")).toBe(first);

  // Back to Title and in again: a fresh visit, as the setting (All) says.
  await clickStop(page, "back", "Decks");
  await waitForScene(page, "Title");
  await openDecks(page);
  await expect(search(page)).toHaveValue("");
  await waitFor(async () => ((await rows(page).count()) === all ? true : null), "every list again", 15_000);
});
