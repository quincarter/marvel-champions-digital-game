import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { clickText, findText, installPageHelpers, settle, waitFor } from "./helpers.js";
import { answerModNotice, serveCatalog, stageCatalog } from "./pack-catalog-helpers.js";
import { clickStop, hasStop, routeStops, waitForScene } from "./wave6-helpers-a.js";
import { hook, quietGuide } from "./wave6-helpers-b.js";

/**
 * Issue #1186: a hero with alternate printings (a traits-only "Guardian" printing, as The Thing's) offers them in the
 * deck builder, and the deck saves the choice (`Deck.identityPrinting`). The spec installs a copy of the repo's sample
 * hero pack whose identity lists one printing, starts a deck for it, picks the printing and saves.
 */
const PACK = "sample-hero";
const IDENTITY = "x.sample-hero.01a";
const PRINTING = "x.sample-hero.01g";
const SAMPLE = fileURLToPath(new URL("../../../content-packs/sample-hero", import.meta.url));

/** A copy of the sample hero pack whose identity declares the Guardian printing. */
function changedSample(): string {
  const root = mkdtempSync(join(tmpdir(), "mc-e2e-printing-"));
  const dir = join(root, PACK);
  cpSync(SAMPLE, dir, { recursive: true });
  const file = join(dir, "cards", `${IDENTITY}.json`);
  const card = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  card.alternatePrintings = [{ id: PRINTING, name: "Guardian", hero: { traits: ["GUARDIAN"] } }];
  writeFileSync(file, JSON.stringify(card, null, 2));
  return dir;
}

const stopKeys = async (page: Page): Promise<readonly string[]> =>
  ((await routeStops(page, "DeckBuilder"))?.stops ?? []).map((stop) => stop.key);

interface DeckRow {
  readonly name: string;
  readonly identityPrinting: string | null;
}

test("the deck builder offers an identity's printings and the deck saves the one picked (#1186)", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(300_000);
  const source = changedSample();
  const staged = await stageCatalog(baseURL!, [PACK], { [PACK]: source });
  try {
    await serveCatalog(page, staged);
    await installPageHelpers(page);
    await quietGuide(page);
    await page.goto(`/?screen=mod-store&pack=${PACK}`);
    await waitForScene(page, "ModStore");
    await answerModNotice(page);
    await settle(page);
    await clickText(page, "INSTALL (", { sceneKey: "ModStore", timeoutMs: 30_000 });
    await waitFor(
      async () => ((await findText(page, "REMOVE", "ModStore")).length > 0 ? true : null),
      `${PACK} installs`,
      90_000,
    );

    // A new deck for the pack's hero: a fresh load (the installed pack joins the pool at boot), the hero search, its tile.
    await page.goto("/?screen=decks");
    await waitForScene(page, "Decks");
    await settle(page);
    await clickStop(page, "new-deck", "Decks");
    await waitForScene(page, "DeckBuilder");
    await settle(page);
    await clickStop(page, "identity-search", "DeckBuilder");
    await page.keyboard.type("Sample Sentinel");
    await waitFor(async () => ((await stopKeys(page)).includes(`identity:${IDENTITY}`) ? true : null), "the hero tile");
    await settle(page);
    // The first press may only take the caret out of the search field: press the tile until the picker has moved on.
    for (let i = 0; i < 3 && !(await hasStop(page, "start:empty", "DeckBuilder")); i++) {
      await clickStop(page, `identity:${IDENTITY}`, "DeckBuilder");
      await page.waitForTimeout(800);
    }
    await clickStop(page, "start:empty", "DeckBuilder");
    await waitFor(async () => ((await hasStop(page, "identity-card", "DeckBuilder")) ? true : null), "the builder");
    await settle(page);

    // On a phone the picker sits on the Deck tab with the aspects.
    if (await hasStop(page, "tab:deck", "DeckBuilder")) {
      await clickStop(page, "tab:deck", "DeckBuilder");
      await settle(page);
    }
    // Both printings are offered as focus stops, the main one first (the keyboard and the pad reach them by these keys).
    const keys = await stopKeys(page);
    expect(keys).toContain("printing:main");
    expect(keys).toContain(`printing:${PRINTING}`);
    expect(keys.indexOf("printing:main")).toBeLessThan(keys.indexOf(`printing:${PRINTING}`));

    await clickStop(page, `printing:${PRINTING}`, "DeckBuilder");
    await settle(page);
    await clickStop(page, "save", "DeckBuilder");
    await waitFor(
      async () => (((await hook<DeckRow[]>(page, "__mcDecksDebug", "decks")) ?? []).length > 0 ? true : null),
      "the saved deck is listed",
      30_000,
    ).catch(() => undefined);

    // The Decks list reads the saved deck: it kept the printing.
    await page.goto("/?screen=decks");
    await waitForScene(page, "Decks");
    const saved = await waitFor(async () => {
      const rows = (await hook<DeckRow[]>(page, "__mcDecksDebug", "decks")) ?? [];
      return rows.find((row) => row.identityPrinting !== null) ?? null;
    }, "a saved deck that carries the printing");
    expect(saved.identityPrinting).toBe(PRINTING);
  } finally {
    staged.dispose();
    rmSync(join(source, ".."), { recursive: true, force: true });
  }
});
