import { expect, test, type Page } from "@playwright/test";
import { activeScenes, pressKey, settle, trackPageErrors, waitFor } from "./helpers.js";
import { clickStop, hasStop, installWave6Helpers, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { hook, openApp } from "./wave6-helpers-b.js";

/**
 * Issue #1655: a deck that holds Cameo (58031) can note the ally the player plans to bring with it. The builder shows it
 * under "Your deck", a picker with a fuzzy search chooses it, Save keeps it, and a swipe of the picker's grid on a phone
 * that lifts over an ally chooses nothing.
 */
const DECK = "precon:core-captain-marvel-leadership";
const CAMEO = "58031";
/** Spider-Man's ally. */
const BLACK_CAT = "01002";

const builder = (page: Page) => page.locator('[data-scene="DeckBuilder"]');
const picker = (page: Page) => page.locator('[data-scene="CameoPickSheet"]');
const section = (page: Page) => builder(page).locator("mc-cameo-section");

const pickerUp = async (page: Page): Promise<boolean> => (await activeScenes(page)).includes("CameoPickSheet");

async function pickerClosed(page: Page): Promise<void> {
  await waitFor(async () => ((await pickerUp(page)) ? null : true), "the picker closes");
  await settle(page);
}

const focused = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __mcFocusState: Record<string, () => { focus: string | null }> }).__mcFocusState
        .DeckBuilder!().focus,
  );

/** The narrow layouts' tabs; the wide layout has none. */
async function showTab(page: Page, tab: "pool" | "deck"): Promise<void> {
  if (await hasStop(page, `tab:${tab}`, "DeckBuilder")) {
    await clickStop(page, `tab:${tab}`, "DeckBuilder");
    await settle(page);
  }
}

/** A Leadership deck with Cameo added from the pool, shown on its deck list. */
async function openWithCameo(page: Page): Promise<void> {
  await installWave6Helpers(page);
  await openApp(page, `screen=deck-builder&deck=${DECK}&unlock=all`, { landing: "DeckBuilder" });
  // The pool worker answers the first list after loading the pool (issue #1091).
  await waitFor(
    async () => ((await routeStops(page, "DeckBuilder"))?.stops.some((s) => s.key.startsWith("card:")) ? true : null),
    "the pool list",
    20_000,
  );
  await showTab(page, "pool");
  await builder(page).locator("mc-pool-search input").fill("Cameo");
  await waitFor(async () => ((await hasStop(page, `card:${CAMEO}`, "DeckBuilder")) ? true : null), "Cameo listed");
  await builder(page).locator("mc-pool-search input").blur();
  await settle(page);
  await builder(page).locator(`[data-key="plus:${CAMEO}"]`).click();
  await settle(page);
  await showTab(page, "deck");
  await expect(section(page).locator(".none")).toHaveText("None chosen yet.");
}

/**
 * From Decks with the deck just pressed, to its builder: the rail's Edit where the layout shows it, else Deck check's
 * Edit deck (a press on the already selected deck opens it), else the phone's deck options sheet.
 */
async function editSelectedDeck(page: Page): Promise<void> {
  const way = await waitFor(async () => {
    const scenes = await activeScenes(page);
    if (scenes.includes("DeckActionsSheet")) return "sheet";
    if (scenes.includes("DeckCheck")) return (await hasStop(page, "edit-deck", "DeckCheck")) ? "check" : null;
    return (await hasStop(page, "stats-edit", "Decks")) ? "rail" : null;
  }, "a way to edit the saved deck");
  if (way === "rail") await clickStop(page, "stats-edit", "Decks");
  else if (way === "check") await clickStop(page, "edit-deck", "DeckCheck");
  else await page.locator('[data-scene="DeckActionsSheet"] [data-stop="action:edit"]').click();
}

/** A finger down at `from`, moved to `to` and lifted there: a real touch sequence, so the region scrolls. */
async function swipe(page: Page, x: number, from: number, to: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y: from, id: 1 }] });
  for (let i = 1; i <= 10; i++) {
    const y = from + ((to - from) * i) / 10;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y, id: 1 }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

const inspectUp = async (page: Page): Promise<boolean> => (await activeScenes(page)).includes("InspectOverlay");

/** Inspect opened over what was up; Escape closes it alone. */
async function inspectOpensAndCloses(page: Page): Promise<void> {
  await waitFor(async () => ((await inspectUp(page)) ? true : null), "Inspect opens");
  await settle(page);
  await pressKey(page, "Escape");
  await waitFor(async () => ((await inspectUp(page)) ? null : true), "Inspect closes");
  await settle(page);
}

async function openPicker(page: Page): Promise<void> {
  await section(page).locator('[data-stop="cameo-choose"]').click();
  await expect(picker(page).locator("mc-cameo-option").first()).toBeVisible();
  await settle(page);
}

