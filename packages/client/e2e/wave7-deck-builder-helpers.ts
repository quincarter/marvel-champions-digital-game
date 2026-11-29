import { expect, type Page } from "@playwright/test";
import { clickText, pressAt, settle, waitFor } from "./helpers.js";
import { installWave6Helpers, routeStops, screens, visibleTexts, waitForScene, type Stop } from "./wave6-helpers-a.js";
import { hook } from "./wave6-helpers-b.js";

/**
 * Shared player-level drivers for the wave 7 deck builder QA specs (wave7-deck-builder-pool.spec.ts and
 * wave7-deck-builder-rules.spec.ts). Everything is pointer or keyboard through the screen's own controls; the only
 * reads are the focus-route stop list (control rects), visible text and the Decks screen's own debug rows.
 * Set MC_QA_PHONE=1 to run the same flows on a 390 x 844 touch viewport from the desktop project.
 */
export const SHOTS =
  "/private/tmp/claude-501/-Users-quincarter-Documents-Dev-marvel-champions-game/144e988e-5813-49ba-b244-097ac3ae5667/scratchpad/deck-builder";
export const PHONE = process.env.MC_QA_PHONE === "1";
export const shot = (page: Page, name: string): Promise<Buffer> =>
  page.screenshot({ path: `${SHOTS}/${name}-${page.viewportSize()?.width ?? 0}.png` });

export async function openDecks(page: Page): Promise<void> {
  await installWave6Helpers(page);
  await page.addInitScript(() => {
    localStorage.setItem("mc-guide", JSON.stringify({ version: 1, level: "off", chooserSeen: true }));
  });
  await page.goto("/?unlock=all");
  await waitForScene(page, "Title", 30000);
  await settle(page);
  await clickText(page, "Decks", { sceneKey: "Title" });
  await waitForScene(page, "Decks", 15000);
  await settle(page);
}

export const stopsOf = async (page: Page, scene: string): Promise<Stop[]> =>
  (await routeStops(page, scene))?.stops ?? [];
export const stopOf = async (page: Page, scene: string, key: string): Promise<Stop | undefined> =>
  (await stopsOf(page, scene)).find((s) => s.key === key);

/** Wheels over the control's own column until its rect sits inside the viewport (a virtual list scrolls by wheel). */
export async function scrollTo(page: Page, scene: string, key: string): Promise<Stop> {
  const size = page.viewportSize() ?? { width: 1440, height: 900 };
  for (let i = 0; i < 80; i++) {
    const stop = await waitFor(
      () => stopOf(page, scene, key).catch(() => undefined),
      `control "${key}" on ${scene}`,
      20000,
    );
    const { x, y, width, height } = stop.rect;
    const cy = y + height / 2;
    if (!/^(card:|identity:|deck:|pool-card:)/.test(key)) {
      // A fixed control (Save, a filter chip): on a phone the builder shows one tab's content in a scrolling region
      // between the tab row (above) and a pinned Save (below), so wheel that region until the control is inside it.
      const builderPhone = size.width < 1000 && scene === "DeckBuilder";
      const regionTop = builderPhone && !/^(tab:|save)/.test(key) ? 150 : 60;
      const limit = builderPhone && key !== "save" && !key.startsWith("tab:") ? size.height - 100 : size.height - 20;
      if (
        key === "back"
          ? cy > 0 && cy < 120
          : cy > regionTop && cy < limit && x + width / 2 > 0 && x + width / 2 < size.width
      )
        return stop;
      if (size.width >= 1000)
        throw new Error(`"${key}" on ${scene} is outside the viewport at ${JSON.stringify(stop.rect)}`);
      await page.mouse.move(size.width / 2, builderPhone ? 400 : 100);
      await page.mouse.wheel(0, cy <= 60 ? -200 : 200);
      await page.waitForTimeout(500);
      await settle(page, { quietMs: 200, maxMs: 800 });
      continue;
    }
    const bottom = scene === "Decks" ? size.height * 0.83 : size.height - 40;
    if (cy >= 150 && cy <= bottom && x + width / 2 > 0 && x + width / 2 < size.width) return stop;
    const wx = Math.min(Math.max(x + width / 2, 20), size.width - 20);
    await page.mouse.move(wx, Math.round(size.height * 0.5));
    await page.mouse.wheel(0, cy < 150 ? -300 : 300);
    await settle(page, { quietMs: 120, maxMs: 400 });
  }
  throw new Error(`could not scroll "${key}" into view on ${scene}`);
}

