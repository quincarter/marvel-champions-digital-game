import { expect, test, type Page } from "@playwright/test";
import { activeScenes, findText, pressKey, trackPageErrors, waitFor, waitForText } from "./helpers.js";
import { openApp } from "./wave6-helpers-b.js";
import { clickStop, hasStop } from "./wave6-helpers-a.js";

/**
 * Deck check draws as Lit panels over the canvas (Lit elements for the header, rail, panel, tabs and footer with the kit's
 * stat tiles, bar chart and line list; `mc-card-sections` for the deck's cards): its words are found under its scene, a
 * tap on a card opens Inspect, the type filter narrows the cards, the keyboard walks the same stops with the ring in the
 * DOM, Escape goes back, a phone's tabs switch, and the screen reads in Spanish.
 */

const panel = `#mc-ui [data-scene="DeckCheck"]`;
const URL = "screen=deck-check&unlock=all";

async function open(page: Page, query = URL): Promise<void> {
  await openApp(page, query, { landing: "DeckCheck" });
  await waitFor(async () => ((await hasStop(page, "back", "DeckCheck")) ? true : null), "Deck check is up", 20_000);
}

const wide = (page: Page): boolean => page.viewportSize()!.width >= 1000;

async function showCards(page: Page): Promise<void> {
  if (!wide(page)) await clickStop(page, "tab:cards", "DeckCheck");
  await waitFor(
    async () => ((await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).count()) > 0 ? true : null),
    "the cards are listed",
    20_000,
  );
}

test("the screen is Lit panels: the legality badge, the cards and Edit deck are found under it", async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackPageErrors(page);
  await open(page);
  expect((await findText(page, "LEGAL", "DeckCheck")).length).toBeGreaterThan(0);
  expect((await findText(page, "Edit deck", "DeckCheck")).length).toBeGreaterThan(0);
  await showCards(page);
  expect(await page.locator(`${panel} mc-card-sections [data-key^="face:"]`).count()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("a tap on a card opens Inspect", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await showCards(page);
  await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).first().click();
  await waitFor(
    async () => ((await activeScenes(page)).includes("InspectOverlay") ? true : null),
    "Inspect opens",
    10_000,
  );
});

test("the type filter narrows the cards to that type (wide)", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "the filter chips are in the wide rail");
  test.setTimeout(120_000);
  await open(page);
  await showCards(page);
  const all = await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).count();
  await clickStop(page, "filter:upgrade", "DeckCheck");
  await waitFor(
    async () => {
      const now = await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).count();
      return now > 0 && now < all ? true : null;
    },
    "only upgrades are listed",
    15_000,
  );
  // The identity's faces are not cards: a filter drops them.
  expect(await page.locator(`${panel} mc-card-sections [data-key^="face:"]`).count()).toBe(0);
});

test("a phone's tabs switch between Curve, Cards and Aspect", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "the tabs are the narrow layout");
  test.setTimeout(120_000);
  await open(page);
  expect((await findText(page, "RESOURCE CURVE", "DeckCheck")).length).toBeGreaterThan(0);
  await clickStop(page, "tab:aspect", "DeckCheck");
  await waitForText(page, "COMPOSITION BY ASPECT", { sceneKey: "DeckCheck" });
  await clickStop(page, "tab:cards", "DeckCheck");
  await waitFor(
    async () => ((await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).count()) > 0 ? true : null),
    "the cards tab lists cards",
    15_000,
  );
  expect(await hasStop(page, "deck-sort", "DeckCheck")).toBe(true);
});

test("the keyboard walks the stops with the ring in the DOM, and Escape goes back", async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await pressKey(page, "ArrowDown");
  await waitFor(
    async () => ((await page.locator("#mc-ui .mc-focus-ring").isVisible()) ? true : null),
    "the ring shows",
    8000,
  );
  await pressKey(page, "Escape");
  await waitFor(
    async () => (!(await activeScenes(page)).includes("DeckCheck") ? true : null),
    "left Deck check",
    15_000,
  );
});

test("the screen reads in Spanish", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mc-settings", '{"cardLanguage":"es"}'));
  await open(page);
  await waitForText(page, "Editar mazo", { sceneKey: "DeckCheck" });
});

test("an open aspect tip sits over the filter chips, inside the screen, and a tap on it presses nothing beneath", async ({
  page,
}, info) => {
  test.skip(info.project.name === "phone", "the aspect tiles and their tips are in the wide rail");
  test.setTimeout(120_000);
  // A short screen with the longest tip ('Pool): it must wrap, stay on screen and not run under the chips.
  await page.setViewportSize({ width: 1280, height: 560 });
  await open(page);
  await showCards(page);
  const before = await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).count();
  await page.locator(`${panel} [data-key="aspect-info:pool"]`).first().click();
  const plate = page.locator(`${panel} mc-tip-plate .plate`).first();
  await plate.waitFor({ state: "visible", timeout: 10_000 });
  const box = (await plate.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  expect(box.y + box.height).toBeLessThanOrEqual(560);
  expect((await findText(page, "Crisis of Infinite Deadpools", "DeckCheck")).length).toBeGreaterThan(0);
  // A tap beside the plate lands on its backdrop: it shuts the tip and presses nothing beneath (here, a card).
  const card = (await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).first().boundingBox())!;
  await page.mouse.click(card.x + card.width / 2, card.y + card.height / 2);
  await page.locator(`${panel} mc-tip-plate`).first().waitFor({ state: "detached", timeout: 10_000 });
  expect(await activeScenes(page)).not.toContain("InspectOverlay");
  expect(await page.locator(`${panel} mc-card-sections [data-key^="card:"]`).count()).toBe(before);
});

