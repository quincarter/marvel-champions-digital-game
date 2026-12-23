import { expect, test, type Page } from "@playwright/test";
import { activeScenes, settle, trackPageErrors, waitFor } from "./helpers.js";
import { installWave6Helpers, routeStops } from "./wave6-helpers-a.js";
import { openApp } from "./wave6-helpers-b.js";

/**
 * Deck builder search in Spanish (issue #1655): with the card language Spanish, `x:` reads the Spanish rules text,
 * the field names and values may be Spanish, and the cheat sheet shows Spanish examples that filter the pool.
 */

const cardStops = async (page: Page): Promise<string[]> =>
  ((await routeStops(page, "DeckBuilder"))?.stops ?? [])
    .filter((s) => s.key.startsWith("card:"))
    .map((s) => s.key.slice(5));

const searchInput = (page: Page) =>
  page.locator('[data-scene="DeckBuilder"] mc-search-field[data-stop="filter-text"] input');

async function openSpanishBuilder(page: Page): Promise<string[]> {
  await page.addInitScript(() => localStorage.setItem("mc-settings", '{"cardLanguage":"es"}'));
  await installWave6Helpers(page);
  await openApp(page, "screen=deck-builder", { landing: "DeckBuilder" });
  // The pool worker answers the first list after loading the pool (issue #1091): wait for it, not a fixed time.
  return waitFor(
    async () => {
      const cards = await cardStops(page);
      return cards.length > 0 ? cards : null;
    },
    "the pool list",
    30_000,
  );
}

test("Spanish terms and text filter the pool", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the phone folds the search behind its filters");
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  const all = await openSpanishBuilder(page);
  const input = searchInput(page);
  await expect(input).toBeVisible();

  for (const query of ["x:cambies", "tipo:aliado rasgo:vengador", "clave:usos coste<3", "vengador"]) {
    await input.fill(query);
    await waitFor(
      async () => {
        const cards = await cardStops(page);
        return cards.length > 0 && cards.join() !== all.join() ? cards : null;
      },
      `cards for ${query}`,
      30_000,
    );
    await input.fill("");
    await waitFor(
      async () => ((await cardStops(page)).join() === all.join() ? true : null),
      "the pool is whole again",
      30_000,
    );
  }
  expect(errors).toEqual([]);
});

test("the cheat sheet shows a Spanish example, and Use filters the pool with it", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the phone folds the search behind its filters");
  test.setTimeout(180_000);
  const all = await openSpanishBuilder(page);
  const help = await waitFor(
    async () => (await routeStops(page, "DeckBuilder"))?.stops.find((s) => s.key === "filter-help") ?? null,
    "the ? button",
    15_000,
  );
  await page.mouse.click(help.rect.x + help.rect.width / 2, help.rect.y + help.rect.height / 2);
  const sheet = page.locator('[data-scene="SearchHelpSheet"]');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("coste:2").first()).toBeVisible();
  await settle(page);
  // Row 7 is the second example, after the cost term: the card type.
  await sheet.locator('[data-stop="use:7"]').click();
  await waitFor(
    async () => (!(await activeScenes(page)).includes("SearchHelpSheet") ? true : null),
    "the sheet closes",
  );
  await expect(searchInput(page)).toHaveValue("tipo:aliado");
  await waitFor(
    async () => {
      const cards = await cardStops(page);
      return cards.length > 0 && cards.join() !== all.join() ? true : null;
    },
    "the example filters the pool",
    30_000,
  );
});