const tap = async (page: Page, x: number, y: number): Promise<void> => {
  if (PHONE) await page.touchscreen.tap(x, y);
  else await pressAt(page, x, y, { verify: false });
};

/** Presses a control by its route key (scrolling it into view first). */
export async function press(page: Page, scene: string, key: string): Promise<void> {
  if (PHONE && scene === "Decks" && key !== "back" && !(await stopOf(page, scene, key))) {
    // The phone Decks screen shows one tab at a time (Decks, Cards, Stats); open the one that holds the control.
    const tabKey = key.startsWith("stats-") ? "tab:stats" : key.startsWith("pool-") ? "tab:cards" : "tab:decks";
    const tab = (await stopOf(page, scene, tabKey))?.rect;
    if (tab) await tap(page, tab.x + tab.width / 2, tab.y + tab.height / 2);
    await settle(page, { quietMs: 200, maxMs: 800 });
  }
  if (PHONE && scene === "DeckBuilder" && !key.startsWith("tab:") && !(await stopOf(page, scene, key))) {
    // The phone builder shows one tab at a time (Pool, Deck, From your games): open the one that holds the control.
    const inDeck =
      /^(name|save|aspect:|preconstructed|clear|delete|reward:|freeze-deck|odds:|deck-sort|deck-review)/.test(key);
    const inGames = key.startsWith("games:");
    const tab = (await stopOf(page, scene, inGames ? "tab:games" : inDeck ? "tab:deck" : "tab:pool"))?.rect;
    if (tab) await tap(page, tab.x + tab.width / 2, tab.y + tab.height / 2);
    await settle(page, { quietMs: 200, maxMs: 800 });
    // A type or pack chip sits behind the Filters chip on the Pool tab, in place of the list: open it, press, close it.
    if (/^(type|pack|quick|trait):/.test(key) && !(await stopOf(page, scene, key))) {
      const chip = (await stopOf(page, scene, "filters-toggle"))?.rect;
      if (chip) {
        await tap(page, chip.x + chip.width / 2, chip.y + chip.height / 2);
        await settle(page, { quietMs: 200, maxMs: 800 });
        await press(page, scene, key);
        const again = (await stopOf(page, scene, "filters-toggle"))?.rect;
        if (again) await tap(page, again.x + again.width / 2, again.y + again.height / 2);
        await settle(page, { quietMs: 200, maxMs: 800 });
        return;
      }
    }
  }
  const stop = await scrollTo(page, scene, key);
  await settle(page, { quietMs: 120, maxMs: 400 });
  const r = ((await stopOf(page, scene, key)) ?? stop).rect;
  await tap(page, r.x + r.width / 2, r.y + r.height / 2);
  await settle(page, { quietMs: 150, maxMs: 600 });
  // A tapped deck on the phone Decks screen opens its options sheet (#958); these flows only meant to select it.
  if (PHONE && scene === "Decks" && key.startsWith("deck:") && (await screens(page)).includes("DeckActionsSheet")) {
    await page.keyboard.press("Escape");
    await settle(page, { quietMs: 150, maxMs: 600 });
  }
  // A clicked deck on the desktop opens its Check (#966); Back returns to the list with it selected.
  if (!PHONE && scene === "Decks" && key.startsWith("deck:")) {
    await waitFor(async () => ((await screens(page)).includes("DeckCheck") ? true : null), "the deck's Check", 15_000);
    await page.keyboard.press("Escape");
    await waitFor(async () => ((await screens(page)).includes("Decks") ? true : null), "back on Decks", 15_000);
    await settle(page, { quietMs: 150, maxMs: 600 });
  }
}