test("Cameo's ally is chosen by search, saved with the deck and still chosen on reopening (#1655)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = trackPageErrors(page);
  await openWithCameo(page);

  // Escape closes without changing anything, and focus comes back to the button.
  await openPicker(page);
  await pressKey(page, "Escape");
  await pickerClosed(page);
  await expect(section(page).locator(".none")).toHaveText("None chosen yet.");
  await waitFor(async () => ((await focused(page)) === "cameo-choose" ? true : null), "focus is back on the button");

  // An ally can be read before it is chosen: Inspect opens over the picker, and the picker is still there after it.
  await openPicker(page);
  await picker(page).locator("mc-cameo-option").first().click({ button: "right" });
  await inspectOpensAndCloses(page);
  expect(await pickerUp(page), "the picker is still up").toBe(true);
  await picker(page).locator('[data-stop="cameo-close"]').click();
  await pickerClosed(page);

  // By the hero's name, with a typo and an accent.
  await openPicker(page);
  await picker(page).locator("input").fill("petér parkr");
  await expect(picker(page).locator(`[data-stop="cameo:${BLACK_CAT}"]`)).toBeVisible();
  await expect(picker(page).locator("mc-cameo-option")).toHaveCount(1);
  await picker(page).locator("input").blur();
  await picker(page).locator(`[data-stop="cameo:${BLACK_CAT}"]`).click();
  await pickerClosed(page);
  await expect(section(page).locator(".name")).toContainText("Black Cat");
  await section(page).locator('[data-stop="cameo-ally"]').click();
  await inspectOpensAndCloses(page);
  await section(page).locator('[data-stop="cameo-ally"]').click({ button: "right" });
  await inspectOpensAndCloses(page);

  await clickStop(page, "save", "DeckBuilder");
  await settle(page);

  // Reopened from Decks.
  await page.goto("/?screen=decks&unlock=all");
  await waitForScene(page, "Decks");
  const saved = await waitFor(async () => {
    const rows = (await hook<{ id: string; source: string }[]>(page, "__mcDecksDebug", "decks")) ?? [];
    return rows.find((row) => row.source === "userBuilt") ?? null;
  }, "the saved deck is listed");
  await settle(page);
  await clickStop(page, `deck:${saved.id}`, "Decks");
  await settle(page);
  await editSelectedDeck(page);
  await waitForScene(page, "DeckBuilder");
  await waitFor(async () => ((await hasStop(page, "identity-card", "DeckBuilder")) ? true : null), "the builder");
  await settle(page);
  await showTab(page, "deck");
  await expect(section(page).locator(".name")).toContainText("Black Cat");

  // Changing shows the chosen one marked; clearing takes it away.
  await openPicker(page);
  await expect(picker(page).locator(`[data-stop="cameo:${BLACK_CAT}"]`)).toHaveAttribute("aria-checked", "true");
  await picker(page).locator('[data-stop="cameo-close"]').click();
  await pickerClosed(page);
  await section(page).locator('[data-stop="cameo-clear"]').click();
  await expect(section(page).locator(".none")).toHaveText("None chosen yet.");
  expect(errors).toEqual([]);
});

test("a swipe of the ally picker that lifts over an ally chooses nothing (#1655)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the finger-lift rule is a phone rule");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openWithCameo(page);
  await openPicker(page);

  const options = picker(page).locator("mc-cameo-option");
  const first = (await options.first().boundingBox())!;
  // From the second row up to the first: the grid scrolls and the finger lifts over an ally.
  const to = first.y + first.height / 2;
  await swipe(page, first.x + first.width / 2, to + first.height, to);
  await settle(page);

  expect(await pickerUp(page), "the picker is still up").toBe(true);
  expect((await options.first().boundingBox())!.y, "the grid scrolled").toBeLessThan(first.y);
  await expect(picker(page).locator('mc-cameo-option[aria-checked="true"]')).toHaveCount(0);
  await picker(page).locator('[data-stop="cameo-close"]').click();
  await pickerClosed(page);
  await expect(section(page).locator(".none")).toHaveText("None chosen yet.");
  expect(errors).toEqual([]);
});

test("a swipe of the deck list that lifts over Cameo's buttons presses neither (#1655)", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the finger-lift rule is a phone rule");
  test.setTimeout(150_000);
  const errors = trackPageErrors(page);
  await openWithCameo(page);
  await openPicker(page);
  await picker(page).locator("mc-cameo-option").first().click();
  await pickerClosed(page);

  for (const stop of ["cameo-choose", "cameo-clear", "cameo-ally"]) {
    const part = section(page).locator(`[data-stop="${stop}"]`);
    await part.scrollIntoViewIfNeeded();
    await settle(page);
    const at = (await part.boundingBox())!;
    const y = at.y + at.height / 2;
    // The list scrolls under the finger, so it ends over the part only if it began that far below it.
    await swipe(page, at.x + at.width / 2, y + 60, y);
    await settle(page);
    expect(await pickerUp(page), `${stop} opened no picker`).toBe(false);
    expect(await inspectUp(page), `${stop} opened no card`).toBe(false);
    await expect(section(page).locator(".name")).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});