/**
 * The Showcase preview's picture: its URL, its size once it has loaded and how many cards it marks as most used
 * (`data-marks`), or null while there is none.
 */
async function previewPicture(
  page: Page,
): Promise<{ src: string; width: number; height: number; marks: number } | null> {
  return page.evaluate(() => {
    const host = document.querySelector("mc-deck-check-page")?.shadowRoot?.querySelector("mc-showcase-preview");
    const img = host?.shadowRoot?.querySelector<HTMLImageElement>("img.picture");
    return img && img.complete && img.naturalWidth > 0
      ? { src: img.src, width: img.naturalWidth, height: img.naturalHeight, marks: Number(img.dataset["marks"]) }
      : null;
  });
}

/**
 * Showcase (#1443, #1556): the deck as one readable picture, shown in a preview before it leaves the game. A computer
 * saves it (a JPEG) and copies it from the preview; a phone shares it (the share sheet is stubbed: the test checks a
 * JPEG of the deck is handed to it; the clipboard is stubbed too, to read the PNG it is given). Which of the two a device
 * does is its pointer's answer, not its width. With a won game seeded for the deck (`&fixture=usage`), the usage switch
 * makes the picture again with the deck's most used cards marked, and Escape (B) closes the preview before it leaves
 * the screen.
 */
test("Showcase previews the deck's picture, then saves and copies it on a computer or shares it on a phone", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.addInitScript(() => {
    const shared: [string, string, number][] = [];
    (window as unknown as { __shared: typeof shared }).__shared = shared;
    const copied: [string, number][] = [];
    (window as unknown as { __copied: typeof copied }).__copied = copied;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        write: async (items: ClipboardItem[]) => {
          for (const item of items) {
            for (const type of item.types) copied.push([type, (await item.getType(type)).size]);
          }
        },
      },
    });
    navigator.canShare = (data?: ShareData) => Array.isArray(data?.files) && data.files.length > 0;
    navigator.share = async (data?: ShareData) => {
      for (const file of data?.files ?? []) shared.push([file.name, file.type, file.size]);
    };
  });
  const errors = trackPageErrors(page);
  await open(page, `${URL}&fixture=usage`);
  await clickStop(page, "showcase", "DeckCheck");
  // The preview takes the route: its controls are the only stops.
  await waitFor(async () => ((await hasStop(page, "showcase-close", "DeckCheck")) ? true : null), "preview open");
  expect(await hasStop(page, "back", "DeckCheck")).toBe(false);
  const first = await waitFor(() => previewPicture(page), "the picture is made", 90_000);
  // Cards at a readable size: six columns of 440 px cards at the least.
  expect(first.width).toBeGreaterThan(2_800);
  // Show usage starts off: no card is marked.
  expect(first.marks).toBe(0);

  const phone = await page.evaluate(() => matchMedia("(pointer: coarse)").matches);
  if (!phone) {
    expect(await hasStop(page, "showcase-share", "DeckCheck")).toBe(false);
    const download = page.waitForEvent("download", { timeout: 60_000 });
    await clickStop(page, "showcase-save", "DeckCheck");
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/-showcase\.jpg$/);
    await waitForText(page, "Picture saved", { sceneKey: "DeckCheck", timeoutMs: 30_000 });
    await clickStop(page, "showcase-copy", "DeckCheck");
    await waitForText(page, "Picture copied to the clipboard.", { sceneKey: "DeckCheck", timeoutMs: 60_000 });
    const copied = await page.evaluate(() => (window as unknown as { __copied: [string, number][] }).__copied);
    // A PNG, made on Copy, under Discord's 10 MB limit.
    expect(copied).toHaveLength(1);
    expect(copied[0]![0]).toBe("image/png");
    expect(copied[0]![1]).toBeGreaterThan(100_000);
    expect(copied[0]![1]).toBeLessThanOrEqual(8_000_000);
  } else {
    expect(await hasStop(page, "showcase-save", "DeckCheck")).toBe(false);
    await clickStop(page, "showcase-share", "DeckCheck");
    await waitForText(page, "Picture shared.", { sceneKey: "DeckCheck", timeoutMs: 15_000 });
    const shared = await page.evaluate(() => (window as unknown as { __shared: [string, string, number][] }).__shared);
    expect(shared).toHaveLength(1);
    expect(shared[0]![0]).toMatch(/-showcase\.jpg$/);
    expect(shared[0]![1]).toBe("image/jpeg");
    expect(shared[0]![2]).toBeGreaterThan(100_000);
  }

  // Show usage makes the picture again, now with the seeded game's most used cards marked.
  await clickStop(page, "showcase-usage", "DeckCheck");
  const marked = await waitFor(
    async () => {
      const now = await previewPicture(page);
      return now && now.src !== first.src ? now : null;
    },
    "the picture is made again",
    90_000,
  );
  expect(marked.marks).toBe(5);

  await pressKey(page, "Escape");
  await waitFor(async () => ((await hasStop(page, "back", "DeckCheck")) ? true : null), "preview closed");
  expect(await hasStop(page, "showcase-close", "DeckCheck")).toBe(false);
  expect(errors).toEqual([]);
});