/** The pool row's own + (or -) button, by its geometry in `components/deck-builder/mc-pool-row` (the same slot: 104 high, - and + at the right end). */
export async function rowButton(page: Page, id: string, which: "plus" | "minus"): Promise<void> {
  await scrollTo(page, "DeckBuilder", `card:${id}`);
  await settle(page, { quietMs: 120, maxMs: 400 });
  const r = (await stopOf(page, "DeckBuilder", `card:${id}`))!.rect;
  await tap(page, r.x + r.width - (which === "plus" ? 30 : 90), r.y + (104 - 6) / 2);
  await settle(page, { quietMs: 150, maxMs: 600 });
}
export const add = (page: Page, id: string): Promise<void> => rowButton(page, id, "plus");
export const remove = (page: Page, id: string): Promise<void> => rowButton(page, id, "minus");

/**
 * Every visible text of one scene. On the phone the deck builder shows one tab at a time (Pool, Deck, From your
 * games), so its reads (the legality line, the deck list, the pool's count) are the union of the Pool and Deck tabs:
 * this opens the Deck tab, reads it, and returns to the tab it started on.
 */
export async function texts(page: Page, scene: string): Promise<string[]> {
  return withCapitals(await rawTexts(page, scene));
}

/**
 * The builder's panels write words in their own case and the stylesheet draws the labels in capitals (`text-transform`),
 * where the old sheet wrote the capitals itself. A player reads either, so every text is offered in both: a spec names
 * what it sees ("HERO · 15", "Legal — 40 cards.") and finds it.
 */
const withCapitals = (list: readonly string[]): string[] => [...list, ...list.map((text) => text.toUpperCase())];

async function rawTexts(page: Page, scene: string): Promise<string[]> {
  const here = (await visibleTexts(page)).filter((t) => t.scene === scene).map((t) => t.text);
  if (!PHONE || scene !== "DeckBuilder") return here;
  const stops = await stopsOf(page, scene);
  const rectOf = (key: string) => stops.find((s) => s.key === key)?.rect;
  const deckTab = rectOf("tab:deck");
  if (!deckTab) return here;
  const onDeck = stops.some((s) => s.key === "name" || s.key === "save");
  const onPool = stops.some((s) => s.key === "filter-text");
  const other = onDeck ? rectOf("tab:pool") : deckTab;
  if (!other || (!onDeck && !onPool)) return here;
  await tap(page, other.x + other.width / 2, other.y + other.height / 2);
  await settle(page, { quietMs: 200, maxMs: 800 });
  const there = (await visibleTexts(page)).filter((t) => t.scene === scene).map((t) => t.text);
  const back = (await stopsOf(page, scene)).find((s) => s.key === (onDeck ? "tab:deck" : "tab:pool"))?.rect;
  if (back) await tap(page, back.x + back.width / 2, back.y + back.height / 2);
  await settle(page, { quietMs: 200, maxMs: 800 });
  return [...here, ...there];
}
/** Types into a focused field (search boxes). */
export async function typeInto(page: Page, scene: string, key: string, value: string): Promise<void> {
  await press(page, scene, key);
  await page.keyboard.press("ControlOrMeta+a");
  for (let i = 0; i < 40; i++) await page.keyboard.press("Backspace");
  await page.keyboard.type(value);
  await settle(page, { quietMs: 200, maxMs: 800 });
  if (key === "filter-text" && scene === "DeckBuilder") await poolSettled(page);
}

/**
 * The pool search runs in a Web Worker: the previous results stay until its answer arrives. Waits until the drawn card
 * list has read the same on three polls 150 ms apart (a stale list that had not changed yet is the only false positive,
 * and the worker answers well inside that window).
 */
