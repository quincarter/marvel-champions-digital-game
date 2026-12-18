import { expect, test, type Page } from "@playwright/test";
import { pressHookStop, settle, trackPageErrors, waitFor } from "./helpers.js";
import { waitForScene } from "./wave6-helpers-a.js";
import { hook, openApp } from "./wave6-helpers-b.js";
import { press, stopOf } from "./wave7-deck-builder-helpers.js";

/**
 * Take your seats with "Random hero draws from" set to Tinkerer (#1558): Random rolls a hero and an aspect combination.
 * With only the precons on this device most rolls have no deck, and then a sheet says so and offers Create deck, Import
 * deck and Reroll. Create deck opens the builder on that hero with the rolled aspects chosen, and a deck saved there comes
 * back to Take your seats seated, also after a trip through Deck check; Import deck opens Decks on the import box, and its
 * Back comes back to the seats as they were. A roll this device has a deck for seats it with no sheet.
 */

type Roll = { identityCardId: string; aspects: string[]; kind: string; deckId: string | null } | null;

const rollNow = (page: Page): Promise<Roll> => hook<Roll>(page, "__mcSeatsDebug", "tinkerer");
const seats = async (page: Page): Promise<string[]> => (await hook<string[]>(page, "__mcSeatsDebug", "seats")) ?? [];

async function openSeatsAsTinkerer(page: Page): Promise<void> {
  await openApp(page, "unlock=all");
  await page.evaluate(() =>
    localStorage.setItem("mc-settings", JSON.stringify({ version: 1, randomHeroFrom: "tinkerer" })),
  );
  await openApp(page, "screen=seats&players=2", { landing: "Seats" });
  await waitFor(async () => ((await seats(page)).length === 2 ? true : null), "two seats drawn", 30_000);
  await settle(page);
}

/** Presses Random until the Tinkerer rolls a combination this device has no deck for, and returns that roll. */
async function rollWithoutDeck(page: Page): Promise<NonNullable<Roll>> {
  return waitFor(
    async () => {
      const open = await rollNow(page);
      if (open?.kind === "none") return open;
      // A sheet about a deck this device has (none with the precons alone, but a run may leave one) is closed first.
      if (open) await pressHookStop(page, "__mcSeatsDebug", "tinkerer-close");
      await pressHookStop(page, "__mcSeatsDebug", "hero-random");
      await settle(page);
      const now = await rollNow(page);
      return now?.kind === "none" ? now : null;
    },
    "a roll with no deck",
    90_000,
  );
}

test("a roll with no deck says so, and Back, Escape and Reroll answer it", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openSeatsAsTinkerer(page);

  const roll = await rollWithoutDeck(page);
  expect(roll.aspects.length).toBeGreaterThan(0);
  await expect(page.getByText(/you don't have a deck for that yet/)).toBeVisible();
  for (const key of ["tinkerer-create", "tinkerer-import", "tinkerer-reroll", "tinkerer-close"])
    expect(await stopOf(page, "Seats", key), key).toBeTruthy();
  // The sheet holds the stops: nothing of the page under it can be pressed.
  expect(await stopOf(page, "Seats", "hero-random")).toBeUndefined();

  await pressHookStop(page, "__mcSeatsDebug", "tinkerer-close");
  await settle(page);
  expect(await rollNow(page)).toBeNull();

  await rollWithoutDeck(page);
  await page.keyboard.press("Escape");
  await settle(page);
  expect(await rollNow(page)).toBeNull();
  await waitForScene(page, "Seats");

  // Reroll rolls again for the same seat, never the same hero and aspects: a deck taken, or the sheet for a new roll.
  const first = await rollWithoutDeck(page);
  const before = await seats(page);
  await pressHookStop(page, "__mcSeatsDebug", "tinkerer-reroll");
  await settle(page);
  const after = await seats(page);
  const next = await rollNow(page);
  expect(next !== null || after.join() !== before.join()).toBe(true);
  if (next) expect([next.identityCardId, ...next.aspects]).not.toEqual([first.identityCardId, ...first.aspects]);
  expect(errors).toEqual([]);
});

test("a roll this device has a deck for seats it, with no sheet", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openSeatsAsTinkerer(page);
  const before = await seats(page);
  const taken = await waitFor(
    async () => {
      if (await rollNow(page)) await pressHookStop(page, "__mcSeatsDebug", "tinkerer-close");
      await pressHookStop(page, "__mcSeatsDebug", "hero-random");
      await settle(page);
      const now = await seats(page);
      return (await rollNow(page)) === null && now.join() !== before.join() ? now : null;
    },
    "a roll that seats a deck",
    90_000,
  );
  expect(taken).toHaveLength(before.length);
  expect(await rollNow(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("Create deck opens the builder on the rolled hero and aspects, and the deck saved there takes the seat", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors = trackPageErrors(page);
  await openSeatsAsTinkerer(page);
  const roll = await rollWithoutDeck(page);

  await pressHookStop(page, "__mcSeatsDebug", "tinkerer-create");
  await waitForScene(page, "DeckBuilder", 15_000);
  await waitFor(async () => ((await stopOf(page, "DeckBuilder", "save")) ? true : null), "the builder opens", 15_000);
  // Past the hero picker, on the rolled hero with exactly the rolled aspects chosen.
  expect(await stopOf(page, "DeckBuilder", "identity-search")).toBeUndefined();
  const chosen = await page
    .locator("mc-tip-chip[selected]")
    .evaluateAll((chips) =>
      chips.map((chip) => chip.getAttribute("data-aspect")).filter((aspect): aspect is string => aspect !== null),
    );
  expect([...chosen].sort()).toEqual([...roll.aspects].sort());

  // A legal deck for that hero (its precon's list), saved, reviewed in Deck check and back, then Back: Take your seats
  // seats it.
  await press(page, "DeckBuilder", "preconstructed");
  await settle(page);
  await press(page, "DeckBuilder", "save");
  await expect(page.getByText("Saved to your decks.")).toBeVisible({ timeout: 15_000 });
  if (page.viewportSize()!.width < 1100) await press(page, "DeckBuilder", "tab:deck");
  await press(page, "DeckBuilder", "deck-review");
  await waitForScene(page, "DeckCheck", 15_000);
  await press(page, "DeckCheck", "back");
  await waitForScene(page, "DeckBuilder", 15_000);
  await waitFor(async () => ((await stopOf(page, "DeckBuilder", "back")) ? true : null), "back in the builder", 15_000);
  await press(page, "DeckBuilder", "back");
  await waitForScene(page, "Seats", 15_000);
  await waitFor(
    async () => ((await seats(page)).some((deckId) => deckId.startsWith("deck-")) ? true : null),
    "the new deck takes the seat",
    30_000,
  );
  expect(await rollNow(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("Import deck opens Decks on the import box, and its Back returns to the seats as they were", async ({ page }) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openSeatsAsTinkerer(page);
  await rollWithoutDeck(page);
  const before = await seats(page);

  await pressHookStop(page, "__mcSeatsDebug", "tinkerer-import");
  await waitForScene(page, "Decks", 15_000);
  await waitFor(
    async () => ((await stopOf(page, "Decks", "marvelcdb-field")) ? true : null),
    "the MarvelCDB link field is open",
    15_000,
  );
  await press(page, "Decks", "back");
  await waitForScene(page, "Seats", 15_000);
  await waitFor(async () => ((await seats(page)).length === before.length ? true : null), "the seats are back", 30_000);
  expect(await seats(page)).toEqual(before);
  expect(errors).toEqual([]);
});