async function poolSettled(page: Page): Promise<void> {
  let last = "";
  let same = 0;
  for (let i = 0; i < 100 && same < 3; i++) {
    await page.waitForTimeout(150);
    const now = (await stopsOf(page, "DeckBuilder"))
      .map((x) => x.key)
      .filter((k) => k.startsWith("card:"))
      .join(",");
    same = now === last ? same + 1 : 0;
    last = now;
  }
  await settle(page, { quietMs: 120, maxMs: 400 });
}

export interface DeckRow {
  readonly id: string;
  readonly name: string;
  readonly source: string;
  readonly selected: boolean;
  readonly status: string;
  readonly legal: boolean;
  readonly problems: string[];
  readonly cardCount: number;
}
export const deckRows = async (page: Page): Promise<DeckRow[]> =>
  (await hook<DeckRow[]>(page, "__mcDecksDebug", "decks")) ?? [];

export async function startNewDeck(page: Page, identityId: string): Promise<void> {
  for (let attempt = 0; attempt < 3 && !(await screens(page)).includes("DeckBuilder"); attempt++) {
    await press(page, "Decks", "new-deck");
    await waitFor(async () => ((await screens(page)).includes("DeckBuilder") ? true : null), "builder", 8000).catch(
      () => null,
    );
  }
  await waitForScene(page, "DeckBuilder", 15000);
  await settle(page);
  await press(page, "DeckBuilder", `identity:${identityId}`);
  // A hero with a published precon first asks "Start from": these flows begin from the empty deck (hero cards only).
  await waitFor(
    async () =>
      (await stopOf(page, "DeckBuilder", "save")) ||
      (await stopOf(page, "DeckBuilder", "tab:deck")) ||
      (await stopOf(page, "DeckBuilder", "start:empty"))
        ? true
        : null,
    "builder or start step",
    15000,
  );
  if (await stopOf(page, "DeckBuilder", "start:empty")) await press(page, "DeckBuilder", "start:empty");
  await waitFor(
    async () =>
      (await stopOf(page, "DeckBuilder", "save")) || (await stopOf(page, "DeckBuilder", "tab:deck")) ? true : null,
    "builder opens",
    15000,
  );
  await settle(page);
  // The pool opens as a card grid; these drivers read the text rows (the "List view" toggle brings them back).
  if (await stopOf(page, "DeckBuilder", "pool-view")) {
    if ((await texts(page, "DeckBuilder")).includes("LIST VIEW")) await press(page, "DeckBuilder", "pool-view");
  }
}
export { expect };

/** Taps the center of a visible text of `scene` (exact match, `nth` of the matches top-left first). */
export async function tapText(page: Page, scene: string, text: string, nth = 0): Promise<void> {
  const hits = (await visibleTexts(page))
    .filter((t) => t.scene === scene && t.text.toUpperCase() === text.toUpperCase())
    .sort((a, b) => a.y - b.y || a.x - b.x);
  const hit = hits[nth];
  if (!hit) throw new Error(`no "${text}" text on ${scene}`);
  await tap(page, hit.x, hit.y);
  await settle(page, { quietMs: 150, maxMs: 600 });
}

/** A legal 40-card Deadpool 'Pool deck: his 15-card set plus 25 'Pool cards (name query, card id, copies). */
export const POOL_FILL: readonly (readonly [string, string, number])[] = [
  ["Barely", "44017", 3],
  ["I Got This", "44021", 3],
  ["Healing Factor", "44029", 3],
  ["Break Time", "44046", 1],
  ["Dogpool", "44013", 1],
  ["Headpool", "44014", 1],
  ["Kidpool", "44015", 1],
  ["Lady Deadpool", "44016", 1],
  ["Bob, Agent", "44043", 1],
  ["Pandapool", "44045", 1],
  ["Cutupper", "44018", 1],
  ["Get Rage", "44020", 1],
  ["Not my", "44022", 1],
  ["Mulligan", "44048", 3],
  ["Ambush", "44051", 3],
];
export async function fillPoolDeck(page: Page, alreadyHave: readonly string[] = []): Promise<void> {
  for (const [query, id, copies] of POOL_FILL) {
    if (alreadyHave.includes(id)) continue;
    await typeInto(page, "DeckBuilder", "filter-text", query);
    for (let i = 0; i < copies; i++) await add(page, id);
  }
  await typeInto(page, "DeckBuilder", "filter-text", "");
}
/** The builder's legality line: "Legal — N cards." or "N problem(s): ...". */
export async function legalityLine(page: Page): Promise<string> {
  return (await texts(page, "DeckBuilder")).find((x) => /^(\d+ problems?:|Legal)/.test(x)) ?? "";
}
/** The "YOUR DECK" panel's lines, as one string per card: "Name x N". */
export async function deckPanel(page: Page): Promise<string[]> {
  // The words as drawn, in their own case (the capitals copies `texts` adds would list every line twice).
  const t = await rawTexts(page, "DeckBuilder");
  // Each line also carries its "-" remove control's label.
  // The panel ends at the first button under it (a saved deck also shows DELETE and a shorter PRECON label).
  const from = t.map((x) => x.toUpperCase()).lastIndexOf("YOUR DECK") + 1;
  const end = t.findIndex(
    (x, i) => i >= from && ["DELETE", "PRECONSTRUCTED", "PRECON", "CLEAR"].includes(x.toUpperCase()),
  );
  // A keycap glyph ("F" beside the From your games tab) is drawn only while a keyboard is the input in use, so it is there
  // after typing in the search and gone after a mouse press: it is input mode, not the deck, and is left out of the lines.
  const shown = t.slice(from, end < 0 ? undefined : end).filter((x) => x !== "−" && !/^[A-Z]$/.test(x));
  if (PHONE) return shown;
  // The list scrolls inside the panel, so what is drawn is only its first screenful: the cards are read from their lines
  // (every line is in the list), after the panel's own heading words that come before the first one.
  const lines = await page
    .locator('#mc-ui [data-scene="DeckBuilder"] mc-deck-line')
    .evaluateAll((els) => els.map((el) => (el as { model?: { name: string; quantity: number } }).model!));
  if (lines.length === 0) return shown;
  const first = shown.indexOf(lines[0]!.name);
  const head = first < 0 ? [] : shown.slice(0, first);
  return [...head, ...lines.flatMap((line) => [line.name, String(line.quantity)])];
}
/**
 * Dimmed pool matches the deck holds no copy of. A search match of an aspect the deck did not choose is drawn, dimmed with
 * its plus off (the player sees it and why it cannot be added); one the deck already holds stays found so its minus can
 * take it out.
 */
export async function dimmedIds(page: Page): Promise<string[]> {
  return page
    .locator('#mc-ui [data-scene="DeckBuilder"] [data-stop^="card:"][dimmed]')
    .evaluateAll((els) =>
      els
        .filter((el) => ((el as { model?: { quantity?: number } }).model?.quantity ?? 0) === 0)
        .map((el) => el.getAttribute("data-stop")!.slice(5)),
    );
}
/** The pool list's card ids as drawn right now and open to adding (a dimmed off-aspect match is not offered). */
export async function poolIds(page: Page): Promise<string[]> {
  const dimmed = new Set(await dimmedIds(page));
  return (await stopsOf(page, "DeckBuilder"))
    .filter((s) => s.key.startsWith("card:"))
    .map((s) => s.key.slice(5))
    .filter((id) => !dimmed.has(id));
}
export async function search(page: Page, q: string): Promise<string[]> {
  await typeInto(page, "DeckBuilder", "filter-text", q);
  return poolIds(page);
}
